import type { CelestialBody, Vec3, WormholeLink } from '@/types/astronomy';
import { SOLAR_MOONS } from '@/data/solarMoons';
import { estimateStellarMassSolar, KSP_KERBOL_GM_KM3_S2 } from '@/data/stellarParameters';
import { legacyFiction } from '@/data/fictionModels';

export const AU_IN_KM = 149_597_870.7;
export const LY_IN_KM = 9_460_730_472_580.8;
export const AU_IN_LY = AU_IN_KM / LY_IN_KM; // ~1.58125e-5 ly
export const MU_SUN_KM3_S2 = 1.32712440018e11;
export const OBLIQUITY_J2000_RAD = (23.439281 * Math.PI) / 180;

const DEG2RAD = Math.PI / 180;

/**
 * Convert Ecliptic J2000 coordinates (x, y, z) to Equatorial ICRS J2000 coordinates.
 */
export function eclipticToEquatorial(v: Vec3): Vec3 {
  const [x, y, z] = v;
  const cosE = Math.cos(OBLIQUITY_J2000_RAD);
  const sinE = Math.sin(OBLIQUITY_J2000_RAD);
  return [x, y * cosE - z * sinE, y * sinE + z * cosE];
}

/**
 * Convert Right Ascension (deg), Declination (deg), Distance (ly) to ICRS Equatorial Cartesian (ly).
 */
export function raDecDistToIcrs(raDeg: number, decDeg: number, distLy: number): Vec3 {
  const ra = raDeg * DEG2RAD;
  const dec = decDeg * DEG2RAD;
  const cosDec = Math.cos(dec);
  return [
    distLy * cosDec * Math.cos(ra),
    distLy * cosDec * Math.sin(ra),
    distLy * Math.sin(dec),
  ];
}

/**
 * Solve Kepler's Equation M = E - e * sin(E) via Newton-Raphson.
 */
function solveKepler(meanAnomalyRad: number, e: number): number {
  let E = meanAnomalyRad;
  for (let iter = 0; iter < 8; iter++) {
    const dE = (E - e * Math.sin(E) - meanAnomalyRad) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-9) break;
  }
  return E;
}

/**
 * Compute heliocentric ICRS J2000 position (in light-years) and velocity (km/s)
 * for a Solar System body at a given Date (default: current date).
 */
export function computeOrbitPositionLy(
  orbit: NonNullable<CelestialBody['orbit']>,
  date: Date = new Date(),
): { posLy: Vec3; posEclipticAU: Vec3; velKmS: Vec3 } {
  const j2000Ms = Date.UTC(2000, 0, 1, 12, 0, 0);
  const yearsSinceJ2000 = (date.getTime() - j2000Ms) / (365.25 * 86400 * 1000);

  const meanMotion = orbit.fixed ? 0 : (2 * Math.PI) / orbit.periodYears;
  const M = ((orbit.meanAnomalyJ2000Deg * DEG2RAD + meanMotion * yearsSinceJ2000) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  const E = solveKepler(M, orbit.e);

  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const sqrtOneMinusE2 = Math.sqrt(Math.max(0, 1 - orbit.e * orbit.e));

  // Position in orbital plane (AU)
  const xOrb = orbit.aAU * (cosE - orbit.e);
  const yOrb = orbit.aAU * sqrtOneMinusE2 * sinE;

  // Orbital rotation angles
  const inc = orbit.iDeg * DEG2RAD;
  const om = orbit.omegaNodeDeg * DEG2RAD;
  const w = orbit.argPeriDeg * DEG2RAD;

  const cosOm = Math.cos(om);
  const sinOm = Math.sin(om);
  const cosW = Math.cos(w);
  const sinW = Math.sin(w);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);

  // Perifocal -> Ecliptic J2000
  const Px = cosOm * cosW - sinOm * sinW * cosI;
  const Py = sinOm * cosW + cosOm * sinW * cosI;
  const Pz = sinW * sinI;

  const Qx = -cosOm * sinW - sinOm * cosW * cosI;
  const Qy = -sinOm * sinW + cosOm * cosW * cosI;
  const Qz = cosW * sinI;

  const xEcl = Px * xOrb + Qx * yOrb;
  const yEcl = Py * xOrb + Qy * yOrb;
  const zEcl = Pz * xOrb + Qz * yOrb;

  // Circular/elliptical orbital speed vector (km/s)
  const meanMotionRadSec = meanMotion / (365.25 * 86400);
  const speedScale = (orbit.aAU * AU_IN_KM * meanMotionRadSec) / (1 - orbit.e * cosE);
  const vxOrb = -sinE * speedScale;
  const vyOrb = sqrtOneMinusE2 * cosE * speedScale;

  const vxEcl = Px * vxOrb + Qx * vyOrb;
  const vyEcl = Py * vxOrb + Qy * vyOrb;
  const vzEcl = Pz * vxOrb + Qz * vyOrb;

  const eqAU = eclipticToEquatorial([xEcl, yEcl, zEcl]);
  const eqVel = eclipticToEquatorial([vxEcl, vyEcl, vzEcl]);

  return {
    posLy: [eqAU[0] * AU_IN_LY, eqAU[1] * AU_IN_LY, eqAU[2] * AU_IN_LY],
    posEclipticAU: [xEcl, yEcl, zEcl],
    velKmS: eqVel,
  };
}

// JPL SBDB sstr=number, mean anomaly propagated back to J2000 using the listed period.
// Display radii and GM are rounded estimates, not precision navigation constants.
const minorBodies = [
  ['vesta', 'Vesta', '灶神星', 4, 263, 17.288, 2.36, 0.0902, 7.14, 104, 151, 347.681203, 1330],
  ['pallas', 'Pallas', '智神星', 2, 256, 13.6, 2.77, 0.231, 34.9, 173, 311, 344.964286, 1680],
  ['hygiea', 'Hygiea', '健神星', 10, 217, 5.8, 3.15, 0.107, 3.83, 283, 312, 348.088235, 2040],
  ['haumea', 'Haumea', '妊神星', 136108, 780, 267, 43.1, 0.194, 28.2, 122, 241, 189.252621, 103000],
  [
    'makemake',
    'Makemake',
    '鸟神星',
    136472,
    715,
    207,
    45.6,
    0.159,
    29,
    79.3,
    297,
    138.964464,
    112000,
  ],
  ['quaoar', 'Quaoar', '创神星', 50000, 555, 80, 43.2, 0.0352, 7.99, 189, 163, 259.577115, 104000],
  ['sedna', 'Sedna', '塞德娜', 90377, 498, 34, 544, 0.86, 11.9, 145, 311, 358.249248, 4630000],
] as const;

export function createSolarSystemBodies(epochDate: Date = new Date()): CelestialBody[] {
  const rawDefs: Array<Omit<CelestialBody, 'posLy' | 'distLy' | 'velKmS'>> = [
    {
      id: 'sol',
      name: 'Sun (Sol)',
      zh: '太阳',
      aliases: ['Sun', '日'],
      category: 'solar_star',
      note: '太阳系质心主星，G2V 黄矮星',
      color: '#ffdd66',
      spect: 'G2V',
      massSolar: 1,
      radiusKm: 696_340,
      massKg: 1.98847e30,
      massSource: 'catalog',
      mag: -26.74,
      ci: 0.65,
      featured: true,
    },
    {
      id: 'mercury',
      name: 'Mercury',
      zh: '水星',
      category: 'planet',
      note: '太阳系最内侧行星，强引力势阱',
      color: '#b5ada3',
      featured: true,
      orbit: {
        parentId: 'sol',
        aAU: 0.387098,
        e: 0.20563,
        iDeg: 7.005,
        omegaNodeDeg: 48.331,
        argPeriDeg: 29.124,
        meanAnomalyJ2000Deg: 174.796,
        periodYears: 0.240846,
        radiusKm: 2439.7,
        muKm3S2: 22032,
        parkingAltKm: 200,
      },
    },
    {
      id: 'venus',
      name: 'Venus',
      zh: '金星',
      category: 'planet',
      note: '地球内侧近邻，霍曼转移 Δv 最低的行星之一',
      color: '#e8c482',
      featured: true,
      orbit: {
        parentId: 'sol',
        aAU: 0.723332,
        e: 0.006772,
        iDeg: 3.39458,
        omegaNodeDeg: 76.68,
        argPeriDeg: 54.884,
        meanAnomalyJ2000Deg: 50.115,
        periodYears: 0.615198,
        radiusKm: 6051.8,
        muKm3S2: 324859,
        parkingAltKm: 300,
      },
    },
    {
      id: 'earth',
      name: 'Earth',
      zh: '地球',
      aliases: ['Terra'],
      category: 'planet',
      note: '人类母星，默认出发地（低地球轨道 LEO 200km）',
      color: '#3b9eff',
      featured: true,
      orbit: {
        parentId: 'sol',
        aAU: 1.000001,
        e: 0.0167086,
        iDeg: 0.00005,
        omegaNodeDeg: -11.26064,
        argPeriDeg: 114.20783,
        meanAnomalyJ2000Deg: 357.51716,
        periodYears: 1.000017,
        radiusKm: 6371.0,
        muKm3S2: 398600.4418,
        parkingAltKm: 200,
      },
    },
    {
      id: 'moon',
      name: 'Moon (Luna)',
      zh: '月球',
      aliases: ['Luna', '月亮', '地球卫星'],
      category: 'moon',
      note: '地球唯一天然卫星，阿波罗计划目的地（距地 384,400 km）',
      color: '#cfd5df',
      featured: true,
      orbit: {
        parentId: 'earth',
        aAU: 384400 / AU_IN_KM,
        e: 0.0549,
        iDeg: 5.145,
        omegaNodeDeg: 125.08,
        argPeriDeg: 318.15,
        meanAnomalyJ2000Deg: 135.27,
        periodYears: 27.321661 / 365.25,
        radiusKm: 1737.4,
        muKm3S2: 4902.8,
        parkingAltKm: 100,
      },
    },
    {
      id: 'iss',
      name: 'International Space Station',
      zh: '国际空间站',
      aliases: ['ISS', '国际空间站', 'International Space Station'],
      category: 'spacecraft_landmark',
      kind: 'station',
      note: '近地轨道载人空间站，轨道高度约 419 km、倾角 51.64°、周期约 92.7 分钟。',
      color: '#d7dde6',
      featured: true,
      orbit: {
        parentId: 'earth',
        aAU: (6371 + 419) / AU_IN_KM,
        e: 0.0005,
        iDeg: 51.64,
        omegaNodeDeg: 0,
        argPeriDeg: 0,
        meanAnomalyJ2000Deg: 0,
        periodYears: 92.68 / (24 * 60 * 365.25),
        radiusKm: 0.0545,
        muKm3S2: 2.8e-11,
        parkingAltKm: 0.4,
      },
    },
    {
      id: 'css',
      name: 'Tiangong Space Station',
      zh: '中国空间站（天宫）',
      aliases: ['CSS', 'Tiangong', '天宫', '中国空间站'],
      category: 'spacecraft_landmark',
      kind: 'station',
      note: '中国近地轨道空间站，轨道高度约 390 km、倾角 41.47°、周期约 92.2 分钟。',
      color: '#e3d3b5',
      featured: true,
      orbit: {
        parentId: 'earth',
        aAU: (6371 + 390) / AU_IN_KM,
        e: 0.0003,
        iDeg: 41.47,
        omegaNodeDeg: 0,
        argPeriDeg: 0,
        meanAnomalyJ2000Deg: 120,
        periodYears: 92.2 / (24 * 60 * 365.25),
        radiusKm: 0.019,
        muKm3S2: 6.7e-12,
        parkingAltKm: 0.2,
      },
    },
    {
      id: 'mars',
      name: 'Mars',
      zh: '火星',
      category: 'planet',
      note: '经典霍曼转移目标，每 26 个月一次发射窗口',
      color: '#e06b42',
      featured: true,
      orbit: {
        parentId: 'sol',
        aAU: 1.523679,
        e: 0.0934,
        iDeg: 1.85,
        omegaNodeDeg: 49.558,
        argPeriDeg: 286.502,
        meanAnomalyJ2000Deg: 19.373,
        periodYears: 1.880816,
        radiusKm: 3389.5,
        muKm3S2: 42828.37,
        parkingAltKm: 250,
      },
    },
    {
      id: 'phobos',
      name: 'Phobos',
      zh: '火卫一 (Phobos)',
      category: 'moon',
      note: '火星最大卫星，距火星中心仅 9,376 km，每 7.6 小时公转一圈',
      color: '#a89f96',
      orbit: {
        parentId: 'mars',
        aAU: 9376 / AU_IN_KM,
        e: 0.0151,
        iDeg: 1.09,
        omegaNodeDeg: 45,
        argPeriDeg: 150,
        meanAnomalyJ2000Deg: 90,
        periodYears: 0.3189 / 365.25,
        radiusKm: 11.27,
        muKm3S2: 0.00071,
        parkingAltKm: 5,
      },
    },
    {
      id: 'ceres',
      name: 'Ceres (Asteroid Belt)',
      zh: '谷神星 (小行星带)',
      category: 'dwarf_planet',
      note: '《苍穹浩瀚》谷神星空间站所在地，小行星带最大天体',
      color: '#9e9b95',
      featured: true,
      orbit: {
        parentId: 'sol',
        aAU: 2.769165,
        e: 0.075823,
        iDeg: 10.593,
        omegaNodeDeg: 80.305,
        argPeriDeg: 73.597,
        meanAnomalyJ2000Deg: 95.989,
        periodYears: 4.604,
        radiusKm: 469.7,
        muKm3S2: 62.63,
        parkingAltKm: 100,
      },
    },
    {
      id: 'jupiter',
      name: 'Jupiter',
      zh: '木星',
      category: 'planet',
      note: '太阳系最大气态巨行星，引力弹弓枢纽',
      color: '#d9a46c',
      featured: true,
      orbit: {
        parentId: 'sol',
        aAU: 5.2044,
        e: 0.0489,
        iDeg: 1.303,
        omegaNodeDeg: 100.464,
        argPeriDeg: 273.867,
        meanAnomalyJ2000Deg: 20.02,
        periodYears: 11.862,
        radiusKm: 69911,
        muKm3S2: 126686534,
        parkingAltKm: 20000,
      },
    },
    {
      id: 'io',
      name: 'Io (Jupiter I)',
      zh: '木卫一 (Io)',
      category: 'moon',
      note: '太阳系火山活动最剧烈的天体，受木星潮汐加热驱动',
      color: '#facc15',
      orbit: {
        parentId: 'jupiter',
        aAU: 421700 / AU_IN_KM,
        e: 0.0041,
        iDeg: 0.05,
        omegaNodeDeg: 43.9,
        argPeriDeg: 84.1,
        meanAnomalyJ2000Deg: 342.0,
        periodYears: 1.7691 / 365.25,
        radiusKm: 1821.6,
        muKm3S2: 5959.9,
        parkingAltKm: 100,
      },
    },
    {
      id: 'europa',
      name: 'Europa (Jupiter II)',
      zh: '木卫二 (Europa)',
      category: 'moon',
      note: '冰壳之下蕴藏全球性液态海洋，地外生命搜索头号目标',
      color: '#e2e8f0',
      featured: true,
      orbit: {
        parentId: 'jupiter',
        aAU: 671034 / AU_IN_KM,
        e: 0.009,
        iDeg: 0.47,
        omegaNodeDeg: 219.1,
        argPeriDeg: 88.9,
        meanAnomalyJ2000Deg: 171.0,
        periodYears: 3.5512 / 365.25,
        radiusKm: 1560.8,
        muKm3S2: 3202.7,
        parkingAltKm: 100,
      },
    },
    {
      id: 'ganymede',
      name: 'Ganymede (Jupiter III)',
      zh: '木卫三 (Ganymede)',
      category: 'moon',
      note: '太阳系最大卫星（体积超水星），拥有自身磁场，《苍穹浩瀚》农业中心',
      color: '#cbd5e1',
      orbit: {
        parentId: 'jupiter',
        aAU: 1070412 / AU_IN_KM,
        e: 0.0013,
        iDeg: 0.2,
        omegaNodeDeg: 63.5,
        argPeriDeg: 192.4,
        meanAnomalyJ2000Deg: 317.5,
        periodYears: 7.1546 / 365.25,
        radiusKm: 2634.1,
        muKm3S2: 9887.8,
        parkingAltKm: 150,
      },
    },
    {
      id: 'callisto',
      name: 'Callisto (Jupiter IV)',
      zh: '木卫四 (Callisto)',
      category: 'moon',
      note: '木星强辐射带外缘的古老冰岩卫星，理想深空基地选址',
      color: '#94a3b8',
      orbit: {
        parentId: 'jupiter',
        aAU: 1882709 / AU_IN_KM,
        e: 0.0074,
        iDeg: 0.19,
        omegaNodeDeg: 298.8,
        argPeriDeg: 52.6,
        meanAnomalyJ2000Deg: 181.4,
        periodYears: 16.689 / 365.25,
        radiusKm: 2410.3,
        muKm3S2: 7179.3,
        parkingAltKm: 150,
      },
    },
    {
      id: 'saturn',
      name: 'Saturn',
      zh: '土星',
      category: 'planet',
      note: '拥有壮丽光环，《星际穿越》太阳系虫洞入口所在地',
      color: '#e6cf99',
      featured: true,
      orbit: {
        parentId: 'sol',
        aAU: 9.5826,
        e: 0.0565,
        iDeg: 2.485,
        omegaNodeDeg: 113.665,
        argPeriDeg: 339.392,
        meanAnomalyJ2000Deg: 317.02,
        periodYears: 29.457,
        radiusKm: 58232,
        muKm3S2: 37931187,
        parkingAltKm: 15000,
      },
    },
    {
      id: 'enceladus',
      name: 'Enceladus (Saturn II)',
      zh: '土卫二 (Enceladus)',
      category: 'moon',
      note: '南极虎斑裂隙持续喷射冰水羽流，卡西尼号实测存在有机分子',
      color: '#f8fafc',
      orbit: {
        parentId: 'saturn',
        aAU: 237948 / AU_IN_KM,
        e: 0.0047,
        iDeg: 0.02,
        omegaNodeDeg: 120,
        argPeriDeg: 40,
        meanAnomalyJ2000Deg: 60,
        periodYears: 1.3702 / 365.25,
        radiusKm: 252.1,
        muKm3S2: 7.2,
        parkingAltKm: 50,
      },
    },
    {
      id: 'titan',
      name: 'Titan (Saturn VI)',
      zh: '土卫六 (Titan)',
      category: 'moon',
      note: '太阳系唯一拥有浓厚大气与液态烃湖泊的卫星，惠更斯号着陆地',
      color: '#f59e0b',
      featured: true,
      orbit: {
        parentId: 'saturn',
        aAU: 1221870 / AU_IN_KM,
        e: 0.0288,
        iDeg: 0.35,
        omegaNodeDeg: 28.0,
        argPeriDeg: 180.5,
        meanAnomalyJ2000Deg: 163.3,
        periodYears: 15.945 / 365.25,
        radiusKm: 2574.7,
        muKm3S2: 8978.1,
        parkingAltKm: 400,
      },
    },
    {
      id: 'uranus',
      name: 'Uranus',
      zh: '天王星',
      category: 'planet',
      note: '冰巨星，自转轴几乎躺平于黄道面',
      color: '#7cd4e0',
      orbit: {
        parentId: 'sol',
        aAU: 19.2184,
        e: 0.046381,
        iDeg: 0.773,
        omegaNodeDeg: 74.006,
        argPeriDeg: 96.9988,
        meanAnomalyJ2000Deg: 142.2386,
        periodYears: 84.0205,
        radiusKm: 25362,
        muKm3S2: 5793939,
        parkingAltKm: 5000,
      },
    },
    {
      id: 'neptune',
      name: 'Neptune',
      zh: '海王星',
      category: 'planet',
      note: '太阳系最外侧大行星（~30 AU）',
      color: '#4674e6',
      orbit: {
        parentId: 'sol',
        aAU: 30.11,
        e: 0.009456,
        iDeg: 1.77,
        omegaNodeDeg: 131.784,
        argPeriDeg: 276.336,
        meanAnomalyJ2000Deg: 256.228,
        periodYears: 164.8,
        radiusKm: 24622,
        muKm3S2: 6836529,
        parkingAltKm: 5000,
      },
    },
    {
      id: 'triton',
      name: 'Triton (Neptune I)',
      zh: '海卫一 (Triton)',
      category: 'moon',
      note: '海王星最大卫星，逆行轨道表明它是被捕获的柯伊伯带矮行星',
      color: '#fbcfe8',
      orbit: {
        parentId: 'neptune',
        aAU: 354759 / AU_IN_KM,
        e: 0.000016,
        iDeg: 156.8,
        omegaNodeDeg: 177.6,
        argPeriDeg: 220.5,
        meanAnomalyJ2000Deg: 85.0,
        periodYears: 5.8768 / 365.25,
        radiusKm: 1353.4,
        muKm3S2: 1427.6,
        parkingAltKm: 100,
      },
    },
    {
      id: 'pluto',
      name: 'Pluto (Kuiper Belt)',
      zh: '冥王星 (柯伊伯带)',
      category: 'dwarf_planet',
      note: '柯伊伯带代表矮行星，高轨道倾角 (17.16°)',
      color: '#bfa99b',
      orbit: {
        parentId: 'sol',
        aAU: 39.482,
        e: 0.2488,
        iDeg: 17.16,
        omegaNodeDeg: 110.299,
        argPeriDeg: 113.834,
        meanAnomalyJ2000Deg: 14.53,
        periodYears: 247.94,
        radiusKm: 1188.3,
        muKm3S2: 871,
        parkingAltKm: 200,
      },
    },
  ];

  for (const [
    id,
    name,
    zh,
    number,
    radiusKm,
    muKm3S2,
    aAU,
    e,
    iDeg,
    omegaNodeDeg,
    argPeriDeg,
    meanAnomalyJ2000Deg,
    days,
  ] of minorBodies) {
    const belt = aAU < 5;
    const dwarf = name === 'Haumea' || name === 'Makemake';
    const region = belt
      ? '主小行星带'
      : name === 'Sedna'
        ? '远日天体，可能与内奥尔特云有关，归属未定'
        : '柯伊伯带';
    rawDefs.push({
      id,
      name,
      zh,
      aliases: [
        String(number),
        region,
        belt ? 'Asteroid Belt' : name === 'Sedna' ? 'Oort Cloud' : 'Kuiper Belt',
      ],
      category: dwarf ? 'dwarf_planet' : 'planet',
      kind: dwarf ? 'dwarf_planet' : 'asteroid',
      color: belt ? '#b7aba0' : '#e2bba5',
      note: `${region}。JPL SBDB ${number} 轨道根数，二体近似；半径及引力参数为估值。`,
      orbit: {
        parentId: 'sol',
        aAU,
        e,
        iDeg,
        omegaNodeDeg,
        argPeriDeg,
        meanAnomalyJ2000Deg,
        periodYears: days / 365.25,
        radiusKm,
        muKm3S2,
        parkingAltKm: 50,
      },
    });
  }

  for (const [
    parentId,
    horizonsId,
    name,
    zh,
    radiusKm,
    gm,
    axisKm,
    e,
    iDeg,
    omegaNodeDeg,
    argPeriDeg,
    meanAnomalyJ2000Deg,
    periodDays,
  ] of SOLAR_MOONS) {
    rawDefs.push({
      id: name.toLowerCase(),
      name,
      zh,
      aliases: [`NAIF ${horizonsId}`, `Horizons ${horizonsId}`],
      category: 'moon',
      color: '#b8c4d0',
      note: '轨道采用 JPL Horizons 的 J2000 瞬时根数作开普勒近似。',
      orbit: {
        parentId,
        aAU: axisKm / AU_IN_KM,
        e,
        iDeg,
        omegaNodeDeg,
        argPeriDeg,
        meanAnomalyJ2000Deg,
        periodYears: periodDays / 365.25,
        radiusKm,
        muKm3S2: gm,
        parkingAltKm: Math.max(2, Math.min(100, radiusKm * 0.3)),
      },
    });
  }

  const resolved = new Map<string, CelestialBody>();
  const bodies: CelestialBody[] = [];

  for (const def of rawDefs) {
    const isStellar = ['solar_star', 'nearby_star', 'bright_star', 'exoplanet_host'].includes(def.category);
    const massSolar = def.massSolar ?? (
      isStellar
        ? estimateStellarMassSolar(def.spect)
        : def.orbit ? def.orbit.muKm3S2 / MU_SUN_KM3_S2 : undefined
    );
    const massKg = def.massKg ?? (
      def.orbit ? def.orbit.muKm3S2 / 6.6743e-20
        : massSolar !== undefined ? massSolar * 1.98847e30
          : undefined
    );
    if (!def.orbit) {
      const body: CelestialBody = {
        ...def,
        ...(massSolar !== undefined && { massSolar }),
        ...(massKg !== undefined && { massKg }),
        ...(!def.massSource && isStellar && {
          massSource: def.fiction ? 'fictional-parameter' as const
            : def.category === 'solar_star' ? 'catalog' as const
              : 'spectral-estimate' as const,
        }),
        posLy: [0, 0, 0],
        velKmS: [0, 0, 0],
        distLy: 0,
      };
      resolved.set(body.id, body);
      bodies.push(body);
      continue;
    }
    const { posLy, velKmS } = computeOrbitPositionLy(def.orbit, epochDate);
    let finalPos: Vec3 = posLy;
    let finalVel: Vec3 = velKmS;

    if (def.orbit.parentId !== 'sol') {
      const parent = resolved.get(def.orbit.parentId);
      if (parent) {
        finalPos = [
          parent.posLy[0] + posLy[0],
          parent.posLy[1] + posLy[1],
          parent.posLy[2] + posLy[2],
        ];
        finalVel = [
          (parent.velKmS?.[0] ?? 0) + velKmS[0],
          (parent.velKmS?.[1] ?? 0) + velKmS[1],
          (parent.velKmS?.[2] ?? 0) + velKmS[2],
        ];
      }
    }

    const distLy = Math.hypot(finalPos[0], finalPos[1], finalPos[2]);
    const body: CelestialBody = {
      ...def,
      ...(massSolar !== undefined && { massSolar }),
      ...(massKg !== undefined && { massKg }),
      ...(!def.massSource && { massSource: def.fiction ? 'fictional-parameter' as const : 'catalog' as const }),
      posLy: finalPos,
      velKmS: finalVel,
      distLy,
    };
    resolved.set(body.id, body);
    bodies.push(body);
  }

  return bodies;
}

// Fast lookup map of Solar System orbits for arbitrary-epoch evaluation (Principia frames & Time Warp)
const SOLAR_ORBIT_DEFS = new Map<string, NonNullable<CelestialBody['orbit']>>();
for (const b of createSolarSystemBodies(new Date(Date.UTC(2000, 0, 1, 12, 0, 0)))) {
  if (b.orbit) SOLAR_ORBIT_DEFS.set(b.id, b.orbit);
}

/**
 * Check whether a body belongs to the Solar System ephemeris table
 */
export function isSolarSystemEphemerisBody(bodyId: string): boolean {
  return bodyId === 'sol' || SOLAR_ORBIT_DEFS.has(bodyId);
}

/**
 * Compute exact ICRS J2000 position (in light-years) of any Solar System body at an arbitrary epoch timestamp (ms).
 */
export function getSolarBodyPosAtMs(bodyId: string, timeMs: number): Vec3 {
  if (bodyId === 'sol') return [0, 0, 0];
  const orbit = SOLAR_ORBIT_DEFS.get(bodyId);
  if (!orbit) return [0, 0, 0];
  const { posLy } = computeOrbitPositionLy(orbit, new Date(timeMs));
  if (orbit.parentId !== 'sol') {
    const parentPos = getSolarBodyPosAtMs(orbit.parentId, timeMs);
    return [parentPos[0] + posLy[0], parentPos[1] + posLy[1], parentPos[2] + posLy[2]];
  }
  return posLy;
}

/**
 * Update an array of Solar System CelestialBody objects in-place to a new epoch timestamp (ms).
 */
export function updateSolarBodiesAtMs(bodies: CelestialBody[], timeMs: number): void {
  const date = new Date(timeMs);
  const byId = new Map<string, CelestialBody>();
  for (const b of bodies) byId.set(b.id, b);

  for (const b of bodies) {
    if (!b.orbit) continue;
    const { posLy, velKmS } = computeOrbitPositionLy(b.orbit, date);
    if (b.orbit.parentId !== 'sol') {
      const parent = byId.get(b.orbit.parentId);
      if (parent) {
        b.posLy = [
          parent.posLy[0] + posLy[0],
          parent.posLy[1] + posLy[1],
          parent.posLy[2] + posLy[2],
        ];
        b.velKmS = [
          (parent.velKmS?.[0] ?? 0) + velKmS[0],
          (parent.velKmS?.[1] ?? 0) + velKmS[1],
          (parent.velKmS?.[2] ?? 0) + velKmS[2],
        ];
        b.distLy = Math.hypot(b.posLy[0], b.posLy[1], b.posLy[2]);
        continue;
      }
    }
    b.posLy = posLy;
    b.velKmS = velKmS;
    b.distLy = Math.hypot(posLy[0], posLy[1], posLy[2]);
  }
}

/**
 * Real deep-space & galactic landmarks (exact ICRS RA/Dec/Distance -> XYZ light-years)
 * that are outside the HYG parallax cutoff or are non-stellar objects.
 */
const deepSpaceLandmarks: CelestialBody[] = [
  {
    id: 'kerbol',
    name: 'Kerbol (KSP Home Star)',
    zh: '坎巴拉恒星 / Kerbol (《坎巴拉太空计划》)',
    category: 'exoplanet_host',
    note: '《坎巴拉太空计划》原版 KSP 1 的母恒星，拥有 7 颗行星与 9 颗卫星。距太阳 28.4 光年为星图示意位置。',
    fiction: { work: '坎巴拉太空计划', kind: 'system', source: 'https://wiki.kerbalspaceprogram.com/wiki/Kerbol' },
    fictionParameters: [{
      parameter: '恒星半径、质量、GM',
      level: 'game',
      source: 'https://wiki.kerbalspaceprogram.com/wiki/Kerbol',
      detail: 'KSP 1 原版恒星数据。半径 261,600 km。',
    }],
    posLy: raDecDistToIcrs(142.0, 22.5, 28.4),
    distLy: 28.4,
    spect: 'G4V',
    massSolar: 1.7565459e28 / 1.98847e30,
    massKg: 1.7565459e28,
    radiusKm: 261_600,
    muKm3S2: KSP_KERBOL_GM_KM3_S2,
    massSource: 'game-catalog',
    color: '#ffe07d',
    featured: true,
  },
  {
    id: 'trappist-1',
    name: 'TRAPPIST-1',
    zh: '特拉比斯特-1 (TRAPPIST-1)',
    category: 'exoplanet_host',
    note: '拥有 7 颗类地行星的超冷红矮星系统，其中 3 颗位于宜居带 (40.66 ly)',
    posLy: raDecDistToIcrs(346.622, -5.0414, 40.66),
    distLy: 40.66,
    spect: 'M8V',
    color: '#ff6b4a',
    featured: true,
  },
  {
    id: 'kepler-186',
    name: 'Kepler-186',
    zh: '开普勒-186',
    category: 'exoplanet_host',
    note: '首个发现宜居带地球尺寸系外行星 Kepler-186f 的恒星 (~582 ly)',
    posLy: raDecDistToIcrs(298.6527, 43.955, 582),
    distLy: 582,
    spect: 'M1V',
    color: '#ff8a5b',
    featured: true,
  },
  {
    id: 'pleiades',
    name: 'Pleiades (M45)',
    zh: '昴宿星团 (M45)',
    category: 'nebula',
    note: '金牛座著名疏散星团，年轻蓝白亮星集群 (~444 ly)',
    posLy: raDecDistToIcrs(56.75, 24.1167, 444),
    distLy: 444,
    color: '#88ccff',
    featured: true,
  },
  {
    id: 'orion-nebula',
    name: 'Orion Nebula (M42)',
    zh: '猎户座大星云 (M42)',
    category: 'nebula',
    note: '距地球最近的大型恒星形成区 (~1,344 ly)',
    posLy: raDecDistToIcrs(83.8221, -5.3911, 1344),
    distLy: 1344,
    color: '#e879f9',
    featured: true,
  },
  {
    id: 'crab-nebula',
    name: 'Crab Nebula (M1)',
    zh: '蟹状星云 (M1)',
    category: 'nebula',
    note: '公元 1054 年超新星遗迹与脉冲星 (~6,500 ly)',
    posLy: raDecDistToIcrs(83.6331, 22.0145, 6500),
    distLy: 6500,
    color: '#38bdf8',
  },
  {
    id: 'cygnus-x1',
    name: 'Cygnus X-1',
    zh: '天鹅座 X-1 (黑洞)',
    category: 'black_hole',
    note: '人类最早确认的恒星级黑洞双星系统，约 21 倍太阳质量 (~7,200 ly)',
    posLy: raDecDistToIcrs(299.5903, 35.2016, 7200),
    distLy: 7200,
    massSolar: 21,
    massKg: 21 * 1.98847e30,
    massSource: 'catalog',
    color: '#f97316',
    featured: true,
  },
  {
    id: 'terminal-egress',
    name: 'Terminal Egress (Stellaris · L-Cluster)',
    zh: '终末出口 (《群星》L-星团枢纽)',
    category: 'black_hole',
    note: '《群星》位于银河系银盘之外的孤立 L-星团唯一入口黑洞星系，经由 L-星门（L-Gate）联通全银河 (~52,000 ly)',
    posLy: raDecDistToIcrs(312.0, 52.0, 52_000),
    distLy: 52_000,
    massSolar: 1_000_000,
    massKg: 1_000_000 * 1.98847e30,
    massSource: 'fictional-parameter',
    color: '#22d3ee',
    featured: true,
  },
  {
    id: 'l-cluster-factory',
    name: 'Gray Tempest Factory (L-Cluster Core)',
    zh: '灰蛊纳米母厂星系 (L-星团深处)',
    category: 'black_hole',
    note: '《群星》L-星团最深处的纳米天灾核心黑洞星系，矗立着源源不断吐出灰蛊舰队的纳米兵工厂 (~54,200 ly)',
    posLy: raDecDistToIcrs(314.8, 54.4, 54_200),
    distLy: 54_200,
    massSolar: 1_000_000,
    massKg: 1_000_000 * 1.98847e30,
    massSource: 'fictional-parameter',
    color: '#f43f5e',
    featured: true,
  },
  {
    id: 'l-cluster-dessanu',
    name: 'Dessanu Core (L-Cluster)',
    zh: '德萨努主星系 (L-星团)',
    category: 'exoplanet_host',
    note: '《群星》德萨努和谐体文明所在的金色主序星系，拥有高度改造的纳米盖亚世界 (~53,100 ly)',
    posLy: raDecDistToIcrs(310.2, 53.6, 53_100),
    distLy: 53_100,
    spect: 'G1V',
    color: '#facc15',
    featured: true,
  },
  {
    id: 'l-cluster-drake',
    name: 'L-Drake Roost (L-Cluster)',
    zh: 'L-星龙巢穴 (L-星团)',
    category: 'exoplanet_host',
    note: '《群星》炙热蓝巨星系，纳米拟态生物 L-星龙的栖息与孵育之地 (~52,850 ly)',
    posLy: raDecDistToIcrs(313.6, 50.8, 52_850),
    distLy: 52_850,
    spect: 'B3III',
    color: '#60a5fa',
  },
  {
    id: 'l-cluster-gray',
    name: "Gray's Haven (L-Cluster)",
    zh: '灰风静默星系 (L-星团)',
    category: 'exoplanet_host',
    note: '《群星》孤寂的橙矮星系，可在此唤醒由整个星团纳米集群融合而成的传奇领袖「灰风」(Gray) (~51,450 ly)',
    posLy: raDecDistToIcrs(309.5, 51.1, 51_450),
    distLy: 51_450,
    spect: 'K4V',
    color: '#94a3b8',
  },
  {
    id: 'l-cluster-forge',
    name: 'Nanite Forge Beta (L-Cluster)',
    zh: '纳米锻炉 β (L-星团)',
    category: 'exoplanet_host',
    note: '《群星》富含稀缺战略资源「纳米机器人」的 A 型亮星系统 (~53,600 ly)',
    posLy: raDecDistToIcrs(312.9, 53.2, 53_600),
    distLy: 53_600,
    spect: 'A2V',
    color: '#e0f2fe',
  },
  {
    id: 'l-cluster-rim',
    name: 'L-Cluster Rim Outpost',
    zh: 'L-星团边疆哨站',
    category: 'exoplanet_host',
    note: '俯瞰整片银河系银盘的 L-星团最外缘红巨星系统 (~55,100 ly)',
    posLy: raDecDistToIcrs(315.9, 52.7, 55_100),
    distLy: 55_100,
    spect: 'M1III',
    color: '#fb923c',
  },
  {
    id: 'cybrex-alpha',
    name: 'Cybrex Alpha (Stellaris · Ringworld)',
    zh: '赛博勒克斯阿尔法 (《群星》先驱者环世界)',
    category: 'nebula',
    note: '《群星》远古机械先驱者赛博勒克斯遗留的四段式恒星级环世界巨构 (~14,500 ly)',
    posLy: raDecDistToIcrs(235.0, -34.0, 14_500),
    distLy: 14_500,
    color: '#38bdf8',
    featured: true,
  },
  {
    id: 'dyson-sphere-sys',
    name: 'Dyson Sphere System (Stellaris)',
    zh: '戴森球巨构星系 (《群星》恒星能源核心)',
    category: 'exoplanet_host',
    note: '《群星》完全包裹主序星汲取恒星辐射能量的终极巨型结构 (+4,000 能量币/月, ~8,200 ly)',
    posLy: raDecDistToIcrs(280.0, 18.0, 8_200),
    distLy: 8_200,
    color: '#facc15',
  },
  {
    id: 'gargantua',
    name: 'Gargantua (Interstellar)',
    zh: '卡冈图雅黑洞 (《星际穿越》)',
    category: 'black_hole',
    note: '《星际穿越》1 亿倍太阳质量高速自旋超大质量黑洞，经由土星虫洞可达（科幻设定）',
    posLy: raDecDistToIcrs(185.0, -18.0, 10_000),
    distLy: 10_000,
    massSolar: 100_000_000,
    massKg: 100_000_000 * 1.98847e30,
    massSource: 'fictional-parameter',
    color: '#fb923c',
    featured: true,
  },
  {
    id: 'sgr-a',
    name: 'Sagittarius A* (Galactic Center)',
    zh: '人马座 A* (银心黑洞)',
    category: 'black_hole',
    note: '银河系中心超大质量黑洞，约 430 万倍太阳质量 (26,670 ly)',
    posLy: raDecDistToIcrs(266.4168, -29.0078, 26670),
    distLy: 26670,
    massSolar: 4_300_000,
    massKg: 4_300_000 * 1.98847e30,
    massSource: 'catalog',
    color: '#fbbf24',
    featured: true,
  },
  {
    id: 'lmc',
    name: 'Large Magellanic Cloud (LMC)',
    zh: '大麦哲伦星系 (LMC)',
    category: 'local_group',
    note: '银河系最大伴星系，距太阳约 16.3 万光年（本星系群）',
    posLy: raDecDistToIcrs(80.8942, -69.7561, 163_000),
    distLy: 163_000,
    color: '#60a5fa',
    featured: true,
  },
  {
    id: 'smc',
    name: 'Small Magellanic Cloud (SMC)',
    zh: '小麦哲伦星系 (SMC)',
    category: 'local_group',
    note: '银河系不规则伴星系，距太阳约 20 万光年（本星系群）',
    posLy: raDecDistToIcrs(13.1583, -72.8003, 200_000),
    distLy: 200_000,
    color: '#93c5fd',
    featured: true,
  },
  {
    id: 'sgr-dsph',
    name: 'Sagittarius Dwarf Spheroidal',
    zh: '人马座矮椭球星系 (Sgr dSph)',
    category: 'local_group',
    note: '正在被银河系潮汐吸积的近邻伴星系 (~6.5 万光年)',
    posLy: raDecDistToIcrs(283.8313, -30.5453, 65_000),
    distLy: 65_000,
    color: '#f59e0b',
  },
  {
    id: 'umi-dwarf',
    name: 'Ursa Minor Dwarf',
    zh: '小熊座矮星系',
    category: 'local_group',
    note: '本星系群内古老的银河系卫星矮星系 (~20 万光年)',
    posLy: raDecDistToIcrs(227.2854, 67.2225, 200_000),
    distLy: 200_000,
    color: '#cbd5e1',
  },
  {
    id: 'draco-dwarf',
    name: 'Draco Dwarf Galaxy',
    zh: '天龙座矮星系',
    category: 'local_group',
    note: '暗物质占比极高的银河系卫星矮星系 (~26 万光年)',
    posLy: raDecDistToIcrs(260.0517, 57.9153, 260_000),
    distLy: 260_000,
    color: '#94a3b8',
  },
  {
    id: 'ngc-6822',
    name: "Barnard's Galaxy (NGC 6822)",
    zh: '巴纳德星系 (NGC 6822)',
    category: 'local_group',
    note: '本星系群棒旋不规则矮星系，距太阳约 163 万光年',
    posLy: raDecDistToIcrs(296.2358, -14.7892, 1_630_000),
    distLy: 1_630_000,
    color: '#38bdf8',
  },
  {
    id: 'ic-1613',
    name: 'IC 1613',
    zh: 'IC 1613 矮星系',
    category: 'local_group',
    note: '鲸鱼座方向本星系群孤立矮星系 (~238 万光年)',
    posLy: raDecDistToIcrs(16.1992, 2.1178, 2_380_000),
    distLy: 2_380_000,
    color: '#7dd3fc',
  },
  {
    id: 'andromeda',
    name: 'Andromeda Galaxy (M31)',
    zh: '仙女座星系 (M31)',
    category: 'local_group',
    note: '本星系群最大螺旋星系，正以 ~110 km/s 朝银河系靠近 (~253.7 万光年)',
    posLy: raDecDistToIcrs(10.6847, 41.2687, 2_537_000),
    distLy: 2_537_000,
    color: '#c084fc',
    featured: true,
  },
  {
    id: 'm32',
    name: 'M32 (Andromeda Satellite)',
    zh: 'M32 矮椭圆星系',
    category: 'local_group',
    note: '仙女座星系核心致密伴星系 (~249 万光年)',
    posLy: raDecDistToIcrs(10.6743, 40.8652, 2_490_000),
    distLy: 2_490_000,
    color: '#e9d5ff',
  },
  {
    id: 'm110',
    name: 'M110 (NGC 205)',
    zh: 'M110 矮椭圆星系',
    category: 'local_group',
    note: '仙女座星系最亮伴星系 (~269 万光年)',
    posLy: raDecDistToIcrs(10.0919, 41.6854, 2_690_000),
    distLy: 2_690_000,
    color: '#d8b4fe',
  },
  {
    id: 'triangulum',
    name: 'Triangulum Galaxy (M33)',
    zh: '三角座星系 (M33)',
    category: 'local_group',
    note: '本星系群第三大螺旋星系，距太阳约 273 万光年',
    posLy: raDecDistToIcrs(23.4621, 30.66, 2_730_000),
    distLy: 2_730_000,
    color: '#a78bfa',
    featured: true,
  },
  {
    id: 'wlm',
    name: 'WLM (Wolf-Lundmark-Melotte)',
    zh: 'WLM 矮星系',
    category: 'local_group',
    note: '本星系群外缘孤立不规则矮星系 (~304 万光年)',
    posLy: raDecDistToIcrs(0.4923, -15.4609, 3_040_000),
    distLy: 3_040_000,
    color: '#818cf8',
  },
  {
    id: 'k2-18',
    name: 'K2-18',
    zh: 'K2-18 (狮子座红矮星)',
    category: 'exoplanet_host',
    note: '距太阳 124 光年的红矮星，其宜居带行星 K2-18 b 被 JWST 检出甲烷与二氧化碳',
    posLy: raDecDistToIcrs(172.5605, 7.5884, 124),
    distLy: 124,
    spect: 'M2.5V',
    color: '#fb923c',
  },
  {
    id: 'lhs-1140',
    name: 'LHS 1140',
    zh: 'LHS 1140 (鲸鱼座红矮星)',
    category: 'exoplanet_host',
    note: '距太阳仅 49 光年，拥有顶级海洋候选超级地球 LHS 1140 b',
    posLy: raDecDistToIcrs(11.2472, -15.2715, 48.8),
    distLy: 48.8,
    spect: 'M4.5V',
    color: '#f87171',
  },
  {
    id: 'kepler-22',
    name: 'Kepler-22',
    zh: '开普勒-22',
    category: 'exoplanet_host',
    note: '天鹅座类日恒星 (~638 ly)，拥有首个开普勒确认的宜居带行星 Kepler-22b',
    posLy: raDecDistToIcrs(289.2175, 47.8845, 638),
    distLy: 638,
    spect: 'G5V',
    color: '#fde047',
  },
  {
    id: 'eagle-nebula',
    name: 'Eagle Nebula / Pillars of Creation (M16)',
    zh: '鹰状星云 · 创生之柱 (M16)',
    category: 'nebula',
    note: '巨蛇座著名恒星诞生区，哈勃与 JWST 标志性深空地标 (~5,700 ly)',
    posLy: raDecDistToIcrs(274.7, -13.8167, 5700),
    distLy: 5700,
    color: '#f472b6',
    featured: true,
  },
  {
    id: 'eta-carinae',
    name: 'Eta Carinae (Homunculus Nebula)',
    zh: '船底座 η (海山二极超巨星)',
    category: 'nebula',
    note: '质量超 100 倍太阳的极超新星候选双星系统 (~7,500 ly)',
    posLy: raDecDistToIcrs(161.265, -59.6844, 7500),
    distLy: 7500,
    color: '#fb7185',
  },
  {
    id: 'omega-centauri',
    name: 'Omega Centauri (NGC 5139)',
    zh: '半人马座 ω (最大球状星团)',
    category: 'nebula',
    note: '银河系最大球状星团，包含约 1,000 万颗古老恒星 (~17,090 ly)',
    posLy: raDecDistToIcrs(201.697, -47.4795, 17090),
    distLy: 17090,
    color: '#fef08a',
  },
  {
    id: 'fornax-dwarf',
    name: 'Fornax Dwarf Spheroidal',
    zh: '天炉座矮星系',
    category: 'local_group',
    note: '本星系群银河系伴星系，拥有 6 个古老球状星团 (~46 万光年)',
    posLy: raDecDistToIcrs(39.997, -34.449, 460_000),
    distLy: 460_000,
    color: '#93c5fd',
  },
  {
    id: 'sculptor-dwarf',
    name: 'Sculptor Dwarf Galaxy',
    zh: '玉夫座矮星系',
    category: 'local_group',
    note: '位于南银极方向的银河系卫星矮星系 (~29 万光年)',
    posLy: raDecDistToIcrs(15.039, -33.709, 290_000),
    distLy: 290_000,
    color: '#a5b4fc',
  },
  {
    id: 'leo-i',
    name: 'Leo I Dwarf Galaxy',
    zh: '狮子座 I 矮星系',
    category: 'local_group',
    note: '银河系最遥远的伴星系之一，核心存在超大质量黑洞 (~82 万光年)',
    posLy: raDecDistToIcrs(152.117, 12.306, 820_000),
    distLy: 820_000,
    color: '#c4b5fd',
  },
  {
    id: 'centaurus-a',
    name: 'Centaurus A (NGC 5128)',
    zh: '半人马座 A 射电星系',
    category: 'local_group',
    note: '距银河系最近的活跃星系核与巨型喷流射电星系 (~1,200 万光年)',
    posLy: raDecDistToIcrs(201.365, -43.019, 12_000_000),
    distLy: 12_000_000,
    color: '#f97316',
  },
  {
    id: 'whirlpool-m51',
    name: 'Whirlpool Galaxy (M51)',
    zh: '涡状星系 (M51)',
    category: 'local_group',
    note: '猎犬座经典宏伟旋臂螺旋星系，正与伴星系 NGC 5195 潮汐相互作用 (~2,350 万光年)',
    posLy: raDecDistToIcrs(202.469, 47.195, 23_500_000),
    distLy: 23_500_000,
    color: '#60a5fa',
  },
  {
    id: 'sombrero-m104',
    name: 'Sombrero Galaxy (M104)',
    zh: '草帽星系 (M104)',
    category: 'local_group',
    note: '室女座方向拥有明亮尘埃环与 10 亿倍太阳质量黑洞的壮丽星系 (~3,110 万光年)',
    posLy: raDecDistToIcrs(189.997, -11.623, 31_100_000),
    distLy: 31_100_000,
    color: '#fde68a',
  },
  {
    id: 'm87',
    name: 'Messier 87 (Virgo A / M87*)',
    zh: 'M87 星系 (室女座超大黑洞)',
    category: 'local_group',
    note: '室女座星系团核心巨椭圆星系，首张黑洞照片所在地 (~5,350 万光年)',
    posLy: raDecDistToIcrs(187.7059, 12.3911, 53_500_000),
    distLy: 53_500_000,
    color: '#fb923c',
    featured: true,
  },
];

export const DEEP_SPACE_LANDMARKS = deepSpaceLandmarks.map((body): CelestialBody => {
  const fiction = legacyFiction(body.id, 'system');
  if (!fiction) return body;
  return {
    ...body,
    fiction,
    fictionParameters: body.id === 'gargantua' ? [{
      parameter: '黑洞质量', level: 'official', source: 'https://www.wwnorton.com/books/The-Science-of-Interstellar/',
      detail: 'Kip Thorne《星际穿越中的科学》采用约一亿个太阳质量。附近天体的视觉轨道为示意。',
    }] : [{
      parameter: '尺度与位置', level: 'estimate', source: fiction.source,
      detail: '按游戏中的相对位置和天体类型配置星图参考尺度。游戏星图坐标缺少光年或天文单位换算。',
    }],
  };
});

/**
 * Traversable Sci-Fi Wormhole Network (anchored to real astronomical coordinates)
 */
export const WORMHOLE_NETWORK: WormholeLink[] = [
  {
    id: 'wh-lgate-sol-egress',
    name: 'L-Gate: Sol – Terminal Egress (Stellaris)',
    zh: 'L-星门：土星—终末出口 (《群星》L-星团)',
    fromId: 'saturn',
    toId: 'terminal-egress',
    transitSeconds: 90,
    throatRadiusKm: 12.0,
    note: '《群星》远古纳米机器建造的 L-星门网络，瞬间直通银河系外缘 L-星团',
  },
  {
    id: 'wh-lgate-egress-sgra',
    name: 'L-Gate: Terminal Egress – Galactic Core',
    zh: 'L-星门：终末出口—银心人马座A*',
    fromId: 'terminal-egress',
    toId: 'sgr-a',
    transitSeconds: 120,
    throatRadiusKm: 12.0,
    note: '《群星》通过 L-星团枢纽中转直抵银河核心',
  },
  {
    id: 'wh-lcluster-dessanu',
    name: 'L-Cluster Hyperlane: Terminal Egress – Dessanu Core',
    zh: 'L-星团超航道：终末出口—德萨努主星系',
    fromId: 'terminal-egress',
    toId: 'l-cluster-dessanu',
    transitSeconds: 45,
    throatRadiusKm: 10.0,
    note: 'L-星团内部高速超航道',
  },
  {
    id: 'wh-lcluster-factory',
    name: 'L-Cluster Hyperlane: Dessanu Core – Gray Tempest Factory',
    zh: 'L-星团超航道：德萨努主星系—灰蛊纳米母厂',
    fromId: 'l-cluster-dessanu',
    toId: 'l-cluster-factory',
    transitSeconds: 50,
    throatRadiusKm: 10.0,
    note: '深入 L-星团灰蛊核心的唯一通道',
  },
  {
    id: 'wh-lcluster-drake',
    name: 'L-Cluster Hyperlane: Terminal Egress – L-Drake Roost',
    zh: 'L-星团超航道：终末出口—L-星龙巢穴',
    fromId: 'terminal-egress',
    toId: 'l-cluster-drake',
    transitSeconds: 40,
    throatRadiusKm: 10.0,
    note: '通往 L-星龙栖息星系',
  },
  {
    id: 'wh-lcluster-gray',
    name: "L-Cluster Hyperlane: Terminal Egress – Gray's Haven",
    zh: 'L-星团超航道：终末出口—灰风静默星系',
    fromId: 'terminal-egress',
    toId: 'l-cluster-gray',
    transitSeconds: 40,
    throatRadiusKm: 10.0,
    note: '通往灰风隐居星系',
  },
  {
    id: 'wh-gateway-cybrex',
    name: 'Ancient Gateway: Vega – Cybrex Alpha',
    zh: '远古星门：织女星—赛博勒克斯环世界',
    fromId: 'vega',
    toId: 'cybrex-alpha',
    transitSeconds: 60,
    throatRadiusKm: 15.0,
    note: '《群星》星门网络直达先驱者赛博勒克斯阿尔法环世界',
  },
  {
    id: 'wh-saturn-kerbol',
    name: 'Saturn–Kerbol KSP Wormhole',
    zh: '土星—坎巴拉星系虫洞 (KSP)',
    fromId: 'saturn',
    toId: 'kerbol',
    transitSeconds: 150,
    throatRadiusKm: 2.0,
    note: '直通《坎巴拉太空计划》Kerbol 星系的跨次元虫洞',
  },
  {
    id: 'wh-saturn-gargantua',
    name: 'Saturn–Gargantua Wormhole (Interstellar)',
    zh: '土星—卡冈图雅虫洞 (《星际穿越》)',
    fromId: 'saturn',
    toId: 'gargantua',
    transitSeconds: 300,
    throatRadiusKm: 1.0,
    note: '《星际穿越》永恒号穿越土星轨道旁的爱因斯坦-罗森桥直达卡冈图雅星系',
  },
  {
    id: 'wh-saturn-tauceti',
    name: 'Saturn–Tau Ceti Einstein-Rosen Bridge',
    zh: '土星—天仓五虫洞',
    fromId: 'saturn',
    toId: 'hyg-8096', // fallback resolved dynamically by name/HIP if ID differs
    transitSeconds: 420,
    throatRadiusKm: 1.5,
    note: '《星际穿越》土星近地虫洞延伸至天仓五科研前哨',
  },
  {
    id: 'wh-saturn-sirius',
    name: 'Sol–Sirius Hypergate',
    zh: '土星—天狼星跃迁门',
    fromId: 'saturn',
    toId: 'sirius',
    transitSeconds: 180,
    throatRadiusKm: 2.0,
    note: '太阳系外缘直通天狼星主干枢纽',
  },
  {
    id: 'wh-sirius-vega',
    name: 'Sirius–Vega Conduit',
    zh: '天狼星—织女星虫洞',
    fromId: 'sirius',
    toId: 'vega',
    transitSeconds: 300,
    throatRadiusKm: 2.5,
    note: '《超时空接触》织女星系中继网络',
  },
  {
    id: 'wh-vega-orion',
    name: 'Vega–Orion Arm Gate',
    zh: '织女星—猎户座大星云虫洞',
    fromId: 'vega',
    toId: 'orion-nebula',
    transitSeconds: 600,
    throatRadiusKm: 4.0,
    note: '跨越 1,300 光年猎户旋臂主通道',
  },
  {
    id: 'wh-orion-sgra',
    name: 'Orion–Galactic Core Express',
    zh: '猎户座—银心人马座A*虫洞',
    fromId: 'orion-nebula',
    toId: 'sgr-a',
    transitSeconds: 1200,
    throatRadiusKm: 10.0,
    note: '直达银河系中心超大质量黑洞人马座 A*',
  },
  {
    id: 'wh-sirius-trappist',
    name: 'Sirius–TRAPPIST-1 Relay',
    zh: '天狼星—TRAPPIST-1 虫洞',
    fromId: 'sirius',
    toId: 'trappist-1',
    transitSeconds: 260,
    throatRadiusKm: 1.8,
    note: '通往七行星宜居带恒星系统',
  },
  {
    id: 'wh-sgra-lmc',
    name: 'Milky Way–LMC Magellanic Bridge',
    zh: '银心—大麦哲伦星系虫洞',
    fromId: 'sgr-a',
    toId: 'lmc',
    transitSeconds: 1800,
    throatRadiusKm: 25.0,
    note: '跨银河系伴星系跃迁主干',
  },
  {
    id: 'wh-lmc-m31',
    name: 'Local Group Andromeda Gate',
    zh: '大麦哲伦—仙女座 M31 本星系群虫洞',
    fromId: 'lmc',
    toId: 'andromeda',
    transitSeconds: 3600,
    throatRadiusKm: 80.0,
    note: '横跨 254 万光年本星系群星际空间，直达仙女座星系',
  },
  {
    id: 'wh-m31-m33',
    name: 'Andromeda–Triangulum Conduit',
    zh: '仙女座 M31—三角座 M33 虫洞',
    fromId: 'andromeda',
    toId: 'triangulum',
    transitSeconds: 1500,
    throatRadiusKm: 30.0,
    note: '连接本星系群两大螺旋星系',
  },
];
