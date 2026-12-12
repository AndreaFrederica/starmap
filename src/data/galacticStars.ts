import type { CelestialBody, Vec3 } from '@/types/astronomy';
import { raDecDistToIcrs } from '@/data/solarSystem';
import { bvToHexColor } from '@/physics/format';
import { estimateStellarMassSolar } from '@/data/stellarParameters';

// Inverse IAU Galactic -> ICRS Equatorial J2000 rotation matrix
const GAL_TO_EQ: readonly [Vec3, Vec3, Vec3] = [
  [-0.0548755604, 0.4941094279, -0.867666149],
  [-0.8734370902, -0.44482963, -0.1980763734],
  [-0.4838350155, 0.7469822445, 0.4559837762],
];

/**
 * Real famous distant Milky Way stars & clusters across the Spiral Arms & Galactic Bulge (3,500 – 30,000 ly)
 */
const famousStars: CelestialBody[] = [
  {
    id: 'vy-cma',
    name: 'VY Canis Majoris',
    zh: '大犬座 VY (红特超巨星)',
    category: 'bright_star',
    note: '银河系著名极端红特超巨星，半径约 1,420 倍太阳 (~3,900 ly)',
    posLy: raDecDistToIcrs(110.743, -25.7675, 3900),
    distLy: 3900,
    spect: 'M3Ia+',
    mag: 7.9,
    ci: 1.9,
    color: bvToHexColor(1.9),
    featured: true,
  },
  {
    id: 'uy-scuti',
    name: 'UY Scuti',
    zh: '盾牌座 UY (红超巨星)',
    category: 'bright_star',
    note: '盾牌-半人马旋臂著名巨型红超巨星 (~5,900 ly)',
    posLy: raDecDistToIcrs(276.904, -12.465, 5900),
    distLy: 5900,
    spect: 'M4Ia',
    mag: 8.3,
    ci: 1.95,
    color: bvToHexColor(1.95),
    featured: true,
  },
  {
    id: 'rho-cas',
    name: 'Rho Cassiopeiae',
    zh: '仙后座 ρ (黄特超巨星)',
    category: 'bright_star',
    note: '英仙旋臂极其罕见的黄特超巨星，亮度约为太阳 50 万倍 (~8,000 ly)',
    posLy: raDecDistToIcrs(358.596, 57.499, 8000),
    distLy: 8000,
    spect: 'G2Ia0',
    mag: 4.5,
    ci: 1.25,
    color: bvToHexColor(1.25),
    featured: true,
  },
  {
    id: 'westerlund-1',
    name: 'Westerlund 1 (Super Star Cluster)',
    zh: '韦斯特伦德 1 超级星团',
    category: 'bright_star',
    note: '银河系已知质量最大的年轻致密超级星团，富含沃尔夫-拉叶星与磁星 (~13,800 ly)',
    posLy: raDecDistToIcrs(251.766, -45.851, 13800),
    distLy: 13800,
    spect: 'O4V',
    mag: 5.5,
    ci: -0.2,
    color: bvToHexColor(-0.2),
    featured: true,
  },
  {
    id: 'stephenson-2-18',
    name: 'Stephenson 2-18',
    zh: '史蒂文森 2-18 (已知最大恒星)',
    category: 'bright_star',
    note: '盾牌-半人马旋臂已知体积最大的红特超巨星，半径约 2,150 倍太阳 (~18,900 ly)',
    posLy: raDecDistToIcrs(279.758, -6.048, 18900),
    distLy: 18900,
    spect: 'M6I',
    mag: 9.0,
    ci: 2.0,
    color: bvToHexColor(2.0),
    featured: true,
  },
  {
    id: 'ag-carinae',
    name: 'AG Carinae',
    zh: '船底座 AG (高光度蓝变星)',
    category: 'bright_star',
    note: '船底-人马旋臂光度超太阳 100 万倍的壮丽蓝变星 (~20,000 ly)',
    posLy: raDecDistToIcrs(164.048, -60.453, 20000),
    distLy: 20000,
    spect: 'B2I',
    mag: 6.2,
    ci: -0.15,
    color: bvToHexColor(-0.15),
    featured: true,
  },
  {
    id: 'ngc-3603',
    name: 'NGC 3603-A1 (Carina Arm)',
    zh: 'NGC 3603 巨型双星 (船底旋臂)',
    category: 'bright_star',
    note: '船底旋臂超大质量 O 型双星系统，单星质量超 110 倍太阳 (~20,000 ly)',
    posLy: raDecDistToIcrs(168.788, -61.26, 20000),
    distLy: 20000,
    spect: 'O3V',
    mag: 6.8,
    ci: -0.3,
    color: bvToHexColor(-0.3),
    featured: true,
  },
  {
    id: 'm13-hercules',
    name: 'Messier 13 (Hercules Globular Cluster)',
    zh: 'M13 武仙座大球状星团',
    category: 'bright_star',
    note: '北天最壮丽球状星团，1974 年阿雷西博信息发射目标 (~22,200 ly)',
    posLy: raDecDistToIcrs(250.423, 36.46, 22200),
    distLy: 22200,
    spect: 'G8III',
    mag: 5.8,
    ci: 0.72,
    color: bvToHexColor(0.72),
    featured: true,
  },
  {
    id: 'pistol-star',
    name: 'Pistol Star (Quintuplet Cluster)',
    zh: '手枪星 (银心特超巨星)',
    category: 'bright_star',
    note: '位于银心五合星团的极亮蓝特超巨星，1 秒辐射能量相当于太阳 1 年 (~25,000 ly)',
    posLy: raDecDistToIcrs(266.563, -28.834, 25000),
    distLy: 25000,
    spect: 'B0Ia+',
    mag: 5.0,
    ci: -0.25,
    color: bvToHexColor(-0.25),
    featured: true,
  },
  {
    id: 'vela-pulsar',
    name: 'Vela Pulsar (PSR B0833-45)',
    zh: '船帆座脉冲星 (每秒自转 11 圈)',
    category: 'bright_star',
    note: '距太阳约 936 光年的年轻中子星脉冲星，驱动壮丽的船帆座超新星遗迹',
    posLy: raDecDistToIcrs(128.836, -45.176, 936),
    distLy: 936,
    spect: 'DA',
    mag: 6.5,
    ci: -0.35,
    color: bvToHexColor(-0.35),
    featured: true,
  },
  {
    id: 'cygnus-ob2',
    name: 'Cygnus OB2-12 (Hypergiant)',
    zh: '天鹅座 OB2-12 (极亮蓝特超巨星)',
    category: 'bright_star',
    note: '银河系光度最高的蓝特超巨星之一，亮度约为太阳 190 万倍 (~5,500 ly)',
    posLy: raDecDistToIcrs(308.171, 41.241, 5500),
    distLy: 5500,
    spect: 'B3Ia+',
    mag: 6.0,
    ci: -0.2,
    color: bvToHexColor(-0.2),
    featured: true,
  },
  {
    id: 'carina-nebula',
    name: 'Carina Nebula (NGC 3372)',
    zh: '船底座大星云 (NGC 3372)',
    category: 'bright_star',
    note: '南天最庞大的恒星诞生地之一，直径超 300 光年 (~8,500 ly)',
    posLy: raDecDistToIcrs(161.265, -59.867, 8500),
    distLy: 8500,
    spect: 'O3V',
    mag: 3.0,
    ci: -0.28,
    color: '#f472b6',
    featured: true,
  },
  {
    id: '47-tucanae',
    name: '47 Tucanae (NGC 104)',
    zh: '杜鹃座 47 (南天巨型球状星团)',
    category: 'bright_star',
    note: '银河系第二亮球状星团，含数百万颗古老恒星与数十颗毫秒脉冲星 (~14,500 ly)',
    posLy: raDecDistToIcrs(6.0236, -72.0813, 14500),
    distLy: 14500,
    spect: 'G5III',
    mag: 4.1,
    ci: 0.78,
    color: bvToHexColor(0.78),
    featured: true,
  },
  {
    id: 'sgr-1806-20',
    name: 'Magnetar SGR 1806-20',
    zh: '磁星 SGR 1806-20 (银河最强磁场)',
    category: 'bright_star',
    note: '2004 年爆发银河系观测史上最强伽马射线巨耀斑的极端磁星 (~28,000 ly)',
    posLy: raDecDistToIcrs(272.164, -20.411, 28000),
    distLy: 28000,
    spect: 'DA',
    mag: 7.0,
    ci: -0.35,
    color: '#38bdf8',
    featured: true,
  },
  {
    id: 'tarantula-nebula',
    name: 'Tarantula Nebula / R136a1 (LMC)',
    zh: '蜘蛛星云 · R136a1 (大麦哲伦最大质量恒星)',
    category: 'bright_star',
    note: '位于大麦哲伦星系，核心 R136a1 为人类已知质量最大的恒星（~200 M☉，~163,000 ly）',
    posLy: raDecDistToIcrs(84.676, -69.100, 163000),
    distLy: 163000,
    spect: 'O2Ia+',
    mag: 5.5,
    ci: -0.32,
    color: '#60a5fa',
    featured: true,
  },
  {
    id: 's2-star',
    name: 'S2 / S0-2 (Galactic Center Orbit)',
    zh: 'S2 恒星 (贴近银心黑洞公转)',
    category: 'bright_star',
    note: '以 16 年周期紧贴人马座 A* 公转的真实 B 型星，近日点速度高达 2.55% 光速 (~26,670 ly)',
    posLy: raDecDistToIcrs(266.417, -29.007, 26675),
    distLy: 26675,
    spect: 'B0V',
    mag: 6.0,
    ci: -0.22,
    color: bvToHexColor(-0.22),
    featured: true,
  },
];

export const FAMOUS_GALACTIC_STARS = famousStars.map((star) => {
  if (star.massSolar !== undefined) return star;
  const massSolar = estimateStellarMassSolar(star.spect, star.ci);
  return {
    ...star,
    massSolar,
    massKg: massSolar * 1.98847e30,
    massSource: 'spectral-estimate' as const,
  };
});

/**
 * Generate 600 deterministic selectable stars distributed across ALL 4 Milky Way Spiral Arms,
 * the Galactic Bar/Bulge, and the Far-Side Outer Rim (up to ~78,000 ly from Earth!)
 * so the user can click, inspect, plot galactic orbits, and navigate to ANY region of the Milky Way.
 */
export function generateMilkyWaySectorStars(count = 600): CelestialBody[] {
  const arms = [
    { code: 'PER', zh: '英仙旋臂', angleOffset: 0.0 },
    { code: 'SCU', zh: '盾牌-半人马旋臂', angleOffset: Math.PI * 0.5 },
    { code: 'CAR', zh: '人马-船底旋臂', angleOffset: Math.PI },
    { code: 'NOR', zh: '矩尺-外旋臂', angleOffset: Math.PI * 1.5 },
  ];

  const spectralPool = [
    { spect: 'O6V', ci: -0.3, desc: '蓝巨星' },
    { spect: 'B2III', ci: -0.18, desc: '蓝白巨星' },
    { spect: 'A1V', ci: 0.05, desc: '白色主序星' },
    { spect: 'F5V', ci: 0.42, desc: '黄白主序星' },
    { spect: 'G2V', ci: 0.65, desc: '类日黄矮星' },
    { spect: 'K2III', ci: 1.15, desc: '橙巨星' },
    { spect: 'M1I', ci: 1.75, desc: '红超巨星' },
  ];

  let seed = 902107;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const out: CelestialBody[] = [];

  for (let i = 0; i < count; i++) {
    const isBulge = i < count * 0.22;
    let gx: number;
    let gy: number;
    let gz: number;
    let regionCode: string;
    let regionZh: string;

    if (isBulge) {
      const r = 1200 + Math.pow(rand(), 1.4) * 11500;
      const th = rand() * Math.PI * 2;
      gx = r * Math.cos(th) * 1.35;
      gy = r * Math.sin(th) * 0.72;
      gz = (rand() - 0.5) * 2600;
      regionCode = 'CORE';
      regionZh = '银心核球';
    } else {
      const arm = arms[i % 4]!;
      const r = 8500 + Math.pow(rand(), 0.92) * 43000;
      const spiralAng = arm.angleOffset + (r / 12000) * 1.65 + (rand() - 0.5) * 0.52;
      gx = r * Math.cos(spiralAng);
      gy = r * Math.sin(spiralAng);
      gz = (rand() - 0.5) * 1400;
      regionCode = arm.code;
      regionZh = arm.zh;
    }

    // Shift from Galactic Center to Sun-centered Galactic (+X toward Sgr A* at +26670 ly)
    const sx = gx + 26670;
    const sy = gy;
    const sz = gz;

    const eq: Vec3 = [
      GAL_TO_EQ[0][0] * sx + GAL_TO_EQ[0][1] * sy + GAL_TO_EQ[0][2] * sz,
      GAL_TO_EQ[1][0] * sx + GAL_TO_EQ[1][1] * sy + GAL_TO_EQ[1][2] * sz,
      GAL_TO_EQ[2][0] * sx + GAL_TO_EQ[2][1] * sy + GAL_TO_EQ[2][2] * sz,
    ];
    const distLy = Math.hypot(eq[0], eq[1], eq[2]);
    // Skip ones too close to Sun (already densely covered by real HYG stars)
    if (distLy < 1800) continue;

    const sp = spectralPool[Math.floor(rand() * spectralPool.length)]!;
    const num = String(i + 1).padStart(3, '0');
    const isBeacon = i % 24 === 0;

    out.push({
      id: `mw-${regionCode.toLowerCase()}-${num}`,
      name: `MW-${regionCode}-${num}`,
      zh: `${regionZh} · ${sp.desc} ${num}`,
      category: 'bright_star',
      note: `位于银河系${regionZh}的${sp.spect}型${sp.desc}，距银心约 ${Math.round(Math.hypot(gx, gy)).toLocaleString()} 光年`,
      posLy: [Number(eq[0].toFixed(2)), Number(eq[1].toFixed(2)), Number(eq[2].toFixed(2))],
      distLy: Number(distLy.toFixed(1)),
      spect: sp.spect,
      massSolar: estimateStellarMassSolar(sp.spect, sp.ci),
      massKg: estimateStellarMassSolar(sp.spect, sp.ci) * 1.98847e30,
      massSource: 'spectral-estimate',
      mag: isBeacon ? 2.8 : 4.6 + rand() * 1.8,
      ci: sp.ci,
      color: bvToHexColor(sp.ci),
      featured: isBeacon,
    });
  }

  return out;
}
