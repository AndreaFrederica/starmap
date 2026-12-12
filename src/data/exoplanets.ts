import type { BodyKind, CelestialBody, Vec3 } from '@/types/astronomy';
import { AU_IN_KM, LY_IN_KM, MU_SUN_KM3_S2, computeOrbitPositionLy } from '@/data/solarSystem';
import { SCIFI_PLANET_SEEDS } from '@/data/scifiSystems';
import { FICTION_WORLD_CALIBRATIONS } from '@/data/fictionCalibration';
import { multiStarRelativeAU } from '@/physics/multiStar';

export interface ExoplanetSeed {
  id: string;
  name: string;
  zh: string;
  aliases?: readonly string[];
  fiction?: CelestialBody['fiction'];
  /** Keyword or exact ID to resolve parent host star in allBodies */
  hostMatch: string;
  category: 'exoplanet' | 'scifi_planet';
  kind?: BodyKind;
  note: string;
  color: string;
  featured?: boolean;
  derivePeriodFromHost?: boolean;
  isBarycenter?: boolean;
  orbit: {
    fixed?: true;
    aAU: number;
    e: number;
    iDeg: number;
    omegaNodeDeg: number;
    argPeriDeg: number;
    meanAnomalyJ2000Deg: number;
    periodYears: number;
    radiusKm: number;
    muKm3S2: number;
    parkingAltKm: number;
  };
}

// NASA Exoplanet Archive PSCompPars, st_mass and st_rad for the named planets.
// https://exoplanetarchive.ipac.caltech.edu/docs/API_PSCompPars_columns.html
const OBSERVED_HOST_PARAMETERS: Readonly<Record<string, readonly [massSolar: number, radiusSolar: number]>> = {
  'hyg-70666': [0.1221, 0.141],
  'hyg-8087': [0.783, 0.83],
  'hyg-16496': [0.82, 0.759106],
  'trappist-1': [0.0898, 0.1192],
  'kepler-186': [0.544, 0.523], // Kepler-186 f, Torres et al. 2015
  'kepler-22': [0.857, 0.869],
  'k2-18': [0.359, 0.411],
  'lhs-1140': [0.1844, 0.2159],
};

/**
 * Real Confirmed Exoplanets (NASA Exoplanet Archive orbital elements)
 * + Iconic Sci-Fi Movie & Novel Planets anchored to their host star systems!
 */
const INLINE_SEEDS: ExoplanetSeed[] = [
  // ======================== REAL CONFIRMED EXOPLANETS ========================
  {
    id: 'proxima-b',
    name: 'Proxima Centauri b',
    zh: '比邻星 b (真实宜居带行星)',
    hostMatch: 'proxima centauri',
    category: 'exoplanet',
    note: '距太阳最近的系外行星 (4.24 ly)，位于比邻星宜居带，公转周期仅 11.19 天（真实发现）',
    color: '#d97757',
    featured: true,
    orbit: {
      aAU: 0.04856,
      e: 0.02,
      iDeg: 1.5,
      omegaNodeDeg: 40,
      argPeriDeg: 110,
      meanAnomalyJ2000Deg: 25,
      periodYears: 11.186 / 365.25,
      radiusKm: 6820,
      muKm3S2: 430000,
      parkingAltKm: 250,
    },
  },
  {
    id: 'proxima-d',
    name: 'Proxima Centauri d',
    zh: '比邻星 d (真实亚地球行星)',
    hostMatch: 'proxima centauri',
    category: 'exoplanet',
    note: '比邻星内侧质量约 0.26 倍地球的岩石行星，周期 5.12 天（2022 真实确认）',
    color: '#a8a29e',
    orbit: {
      aAU: 0.02885,
      e: 0.04,
      iDeg: 2.0,
      omegaNodeDeg: 20,
      argPeriDeg: 65,
      meanAnomalyJ2000Deg: 180,
      periodYears: 5.122 / 365.25,
      radiusKm: 5160,
      muKm3S2: 105000,
      parkingAltKm: 200,
    },
  },

  // TRAPPIST-1 Real 7-Planet Resonant System (40.66 ly)
  {
    id: 'trappist-1b',
    name: 'TRAPPIST-1b',
    zh: 'TRAPPIST-1b',
    hostMatch: 'trappist-1',
    category: 'exoplanet',
    note: 'TRAPPIST-1 最内侧岩石行星，JWST 实测无厚重 CO2 大气，周期 1.51 天',
    color: '#b45309',
    orbit: {
      aAU: 0.01154,
      e: 0.006,
      iDeg: 0.35,
      omegaNodeDeg: 10,
      argPeriDeg: 40,
      meanAnomalyJ2000Deg: 15,
      periodYears: 1.51087 / 365.25,
      radiusKm: 7110,
      muKm3S2: 547000,
      parkingAltKm: 200,
    },
  },
  {
    id: 'trappist-1c',
    name: 'TRAPPIST-1c',
    zh: 'TRAPPIST-1c',
    hostMatch: 'trappist-1',
    category: 'exoplanet',
    note: 'TRAPPIST-1 第二颗岩石行星，周期 2.42 天',
    color: '#d97706',
    orbit: {
      aAU: 0.0158,
      e: 0.0065,
      iDeg: 0.22,
      omegaNodeDeg: 25,
      argPeriDeg: 90,
      meanAnomalyJ2000Deg: 95,
      periodYears: 2.42193 / 365.25,
      radiusKm: 6990,
      muKm3S2: 521000,
      parkingAltKm: 200,
    },
  },
  {
    id: 'trappist-1d',
    name: 'TRAPPIST-1d',
    zh: 'TRAPPIST-1d',
    hostMatch: 'trappist-1',
    category: 'exoplanet',
    note: '位于宜居带内缘的低质量岩石行星，周期 4.05 天',
    color: '#f59e0b',
    orbit: {
      aAU: 0.02227,
      e: 0.0083,
      iDeg: 0.11,
      omegaNodeDeg: 45,
      argPeriDeg: 130,
      meanAnomalyJ2000Deg: 170,
      periodYears: 4.04921 / 365.25,
      radiusKm: 5020,
      muKm3S2: 154000,
      parkingAltKm: 200,
    },
  },
  {
    id: 'trappist-1e',
    name: 'TRAPPIST-1e',
    zh: 'TRAPPIST-1e (真实宜居带明星)',
    hostMatch: 'trappist-1',
    category: 'exoplanet',
    note: '最具地球相似度的系外行星之一！位于 TRAPPIST-1 宜居带中央，周期 6.10 天',
    color: '#38bdf8',
    featured: true,
    orbit: {
      aAU: 0.02925,
      e: 0.0051,
      iDeg: 0.08,
      omegaNodeDeg: 60,
      argPeriDeg: 185,
      meanAnomalyJ2000Deg: 245,
      periodYears: 6.10101 / 365.25,
      radiusKm: 5860,
      muKm3S2: 275000,
      parkingAltKm: 200,
    },
  },
  {
    id: 'trappist-1f',
    name: 'TRAPPIST-1f',
    zh: 'TRAPPIST-1f',
    hostMatch: 'trappist-1',
    category: 'exoplanet',
    note: '宜居带富含冰水成分的行星，周期 9.21 天',
    color: '#60a5fa',
    orbit: {
      aAU: 0.03849,
      e: 0.01,
      iDeg: 0.25,
      omegaNodeDeg: 80,
      argPeriDeg: 220,
      meanAnomalyJ2000Deg: 310,
      periodYears: 9.20754 / 365.25,
      radiusKm: 6660,
      muKm3S2: 414000,
      parkingAltKm: 200,
    },
  },
  {
    id: 'trappist-1g',
    name: 'TRAPPIST-1g',
    zh: 'TRAPPIST-1g',
    hostMatch: 'trappist-1',
    category: 'exoplanet',
    note: 'TRAPPIST-1 系统中体积最大的宜居带超级地球，周期 12.35 天',
    color: '#818cf8',
    orbit: {
      aAU: 0.04683,
      e: 0.002,
      iDeg: 0.28,
      omegaNodeDeg: 100,
      argPeriDeg: 260,
      meanAnomalyJ2000Deg: 45,
      periodYears: 12.35244 / 365.25,
      radiusKm: 7190,
      muKm3S2: 526000,
      parkingAltKm: 220,
    },
  },
  {
    id: 'trappist-1h',
    name: 'TRAPPIST-1h',
    zh: 'TRAPPIST-1h',
    hostMatch: 'trappist-1',
    category: 'exoplanet',
    note: 'TRAPPIST-1 最外侧冰冻岩石行星，周期 18.77 天',
    color: '#cbd5e1',
    orbit: {
      aAU: 0.06189,
      e: 0.0056,
      iDeg: 0.2,
      omegaNodeDeg: 120,
      argPeriDeg: 300,
      meanAnomalyJ2000Deg: 140,
      periodYears: 18.76795 / 365.25,
      radiusKm: 4810,
      muKm3S2: 130000,
      parkingAltKm: 180,
    },
  },

  // Tau Ceti Real Candidate Exoplanets
  {
    id: 'tau-ceti-e',
    name: 'Tau Ceti e',
    zh: '天仓五 e (真实超级地球)',
    hostMatch: 'tau ceti',
    category: 'exoplanet',
    note: '天仓五宜居带内缘候选超级地球 (~3.9 M⊕)，半长轴 0.538 AU，周期 162.9 天',
    color: '#fb923c',
    featured: true,
    orbit: {
      aAU: 0.538,
      e: 0.18,
      iDeg: 3.0,
      omegaNodeDeg: 55,
      argPeriDeg: 120,
      meanAnomalyJ2000Deg: 60,
      periodYears: 162.87 / 365.25,
      radiusKm: 9800,
      muKm3S2: 1_560_000,
      parkingAltKm: 300,
    },
  },
  {
    id: 'tau-ceti-f',
    name: 'Tau Ceti f',
    zh: '天仓五 f (真实超级地球)',
    hostMatch: 'tau ceti',
    category: 'exoplanet',
    note: '天仓五宜居带外缘候选超级地球 (~3.9 M⊕)，半长轴 1.334 AU，周期 636 天',
    color: '#93c5fd',
    orbit: {
      aAU: 1.334,
      e: 0.16,
      iDeg: 2.2,
      omegaNodeDeg: 85,
      argPeriDeg: 210,
      meanAnomalyJ2000Deg: 210,
      periodYears: 636.13 / 365.25,
      radiusKm: 10200,
      muKm3S2: 1_560_000,
      parkingAltKm: 300,
    },
  },

  // Kepler-186f, Epsilon Eridani b, Ross 128 b
  {
    id: 'kepler-186f',
    name: 'Kepler-186f',
    zh: '开普勒-186f (真实地球尺寸宜居行星)',
    hostMatch: 'kepler-186',
    category: 'exoplanet',
    note: '人类发现的首颗位于宜居带内的地球尺寸系外行星 (1.17 R⊕)，半长轴 0.432 AU，周期 129.9 天',
    color: '#34d399',
    featured: true,
    orbit: {
      aAU: 0.432,
      e: 0.04,
      iDeg: 1.1,
      omegaNodeDeg: 30,
      argPeriDeg: 75,
      meanAnomalyJ2000Deg: 120,
      periodYears: 129.944 / 365.25,
      radiusKm: 7450,
      muKm3S2: 560000,
      parkingAltKm: 250,
    },
  },
  {
    id: 'eps-eri-b',
    name: 'AEgir (Epsilon Eridani b)',
    zh: '天苑四 b / AEgir (真实气态巨行星)',
    hostMatch: 'epsilon eridani',
    category: 'exoplanet',
    note: '距太阳仅 10.5 光年的木星级气态巨行星，半长轴 3.53 AU，周期 7.37 年',
    color: '#e2b879',
    orbit: {
      aAU: 3.53,
      e: 0.07,
      iDeg: 3.5,
      omegaNodeDeg: 140,
      argPeriDeg: 190,
      meanAnomalyJ2000Deg: 35,
      periodYears: 7.37,
      radiusKm: 68000,
      muKm3S2: 96_000_000,
      parkingAltKm: 15000,
    },
  },
  {
    id: 'ross-128b',
    name: 'Ross 128 b',
    zh: '罗斯 128 b (真实温带类地行星)',
    hostMatch: 'ross 128',
    category: 'exoplanet',
    note: '围绕安静红矮星运行的温带类地系外行星 (11.0 ly)，周期 9.87 天',
    color: '#6ee7b7',
    orbit: {
      aAU: 0.0496,
      e: 0.116,
      iDeg: 1.8,
      omegaNodeDeg: 70,
      argPeriDeg: 155,
      meanAnomalyJ2000Deg: 80,
      periodYears: 9.8658 / 365.25,
      radiusKm: 7100,
      muKm3S2: 540000,
      parkingAltKm: 220,
    },
  },

{
    id: 'k2-18b',
    name: 'K2-18 b (Hycean World)',
    zh: 'K2-18 b (JWST 氢海行星)',
    hostMatch: 'k2-18',
    category: 'exoplanet',
    note: 'JWST 检出甲烷与二氧化碳的宜居带氢海候选行星 (8.6 M⊕)，半长轴 0.1429 AU，周期 32.94 天',
    color: '#0ea5e9',
    featured: true,
    orbit: {
      aAU: 0.1429,
      e: 0.09,
      iDeg: 0.8,
      omegaNodeDeg: 40,
      argPeriDeg: 110,
      meanAnomalyJ2000Deg: 75,
      periodYears: 32.94 / 365.25,
      radiusKm: 16600,
      muKm3S2: 3_430_000,
      parkingAltKm: 450,
    },
  },
{
    id: 'lhs-1140b',
    name: 'LHS 1140 b',
    zh: 'LHS 1140 b (真实冰海超级地球)',
    hostMatch: 'lhs-1140',
    category: 'exoplanet',
    note: '距太阳 49 光年，JWST 观测指向富含液态水海洋的宜居带超级地球，周期 24.74 天',
    color: '#38bdf8',
    featured: true,
    orbit: {
      aAU: 0.0946,
      e: 0.05,
      iDeg: 0.6,
      omegaNodeDeg: 95,
      argPeriDeg: 20,
      meanAnomalyJ2000Deg: 140,
      periodYears: 24.737 / 365.25,
      radiusKm: 11020,
      muKm3S2: 2_230_000,
      parkingAltKm: 350,
    },
  },
{
    id: 'kepler-22b',
    name: 'Kepler-22b',
    zh: '开普勒-22b (经典超级地球)',
    hostMatch: 'kepler-22',
    category: 'exoplanet',
    note: '开普勒望远镜发现的首颗绕类日恒星宜居带运行的海洋候选超级地球，周期 289.9 天',
    color: '#06b6d4',
    orbit: {
      aAU: 0.849,
      e: 0.04,
      iDeg: 1.5,
      omegaNodeDeg: 150,
      argPeriDeg: 80,
      meanAnomalyJ2000Deg: 200,
      periodYears: 289.86 / 365.25,
      radiusKm: 15290,
      muKm3S2: 3_600_000,
      parkingAltKm: 400,
    },
  },
];


// Fiction bodies come from src/data/fiction/*.json (via SCIFI_PLANET_SEEDS);
// this array keeps the real exoplanets only.
export const EXOPLANET_SEEDS: ExoplanetSeed[] = [...INLINE_SEEDS, ...SCIFI_PLANET_SEEDS];

/**
 * Resolve exoplanets & sci-fi planets against the loaded star catalog (HYG + Deep Space)
 * and compute their real 3D ICRS J2000 positions at `epochDate`.
 */
export function buildExoplanetBodies(
  hostPool: CelestialBody[],
  epochDate: Date = new Date(),
): CelestialBody[] {
  const result: CelestialBody[] = [];
  // Dynamic pool so second-level moons (like Unity & Marble orbiting Olympus) can resolve their parent planet!
  const dynamicPool = [...hostPool];
  const exactHosts = new Map(dynamicPool.map((body) => [body.id.toLowerCase(), body]));
  for (const [id, [massSolar, radiusSolar]] of Object.entries(OBSERVED_HOST_PARAMETERS)) {
    const host = exactHosts.get(id);
    if (!host) continue;
    host.massSolar = massSolar;
    host.massKg = massSolar * 1.98847e30;
    host.radiusKm = radiusSolar * 696_340;
    host.massSource = 'catalog';
  }
  const resolveHost = (hostMatch: string) => {
    const low = hostMatch.toLowerCase();
    return exactHosts.get(low) ||
      dynamicPool.find((body) => body.name.toLowerCase().includes(low)) ||
      dynamicPool.find((body) => body.zh.toLowerCase().includes(low));
  };
  const measuredMasses = new Map<string, number[]>();
  for (const seed of EXOPLANET_SEEDS) {
    if (seed.category !== 'exoplanet' || seed.orbit.periodYears <= 0) continue;
    const host = resolveHost(seed.hostMatch);
    if (!host || host.massSource === 'catalog' || host.massSource === 'game-catalog') continue;
    const massSolar = seed.orbit.aAU ** 3 / seed.orbit.periodYears ** 2;
    if (!Number.isFinite(massSolar) || massSolar < 0.01 || massSolar > 100) continue;
    const samples = measuredMasses.get(host.id) ?? [];
    samples.push(massSolar);
    measuredMasses.set(host.id, samples);
  }
  for (const [hostId, samples] of measuredMasses) {
    samples.sort((a, b) => a - b);
    const middle = Math.floor(samples.length / 2);
    const massSolar = samples.length % 2 ? samples[middle]! : (samples[middle - 1]! + samples[middle]!) / 2;
    const host = exactHosts.get(hostId.toLowerCase());
    if (!host) continue;
    host.massSolar = massSolar;
    host.massKg = massSolar * 1.98847e30;
    host.massSource = 'orbital-derived';
  }

  for (const seed of EXOPLANET_SEEDS) {
    const host = resolveHost(seed.hostMatch);
    if (!host) continue;

    const orbit = { ...seed.orbit, parentId: host.id };
    const calibration = FICTION_WORLD_CALIBRATIONS[seed.id];
    const fiction = seed.fiction ??
      (host.fiction && seed.category === 'scifi_planet' ? { ...host.fiction, kind: 'world' as const } : undefined);
    const radiusKm = calibration?.radiusKm;
    if (radiusKm !== undefined) {
      // Preserve the seed's parking altitude as a fraction of the surface radius.
      orbit.parkingAltKm *= radiusKm / orbit.radiusKm;
      orbit.muKm3S2 *= (radiusKm / orbit.radiusKm) ** 3;
      orbit.radiusKm = radiusKm;
    }
    const densityKgM3 = calibration?.assumedDensityKgM3;
    if (densityKgM3 !== undefined) {
      orbit.muKm3S2 = (4 * Math.PI / 3) * 6.6743e-11 * densityKgM3 * orbit.radiusKm ** 3;
    }
    if (calibration?.surfaceGravityG !== undefined) {
      orbit.muKm3S2 = calibration.surfaceGravityG * 0.00980665 * orbit.radiusKm ** 2;
    }
    if (calibration?.massEarth !== undefined) orbit.muKm3S2 = calibration.massEarth * 398_600.435;
    if (calibration?.orbitPlane) {
      Object.assign(orbit, calibration.orbitPlane);
    }
    if (calibration?.eccentricity !== undefined) orbit.e = calibration.eccentricity;
    if (calibration?.axisAU !== undefined) orbit.aAU = calibration.axisAU;
    if (calibration?.fixed) orbit.fixed = true;
    if (!orbit.fixed && (calibration?.periodDays !== undefined || calibration?.axisAU !== undefined ||
        seed.derivePeriodFromHost)) {
      const gm = host.muKm3S2 ?? host.orbit?.muKm3S2 ??
        (host.massSolar === undefined ? undefined : host.massSolar * MU_SUN_KM3_S2);
      if (calibration?.periodDays !== undefined) {
        const periodSec = calibration.periodDays * 86400;
        orbit.periodYears = periodSec / 31_557_600;
        if (gm && gm > 0) orbit.aAU = Math.cbrt(gm * (periodSec / (2 * Math.PI)) ** 2) / AU_IN_KM;
      } else if (gm && gm > 0) {
        orbit.periodYears = 2 * Math.PI * Math.sqrt((orbit.aAU * AU_IN_KM) ** 3 / gm) / 31_557_600;
      }
    }
    if (calibration?.coOrbital) {
      const { referenceId, angleDeg } = calibration.coOrbital;
      const reference = exactHosts.get(referenceId)?.orbit;
      if (!reference || reference.fixed || reference.parentId !== host.id) {
        throw new Error(`Invalid co-orbital reference for ${seed.id}: ${referenceId}`);
      }
      // Rotate the guiding body's ellipse in its own plane so the angular offset
      // is preserved throughout the orbit, including when eccentricity is nonzero.
      const { aAU, e, iDeg, omegaNodeDeg, meanAnomalyJ2000Deg, periodYears } = reference;
      Object.assign(orbit, {
        aAU, e, iDeg, omegaNodeDeg, meanAnomalyJ2000Deg, periodYears,
        argPeriDeg: (reference.argPeriDeg + angleDeg + 360) % 360,
      });
    }
    const { posLy: relLy, velKmS } = computeOrbitPositionLy(orbit, epochDate);
    const absPos: Vec3 = [
      host.posLy[0] + relLy[0],
      host.posLy[1] + relLy[1],
      host.posLy[2] + relLy[2],
    ];
    const body: CelestialBody = {
      id: seed.id,
      name: seed.name,
      zh: seed.zh,
      aliases: seed.aliases,
      fiction,
      fictionParameters: calibration?.sources ?? (seed.id.startsWith('ksp-') ? [{
        parameter: '半径、质量与轨道参数', level: 'game',
        source: 'https://wiki.kerbalspaceprogram.com/wiki/' + seed.id.charAt(4).toUpperCase() + seed.id.slice(5),
        detail: 'KSP 1 原版游戏天体数据，按游戏尺度。',
      }] : fiction ? [{
        parameter: '物理与轨道参数', level: 'estimate', source: fiction.source,
        detail: '按作品中的位置和用途设置星图参考尺度与轨迹。',
      }] : undefined),
      category: seed.category,
      ...(seed.kind && { kind: seed.kind }),
      ...(seed.isBarycenter && { isBarycenter: true }),
      note: seed.note,
      posLy: absPos,
      velKmS,
      distLy: Math.hypot(absPos[0], absPos[1], absPos[2]),
      color: seed.color,
      featured: seed.featured,
      massKg: orbit.muKm3S2 / 6.6743e-20,
      massSource: seed.category !== 'scifi_planet'
        ? 'catalog'
        : seed.id.startsWith('ksp-') ? 'game-catalog' : 'fictional-parameter',
      orbit,
    };
    result.push(body);
    dynamicPool.push(body);
    exactHosts.set(body.id.toLowerCase(), body);
  }

  return result;
}

/**
 * Update exoplanets & sci-fi planets (and their moons!) in-place as simulation clock ticks!
 */
export function updateExoplanetBodiesAtMs(
  exoBodies: CelestialBody[],
  hostLookup: ReadonlyMap<string, CelestialBody>,
  timeMs: number,
): void {
  const date = new Date(timeMs);
  const exoMap = new Map<string, CelestialBody>();
  for (const b of exoBodies) exoMap.set(b.id, b);

  for (const b of exoBodies) {
    if (!b.orbit) continue;
    const host = hostLookup.get(b.orbit.parentId) ?? exoMap.get(b.orbit.parentId);
    if (!host) continue;
    const { posLy: relLy, velKmS } = computeOrbitPositionLy(b.orbit, date);
    b.posLy = [host.posLy[0] + relLy[0], host.posLy[1] + relLy[1], host.posLy[2] + relLy[2]];
    if (b.kind !== 'moon') {
      const nbody = multiStarRelativeAU(b.id, timeMs);
      if (nbody) {
        const k = AU_IN_KM / LY_IN_KM;
        b.posLy = [host.posLy[0] + nbody[0] * k, host.posLy[1] + nbody[1] * k, host.posLy[2] + nbody[2] * k];
      }
    }
    b.velKmS = velKmS;
    b.distLy = Math.hypot(b.posLy[0], b.posLy[1], b.posLy[2]);
  }
}


