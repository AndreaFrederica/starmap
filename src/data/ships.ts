import type { ShipSpec } from '@/types/astronomy';

export const G0_KM_S2 = 0.00980665;
export const C_KM_S = 299_792.458;

export type DepotRefuelMode = 'none' | 'leo_depot' | 'heeo_depot';

/**
 * Compute ship's available Delta-V (km/s).
 * Uses classical Tsiolkovsky rocket equation: Δv = ve * ln(m0 / mf).
 * Supports SpaceX Orbital Propellant Depot refueling tiers & variable payload mass.
 */
export function computeShipDeltaVKmS(
  ship: ShipSpec,
  depotMode: DepotRefuelMode = 'leo_depot',
  payloadTons?: number,
): number {
  let dry = Math.max(0.001, ship.dryMassTons);
  let prop = ship.propellantMassTons;
  let bonusDv = 0;

  if (ship.orbitalDepot) {
    const pay = payloadTons ?? ship.orbitalDepot.defaultPayloadTons;
    dry += Math.max(0, pay);
    if (depotMode === 'none') {
      prop = ship.orbitalDepot.unrefueledPropTons;
    } else if (depotMode === 'heeo_depot') {
      bonusDv = ship.orbitalDepot.heeoBonusDvKmS;
    }
  }

  const m0 = dry + prop;
  const massRatio = m0 / dry;
  return ship.exhaustVelKmS * Math.log(massRatio) + bonusDv;
}

export const SHIP_ROSTER: ShipSpec[] = [
  // ======================== REALISTIC ========================
  {
    id: 'apollo-csm',
    name: 'Apollo CSM + S-IVB',
    zh: '阿波罗飞船 (CSM + 土星五号 S-IVB)',
    franchise: 'NASA 现实航天 (1969)',
    era: 'realistic',
    tagline: '经典地月化学推进 · 霍曼转移标杆',
    description:
      '搭载土星五号第三级 S-IVB (J-2 液氢液氧) 与服务舱 SPS 发动机，从近地轨道出发可提供约 6.0 km/s 总 Δv，足以完成地月转移 (TLI)、环月捕获 (LOI) 与月地返回 (TEI)。',
    dryMassTons: 29.8,
    propellantMassTons: 125.4,
    exhaustVelKmS: 3.65, // blended S-IVB (4.13 km/s) + SPS (3.08 km/s)
    ispSec: 372,
    cruiseAccelG: 0.85,
    maxAccelG: 3.8,
    maxSublightBeta: 0.00005, // ~15 km/s chemical TLI cap
    supportedModes: ['hohmann', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#94a3b8',
    badge: '现实',
  },
  {
    id: 'starship-v3',
    name: 'SpaceX Starship V3 (Block 3 · Raptor 3)',
    zh: 'SpaceX 星舰 V3 (猛禽 3 · 油库补给)',
    franchise: 'SpaceX 现实航天 (2026 Block 3)',
    era: 'realistic',
    tagline: '6 台猛禽 3 引擎 · 1,600 t 推进剂 · 支持油库星舰在轨加注',
    description:
      'Block 3 加长型二级（52.1m，3 台海平面 + 3 台真空猛禽 3，真空比冲 380s），箭体干重 ~95 t、满载推进剂 1,600 t。经 LEO 油库星舰满油补给后，携带 100 t 载荷可用 Δv ≈ 8.27 km/s；若在 HEEO 高椭圆轨道二次补给，等效 Δv 超 11 km/s，可直飞火星与外太阳系！',
    dryMassTons: 95,
    propellantMassTons: 1600,
    exhaustVelKmS: 3.727, // 380s Raptor 3 Vacuum
    ispSec: 380,
    cruiseAccelG: 0.9,
    maxAccelG: 3.0,
    maxSublightBeta: 0.00008, // ~24 km/s methalox cap
    supportedModes: ['hohmann', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    orbitalDepot: {
      defaultPayloadTons: 100,
      maxPayloadTons: 150,
      unrefueledPropTons: 140,
      heeoBonusDvKmS: 2.85,
      tankerFlightsLeo: 10,
    },
    accentColor: '#e2e8f0',
    badge: '现实 V3',
  },
  {
    id: 'starship-v4',
    name: 'SpaceX Starship V4 (Block 4 · 9× Raptor 3)',
    zh: 'SpaceX 星舰 V4 (9 引擎重型 · 油库补给)',
    franchise: 'SpaceX 下一代架构 (Block 4)',
    era: 'realistic',
    tagline: '70m 巨型二级 · 9 台猛禽 3 · 2,560 t 推进剂 · 200t+ 载荷',
    description:
      '超长 70 米二级构型，装配 3 台海平面 + 6 台真空猛禽 3 引擎（全箭 42 台猛禽 3），推进剂容量较 V3 暴增 60% 至 2,560 t！配合油库星舰 LEO/HEEO 在轨加注，即使满载 200 t 载荷依然拥有 8.2–11.2 km/s Δv；轻载深空版 Δv 突破 14 km/s，支持木星/土星霍曼直达。',
    dryMassTons: 115,
    propellantMassTons: 2560,
    exhaustVelKmS: 3.756, // ~383s upgraded RVac 3
    ispSec: 383,
    cruiseAccelG: 1.1,
    maxAccelG: 3.5,
    maxSublightBeta: 0.00012, // ~36 km/s heavy methalox + HEEO cap
    supportedModes: ['hohmann', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    orbitalDepot: {
      defaultPayloadTons: 200,
      maxPayloadTons: 250,
      unrefueledPropTons: 220,
      heeoBonusDvKmS: 2.95,
      tankerFlightsLeo: 14,
    },
    accentColor: '#38bdf8',
    badge: '现实 V4',
  },
  {
    id: 'voyager-1',
    name: 'Voyager 1 + Titan IIIE Centaur',
    zh: '旅行者 1 号 (引力弹弓巡航)',
    franchise: 'NASA 现实深空探测 (1977)',
    era: 'realistic',
    tagline: '首个进入星际空间的人造探测器',
    description:
      '借助木星/土星引力弹弓获得 ~17 km/s 太阳系逃逸巡航速度，以极低推力姿控在星际介质中持续滑行。',
    dryMassTons: 0.722,
    propellantMassTons: 14.5, // effective equivalent boost stage
    exhaustVelKmS: 4.35,
    ispSec: 444,
    cruiseAccelG: 0.005,
    maxAccelG: 1.5,
    maxSublightBeta: 0.00006, // ~18 km/s heliocentric escape
    supportedModes: ['hohmann', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#fbbf24',
    badge: '现实',
  },
  {
    id: 'parker-solar',
    name: 'Parker Solar Probe',
    zh: '帕克太阳探测器 (人类最快速度纪录)',
    franchise: 'NASA 现实深空探测 (2018)',
    era: 'realistic',
    tagline: '7 次金星引力制动 · 近日点 192 km/s',
    description:
      '由德尔塔 IV 重型火箭发射，经 7 次金星引力弹弓不断降低近日点深入日冕，创下 192 km/s (0.064% c) 人类航天器最高速度纪录。',
    dryMassTons: 0.685,
    propellantMassTons: 12.5,
    exhaustVelKmS: 4.5,
    ispSec: 459,
    cruiseAccelG: 0.02,
    maxAccelG: 2.0,
    maxSublightBeta: 0.00064, // 192 km/s perihelion record!
    supportedModes: ['hohmann', 'nbody_maneuver'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#fb923c',
    badge: '现实',
  },
  {
    id: 'cassini-huygens',
    name: 'Cassini–Huygens',
    zh: '卡西尼-惠更斯号 (引力弹弓大师)',
    franchise: 'NASA / ESA 现实探测 (1997)',
    era: 'realistic',
    tagline: '金-金-地-木四重引力弹弓直达土星与土卫六',
    description:
      '重达 5.7 吨的土星旗舰探测器，通过 VVEJGA 四次行星引力弹弓节省海量推进剂，环绕土星 13 年并将惠更斯号成功着陆土卫六。',
    dryMassTons: 2.52,
    propellantMassTons: 3.13,
    exhaustVelKmS: 3.06,
    ispSec: 312,
    cruiseAccelG: 0.01,
    maxAccelG: 0.5,
    maxSublightBeta: 0.00007, // ~21 km/s
    supportedModes: ['hohmann', 'nbody_maneuver'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#eab308',
    badge: '现实',
  },
  {
    id: 'starshot-sail',
    name: 'Breakthrough Starshot Nanocraft',
    zh: '突破摄星激光光帆 (20% 光速概念)',
    franchise: '现实前沿星际计划 (Breakthrough Initiatives)',
    era: 'realistic',
    tagline: '百吉瓦激光阵列推进 · 20 年直抵比邻星',
    description:
      '克级芯片探测器配合超轻激光反射帆，在地基百吉瓦相控阵激光照射下几分钟内加速至 20% 光速（等效 Δv ≈ 60,000 km/s），无需携带推进剂即可 21 年飞抵比邻星。',
    dryMassTons: 0.001,
    propellantMassTons: 0.00022,
    exhaustVelKmS: C_KM_S,
    ispSec: 30_570_000,
    cruiseAccelG: 10.0,
    maxAccelG: 10.0,
    maxSublightBeta: 0.2, // 20% c laser sail cap!
    supportedModes: ['constant_accel'],
    defaultMode: 'constant_accel',
    wormholeCapable: false,
    accentColor: '#38bdf8',
    badge: '前沿概念',
  },
  {
    id: 'discovery-one',
    name: 'Discovery One (2001: A Space Odyssey)',
    zh: '发现号一号 (《2001 太空漫游》)',
    franchise: '《2001 太空漫游》',
    era: 'hard_scifi',
    tagline: '核聚变等离子推进 · 离心重力舱 · 木星/土星任务',
    description:
      '由 HAL 9000 领航的深空核聚变母舰，配备气芯核/聚变等离子引擎（比冲 ~5,000s，可用 Δv ≈ 65 km/s），专为木星与土星远征打造。',
    dryMassTons: 2200,
    propellantMassTons: 6000,
    exhaustVelKmS: 49.0,
    ispSec: 5000,
    cruiseAccelG: 0.05,
    maxAccelG: 0.25,
    maxSublightBeta: 0.0003, // ~90 km/s fusion plasma cap
    supportedModes: ['hohmann', 'constant_accel', 'nbody_maneuver'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#e2e8f0',
    badge: '硬科幻',
  },
  {
    id: 'normandy-sr2',
    name: 'SSV Normandy SR-2',
    zh: '诺曼底号 SR-2 (《质量效应》)',
    franchise: '《质量效应》Mass Effect',
    era: 'space_opera',
    tagline: '零号元素质量效应核心 · 质量中继器虫洞跃迁',
    description:
      '坦塔罗斯质量效应核心赋予其每日 15 光年的超光速巡航能力，并可通过银河质量中继器（虫洞网络）瞬间横跨数万光年。',
    dryMassTons: 850,
    propellantMassTons: 220,
    exhaustVelKmS: 45_000,
    ispSec: 4_588_000,
    cruiseAccelG: 3.5,
    maxAccelG: 20.0,
    maxSublightBeta: 0.35, // 35% c sublight mass-effect thrusters
    supportedModes: ['warp', 'wormhole', 'constant_accel'],
    defaultMode: 'wormhole',
    cruiseWarp: 7.5,
    maxWarp: 9.2,
    wormholeCapable: true,
    accentColor: '#3b82f6',
    badge: '质量效应',
  },
  {
    id: 'project-orion',
    name: 'Project Orion (Nuclear Pulse)',
    zh: '猎户座核脉冲飞船 (Project Orion)',
    franchise: '现实理论工程 (Freeman Dyson)',
    era: 'realistic',
    tagline: '核脉冲推进 · 太阳系高速航行与百年星际方舟',
    description:
      '通过尾推板连续引爆核脉冲推进，比冲高达 6,000–10,000s，在 1g 级高推重比下仍可提供 >120 km/s 的惊人 Δv，数周即可抵达木星与土星。',
    dryMassTons: 1000,
    propellantMassTons: 3000,
    exhaustVelKmS: 98.0, // ~10,000s Isp
    ispSec: 10000,
    cruiseAccelG: 0.8,
    maxAccelG: 2.0,
    maxSublightBeta: 0.033, // ~3.3% c nuclear pulse theoretical cap
    supportedModes: ['hohmann', 'constant_accel'],
    defaultMode: 'constant_accel',
    wormholeCapable: false,
    accentColor: '#f97316',
    badge: '硬核概念',
  },

  // ======================== HARD SCI-FI ========================
  {
    id: 'hail-mary',
    name: 'Hail Mary (Astrophage Spin Drive)',
    zh: '圣母玛利亚号 (《挽救计划》电影/小说版)',
    franchise: '《挽救计划》Project Hail Mary',
    era: 'hard_scifi',
    tagline: '噬星体光子推进 · 1.5g 恒加速度相对论航行',
    description:
      '搭载 2,000 吨噬星体 (Astrophage) 质能转化红外光子引擎（喷气速度 ≈ c），干重约 100 吨（质量比 21:1），相对论有效 Δv ≈ 3.04c (912,000 km/s)！以 1.5g 恒定加速度半程翻转减速，船上仅需 ~4 年即可横跨 11.9 光年抵达天仓五 (Tau Ceti)！',
    dryMassTons: 100,
    propellantMassTons: 2000,
    exhaustVelKmS: C_KM_S, // 299,792.458 km/s photon exhaust!
    ispSec: 30_570_000,
    cruiseAccelG: 1.5,
    maxAccelG: 1.5,
    maxSublightBeta: 0.995, // Relativistic Astrophage photon drive!
    supportedModes: ['constant_accel', 'hohmann'],
    defaultMode: 'constant_accel',
    wormholeCapable: false,
    accentColor: '#38bdf8',
    badge: '硬科幻',
  },
  {
    id: 'rocinante',
    name: 'Rocinante (Corvette-class)',
    zh: '罗西南特号 (《苍穹浩瀚》爱泼斯坦引擎)',
    franchise: '《苍穹浩瀚》The Expanse',
    era: 'hard_scifi',
    tagline: '爱泼斯坦聚变火炬 · 0.3g–1g 恒加速度太阳系快船',
    description:
      '火星海军轻型护卫舰，搭载高效率爱泼斯坦聚变引擎（比冲 ~10⁶ 秒，喷气速度 ~9,800 km/s），总 Δv 约 10,700 km/s。习惯以 0.3g 巡航、半程翻转减速，数天即可往返地球、火星、谷神星与木星。',
    dryMassTons: 250,
    propellantMassTons: 500,
    exhaustVelKmS: 9800,
    ispSec: 1_000_000,
    cruiseAccelG: 0.3,
    maxAccelG: 8.0,
    maxSublightBeta: 0.05, // ~5% c Epstein torch practical cap
    supportedModes: ['constant_accel', 'hohmann', 'wormhole'],
    defaultMode: 'constant_accel',
    wormholeCapable: true,
    accentColor: '#ef4444',
    badge: '硬科幻',
  },
  {
    id: 'endurance',
    name: 'Endurance (Interstellar)',
    zh: '永恒号 (《星际穿越》)',
    franchise: '《星际穿越》Interstellar',
    era: 'hard_scifi',
    tagline: '环形离心重力母舰 · 土星虫洞穿越',
    description:
      'NASA 环形模块化深空探索船，搭载高效等离子体推进器（Δv 约 140 km/s），依靠土星轨道旁的爱因斯坦-罗森桥虫洞实现跨星系探索。',
    dryMassTons: 400,
    propellantMassTons: 600,
    exhaustVelKmS: 150,
    ispSec: 15300,
    cruiseAccelG: 0.05,
    maxAccelG: 0.4,
    maxSublightBeta: 0.0005, // ~150 km/s plasma thruster cap
    supportedModes: ['hohmann', 'constant_accel', 'wormhole'],
    defaultMode: 'wormhole',
    wormholeCapable: true,
    accentColor: '#eab308',
    badge: '硬科幻',
  },
  {
    id: 'natural-selection',
    name: 'Natural Selection (Stellar-Class)',
    zh: '自然选择号 (《三体》恒星级战舰)',
    franchise: '《三体》The Three-Body Problem',
    era: 'hard_scifi',
    tagline: '无工质核聚变推进 · 最高 15% 光速巡航',
    description:
      '亚洲舰队恒星级聚变战舰，深海加速状态下可承受高达 10g 过载，巡航速度可达光速 15%，有效 Δv 约 90,000 km/s，支持亚光速恒加速度星际航行。',
    dryMassTons: 200_000,
    propellantMassTons: 600_000,
    exhaustVelKmS: 65_000,
    ispSec: 6_628_000,
    cruiseAccelG: 2.0,
    maxAccelG: 10.0,
    maxSublightBeta: 0.15, // 《三体》自然选择号 15% 光速上限!
    supportedModes: ['constant_accel', 'hohmann'],
    defaultMode: 'constant_accel',
    wormholeCapable: false,
    accentColor: '#06b6d4',
    badge: '硬科幻',
  },

  // ======================== SPACE OPERA / FTL ========================
  {
    id: 'enterprise-d',
    name: 'USS Enterprise NCC-1701-D',
    zh: '联邦星舰企业号-D (《星际迷航》TNG)',
    franchise: '《星际迷航》Star Trek: TNG',
    era: 'space_opera',
    tagline: '银河级探索舰 · 曲速 6 巡航 / 曲速 9.6 极速',
    description:
      '星际联邦银河级旗舰，配备物质-反物质曲速核心（TNG 曲速标度：Warp 6 ≈ 392c，Warp 9.6 ≈ 1,909c）以及聚变脉冲引擎（亚光速 0.25c），曲速泡内无相对论时间膨胀。',
    dryMassTons: 4_500_000,
    propellantMassTons: 2_250_000,
    exhaustVelKmS: 180_000,
    ispSec: 18_350_000,
    cruiseAccelG: 5.0,
    maxAccelG: 50.0,
    maxSublightBeta: 0.25, // Star Trek Full Impulse = 0.25 c!
    supportedModes: ['warp', 'constant_accel', 'wormhole'],
    defaultMode: 'warp',
    cruiseWarp: 6.0,
    maxWarp: 9.6,
    wormholeCapable: true,
    accentColor: '#60a5fa',
    badge: '星际迷航',
  },
  {
    id: 'enterprise-tos',
    name: 'USS Enterprise NCC-1701',
    zh: '联邦星舰企业号 (《星际迷航》宪法级)',
    franchise: '《星际迷航》Star Trek: TOS / SNW',
    era: 'space_opera',
    tagline: '经典宪法级星舰 · 曲速 8 极速探索',
    description:
      '柯克船长执掌的经典宪法级重型巡洋舰，配备早期反物质曲速核心（巡航曲速 5 ≈ 214c，极速曲速 8 ≈ 1,024c）与脉冲引擎，适合象限内恒星探索。',
    dryMassTons: 190_000,
    propellantMassTons: 95_000,
    exhaustVelKmS: 120_000,
    ispSec: 12_236_000,
    cruiseAccelG: 3.0,
    maxAccelG: 20.0,
    maxSublightBeta: 0.25, // TOS Full Impulse = 0.25 c
    supportedModes: ['warp', 'constant_accel', 'wormhole'],
    defaultMode: 'warp',
    cruiseWarp: 5.0,
    maxWarp: 8.0,
    wormholeCapable: true,
    accentColor: '#93c5fd',
    badge: '星际迷航',
  },
  {
    id: 'stellaris-titan',
    name: 'Titan-Class Flagship (Psi Jump Drive)',
    zh: '泰坦级旗舰 (《群星》灵能跃迁 + 暗物质引擎)',
    franchise: '《群星》Stellaris',
    era: 'space_opera',
    tagline: '灵能跃迁引擎 Class 0.25 · 暗物质推进器 · L-星门通行',
    description:
      '装备失落帝国级暗物质推进器（亚光速 Δv ≈ 160,000 km/s）与虚境灵能跃迁引擎（Psi Jump Drive），可无视超航道拓扑瞬间横跨数万光年，并自由穿越远古星门与 L-星门。',
    dryMassTons: 12_000_000,
    propellantMassTons: 4_000_000,
    exhaustVelKmS: 550_000,
    ispSec: 56_000_000,
    cruiseAccelG: 8.0,
    maxAccelG: 40.0,
    maxSublightBeta: 0.5, // Stellaris Dark Matter Thrusters sublight cap
    supportedModes: ['hyperspace', 'warp', 'wormhole', 'constant_accel'],
    defaultMode: 'hyperspace',
    cruiseWarp: 9.2,
    maxWarp: 9.9,
    hyperdriveClass: 0.25,
    wormholeCapable: true,
    accentColor: '#c084fc',
    badge: '群星',
  },
  {
    id: 'stellaris-colossus',
    name: 'Colossus (World Cracker · Jump Drive)',
    zh: '巨像级灭星舰 (《群星》地爆天星)',
    franchise: '《群星》Stellaris',
    era: 'space_opera',
    tagline: '行星级终极兵器 · 标准跃迁引擎 · 超航道主力',
    description:
      '长达数十公里的帝国终极兵器平台，搭载标准跃迁引擎（Hyperdrive Class 0.45）与暗物质亚光速引擎，可经由星门与虫洞快速投送至星海任意角落。',
    dryMassTons: 85_000_000,
    propellantMassTons: 25_000_000,
    exhaustVelKmS: 480_000,
    ispSec: 49_000_000,
    cruiseAccelG: 4.0,
    maxAccelG: 15.0,
    maxSublightBeta: 0.3, // Colossus sublight cap
    supportedModes: ['hyperspace', 'wormhole', 'warp', 'constant_accel'],
    defaultMode: 'wormhole',
    cruiseWarp: 8.0,
    maxWarp: 9.5,
    hyperdriveClass: 0.45,
    wormholeCapable: true,
    accentColor: '#f43f5e',
    badge: '群星',
  },
  {
    id: 'stellaris-science',
    name: 'Science Ship (Experimental Subspace)',
    zh: '科研勘探船 (《群星》实验性亚空间导航)',
    franchise: '《群星》Stellaris',
    era: 'space_opera',
    tagline: '星系勘探 · 异常调查 · L-星团先驱',
    description:
      '装备超航道 III 级引擎与实验性亚空间导航（Experimental Subspace Navigation），适合深入未知恒星系、虫洞彼岸与 L-星团终末出口执行科考任务。',
    dryMassTons: 85_000,
    propellantMassTons: 35_000,
    exhaustVelKmS: 180_000,
    ispSec: 18_350_000,
    cruiseAccelG: 6.0,
    maxAccelG: 25.0,
    maxSublightBeta: 0.4, // Science Ship sublight cap
    supportedModes: ['hyperspace', 'wormhole', 'warp', 'constant_accel'],
    defaultMode: 'wormhole',
    cruiseWarp: 7.0,
    maxWarp: 9.0,
    hyperdriveClass: 0.6,
    wormholeCapable: true,
    accentColor: '#22d3ee',
    badge: '群星',
  },
  {
    id: 'millennium-falcon',
    name: 'Millennium Falcon (YT-1300)',
    zh: '千年隼号 (《星球大战》0.5 级超空间)',
    franchise: '《星球大战》Star Wars',
    era: 'space_opera',
    tagline: '0.5 级超空间引擎 · 银河级数日横跨',
    description:
      '深度改装的 YT-1300 轻型货船，搭载 0.5 级超空间引擎（比标准 1.0 级快一倍），能在数小时至数天内跨越上万光年银河航道。',
    dryMassTons: 120,
    propellantMassTons: 40,
    exhaustVelKmS: 30_000,
    ispSec: 3_059_000,
    cruiseAccelG: 4.0,
    maxAccelG: 15.0,
    maxSublightBeta: 0.15, // Millennium Falcon sublight ion drive cap
    supportedModes: ['hyperspace', 'constant_accel', 'wormhole'],
    defaultMode: 'hyperspace',
    hyperdriveClass: 0.5,
    wormholeCapable: true,
    accentColor: '#a855f7',
    badge: '星球大战',
  },
];
