import type { ShipSpec } from '@/types/astronomy';

export const G0_KM_S2 = 0.00980665;
export const C_KM_S = 299_792.458;

/**
 * Stellaris uses abstract galaxy-map units. The shipped game defines a standard
 * jump range of 100 units and the psi upgrade as +50%. We expose the route
 * planner in light-years by mapping the Large/Huge map diameter (900 units)
 * onto a 100,000 ly Milky Way. This is a planner calibration, not game canon.
 */
const STELLARIS_MAP_UNIT_LY = 100_000 / 900;
const STELLARIS_STANDARD_JUMP_RANGE_LY = Math.round(100 * STELLARIS_MAP_UNIT_LY);
const STELLARIS_PSI_JUMP_RANGE_LY = Math.round(150 * STELLARIS_MAP_UNIT_LY);
const STELLARIS_SUBSPACE_RANGE_LY = Math.round(50 * STELLARIS_MAP_UNIT_LY);

export type DepotRefuelMode = 'none' | 'leo_depot' | 'heeo_depot';

/**
 * Compute ship's available Delta-V (km/s).
 * Uses vₑ ln(m₀ / m₁). For relativistic sublight burns the budget is c times
 * the accumulated rapidity change, in km/s.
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
  let pay = 0;

  if (ship.orbitalDepot) {
    pay = Math.max(0, payloadTons ?? ship.orbitalDepot.defaultPayloadTons);
    if (depotMode === 'none') {
      prop = ship.orbitalDepot.unrefueledPropTons;
    } else if (depotMode === 'heeo_depot') {
      bonusDv = ship.orbitalDepot.heeoBonusDvKmS;
    }
  }

  // Exact 2-stage Tsiolkovsky equation when an expendable kick stage is carried inside the cargo bay
  if (ship.kickStage) {
    const kickWet = ship.kickStage.dryMassTons + ship.kickStage.propellantMassTons;
    const stage1Final = dry + kickWet + pay;
    const stage1Init = stage1Final + prop;
    const dv1 = ship.exhaustVelKmS * Math.log(stage1Init / stage1Final) + bonusDv;

    const stage2Final = Math.max(0.001, ship.kickStage.dryMassTons + pay);
    const stage2Init = stage2Final + ship.kickStage.propellantMassTons;
    const dv2 = ship.kickStage.exhaustVelKmS * Math.log(stage2Init / stage2Final);
    return dv1 + dv2;
  }

  dry += pay;
  return ship.exhaustVelKmS * Math.log1p(prop / dry) + bonusDv;
}

const HAIL_MARY: ShipSpec = {
  id: 'hail-mary',
  name: 'Hail Mary (Astrophage Spin Drive)',
  zh: '圣母玛利亚号 (《挽救计划》)',
  franchise: '《挽救计划》Project Hail Mary',
  era: 'hard_scifi',
  tagline: '噬星体光子推进 · 2,000 吨装载',
  description:
    '噬星体红外光子推进。电影剧本写到项目需要 200 万公斤噬星体，并在阿德里安附近描写了一次 1.5g 制动。模拟采用 2,000 吨装载量和 100 吨假设干重。',
  dryMassTons: 100,
  propellantMassTons: 2000,
  exhaustVelKmS: C_KM_S,
  ispSec: 30_570_000,
  cruiseAccelG: 1.5,
  maxAccelG: 1.5,
  maxSublightBeta: 0.999, // Simulation envelope. The screenplay gives no peak-speed limit.
  supportedModes: ['constant_accel', 'accel_coast_decel', 'hohmann'],
  defaultMode: 'constant_accel',
  wormholeCapable: false,
  accentColor: '#38bdf8',
  badge: '硬科幻',
};

export const HAIL_MARY_CONSTANT_ACCEL: ShipSpec = {
  ...HAIL_MARY,
  id: 'hail-mary-constant-accel',
  name: 'Hail Mary (Extended Fuel Simulation)',
  zh: '圣母玛利亚号 · 模拟扩容',
  tagline: '1.5g 恒加速与翻转制动 · 42,000 吨模拟装载',
  description:
    '以 100 吨干重和理想光子推进计算地球至阿德里安的 1.5g 翻转航线。42,000 吨是按模拟所需推进剂向上取整得到的扩容装载量。',
  propellantMassTons: 42_000,
};

export const RELATIVITY_DEMO_SHIP: ShipSpec = {
  id: 'relativity-demo',
  name: 'Relativity Demonstrator',
  zh: '相对论演示号',
  franchise: '物理教学模拟',
  era: 'hard_scifi',
  tagline: '1g 恒定固有加速度 · 亚光速上限 0.999999 c',
  description:
    '理想光子火箭。以 1g 恒定固有加速度飞行，半程翻转制动。推进剂在模型中以 100% 效率转化为定向辐射，计算计入质量消耗。干重和装载量为演示参数。',
  dryMassTons: 1,
  propellantMassTons: 2_100_000,
  exhaustVelKmS: C_KM_S,
  ispSec: C_KM_S / G0_KM_S2,
  cruiseAccelG: 1,
  maxAccelG: 1,
  maxSublightBeta: 0.999999,
  supportedModes: ['constant_accel'],
  defaultMode: 'constant_accel',
  wormholeCapable: false,
  accentColor: '#a5b4fc',
  badge: '物理演示',
};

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
    thrustKN: 1000, // Rounded effective thrust for the combined Apollo model, not staged telemetry.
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
    id: 'cz5-heavy',
    name: 'Long March 5 (CZ-5 · YF-75D LH2 Upper Stage)',
    zh: '长征五号 CZ-5 (胖五 · 天问/嫦娥现役重型)',
    franchise: '中国航天 CASC 现役旗舰 (2016–至今)',
    era: 'realistic',
    tagline: '中国现役最强重型火箭 · 发射天问一号火星与嫦娥五/六号采样返回',
    description:
      '中国现役主力大型低温运载火箭（LEO 25 t、GTO 14 t、地月转移 8.2 t、火星转移 5 t），二级搭载双台 YF-75D 膨胀循环液氢液氧引擎（比冲 442.6 s），配合探测器轨控级可提供约 6.9 km/s 深空转移 Δv，成功执行天问一号火星环绕着陆与嫦娥五/六号月球采样返回任务。',
    dryMassTons: 5.5,
    propellantMassTons: 21.5,
    exhaustVelKmS: 4.342, // 442.6s YF-75D LH2/LOX
    ispSec: 443,
    cruiseAccelG: 0.75,
    maxAccelG: 3.2,
    maxSublightBeta: 0.00005,
    supportedModes: ['hohmann', 'nbody_maneuver', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#dc2626',
    badge: '现役 · 中国',
  },
  {
    id: 'falcon-heavy',
    name: 'SpaceX Falcon Heavy (Expendable Deep Space)',
    zh: 'SpaceX 猎鹰重型 Falcon Heavy (现役深空主力)',
    franchise: 'SpaceX 现役重型火箭 (2018–至今)',
    era: 'realistic',
    tagline: '27 台梅林引擎并联 · 发射欧罗巴快船与灵神星探测器',
    description:
      '全球现役高频率超重型运载火箭（全一次性 LEO 63.8 t、火星转移 16.8 t）。在完全一次性深空发射模式下，二级真空梅林（M-Vac，348 s）携带充裕余油入轨，可为 6 吨级木星/小行星探测器提供 ~7.65 km/s 逃逸 Δv。',
    dryMassTons: 10.0,
    propellantMassTons: 84.0,
    exhaustVelKmS: 3.414, // 348s Merlin 1D Vacuum
    ispSec: 348,
    cruiseAccelG: 1.0,
    maxAccelG: 4.0,
    maxSublightBeta: 0.00006,
    supportedModes: ['hohmann', 'nbody_maneuver', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#cbd5e1',
    badge: '现役 · 重型',
  },
  {
    id: 'falcon-9',
    name: 'SpaceX Falcon 9 Block 5',
    zh: 'SpaceX 猎鹰 9 号 (Block 5 · 现役复用主力)',
    franchise: 'SpaceX 现役主力火箭 (2010–至今)',
    era: 'realistic',
    tagline: '全球发射次数最多的可回收火箭 · 发射 DART / 商业月球着陆器',
    description:
      '现代航天主力复用运载火箭（LEO 17.5–22.8 t），二级采用真空梅林 1D 引擎（比冲 348 s），可执行地球同步转移、地月弹道转移（TLI）及近地小行星撞击测试（DART）等任务（可用 Δv ≈ 4.5 km/s）。',
    dryMassTons: 8.0,
    propellantMassTons: 22.0,
    exhaustVelKmS: 3.414,
    ispSec: 348,
    cruiseAccelG: 0.9,
    maxAccelG: 3.8,
    maxSublightBeta: 0.00004,
    supportedModes: ['hohmann', 'nbody_maneuver'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#94a3b8',
    badge: '现役 · 主力',
  },
  {
    id: 'sls-artemis',
    name: 'NASA SLS Block 1B (Artemis · EUS + Orion)',
    zh: 'NASA SLS 重型火箭 (阿尔忒弥斯载人登月)',
    franchise: 'NASA 现役超重型火箭 (2022–至今)',
    era: 'realistic',
    tagline: 'RS-25 液氢芯级 + EUS 四发 RL10 探索上面级 · 载人重返月球',
    description:
      'NASA 阿尔忒弥斯计划现役超重型运载火箭（LEO 95–105 t、地月转移 38–42 t），探索上面级（EUS）配备 4 台 RL10C-3 液氢液氧引擎（比冲 460 s），可一次性将 26.5 吨猎户座载人飞船推入地月转移轨道（总 Δv ≈ 6.5 km/s）。',
    dryMassTons: 40.5,
    propellantMassTons: 129.0,
    exhaustVelKmS: 4.512, // 460s 4x RL10C-3 EUS
    ispSec: 460,
    cruiseAccelG: 0.65,
    maxAccelG: 3.0,
    maxSublightBeta: 0.00005,
    supportedModes: ['hohmann', 'nbody_maneuver', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#f97316',
    badge: '现役 · 登月',
  },
  {
    id: 'vulcan-centaur',
    name: 'ULA Vulcan Centaur VC6',
    zh: 'ULA 火神半人马座 Vulcan Centaur (高能液氢上面级)',
    franchise: 'ULA 现役重型火箭 (2024–至今)',
    era: 'realistic',
    tagline: '双 BE-4 甲烷芯级 + 半人马座 V 高能液氢上面级 · 擅长高 C3 深空直飞',
    description:
      '美国联合发射联盟新一代现役主力火箭（LEO 27.2 t、GTO 14.5 t），凭借极高干质比的半人马座 V（Centaur V，双台 RL10C 引擎，比冲 454 s），在高能深空逃逸（C3）任务中表现卓越，可用深空转移 Δv 高达 8.0 km/s。',
    dryMassTons: 9.5,
    propellantMassTons: 48.0,
    exhaustVelKmS: 4.452, // 453.8s Centaur V RL10C
    ispSec: 454,
    cruiseAccelG: 0.7,
    maxAccelG: 3.5,
    maxSublightBeta: 0.00006,
    supportedModes: ['hohmann', 'nbody_maneuver', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#0284c7',
    badge: '现役 · ULA',
  },
  {
    id: 'ariane-64',
    name: 'ESA Ariane 64 (Vinci LH2 Upper Stage)',
    zh: '欧空局 阿丽亚娜 6 号 Ariane 64 (现役欧洲重型)',
    franchise: 'ESA / Arianespace 现役重型 (2024–至今)',
    era: 'realistic',
    tagline: '四助推重型构型 + Vinci 可多次重启膨胀循环液氢上面级',
    description:
      '欧洲航天局新一代现役主力重型运载火箭（LEO 21.6 t、GTO 11.5 t），上面级搭载高比冲 Vinci 膨胀循环液氢引擎（457 s，支持多次太空重启），可执行复杂深空与拉格朗日点部署任务（可用 Δv ≈ 6.6 km/s）。',
    dryMassTons: 9.2,
    propellantMassTons: 31.0,
    exhaustVelKmS: 4.483, // 457s Vinci
    ispSec: 457,
    cruiseAccelG: 0.55,
    maxAccelG: 3.0,
    maxSublightBeta: 0.00005,
    supportedModes: ['hohmann', 'nbody_maneuver'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#3b82f6',
    badge: '现役 · 欧洲',
  },
  {
    id: 'jaxa-h3',
    name: 'JAXA H3-24L (LE-5B-3 LH2 Upper Stage)',
    zh: '日本 H3-24L 重型火箭 (火星卫星采样 MMX 运载)',
    franchise: 'JAXA 现役主力火箭 (2024–至今)',
    era: 'realistic',
    tagline: '全液氢低温架构 · 承担火星卫星采样返回（MMX）与探月任务',
    description:
      '日本宇宙航空研究开发机构现役旗舰运载火箭，芯级采用膨胀排放循环 LE-9，二级搭载高可靠 LE-5B-3 液氢液氧引擎（比冲 448 s），专为地球同步、地月及火星火卫一采样返回任务打造（可用 Δv ≈ 6.3 km/s）。',
    dryMassTons: 7.5,
    propellantMassTons: 24.0,
    exhaustVelKmS: 4.395, // 448s LE-5B-3
    ispSec: 448,
    cruiseAccelG: 0.6,
    maxAccelG: 3.2,
    maxSublightBeta: 0.00005,
    supportedModes: ['hohmann', 'nbody_maneuver'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#f43f5e',
    badge: '现役 · 日本',
  },
  {
    id: 'angara-a5',
    name: 'Roscosmos Angara A5 + Briz-M / Orion',
    zh: '俄罗斯 安加拉 A5 (现役重型 · 微风-M/猎户座上面级)',
    franchise: 'Roscosmos 现役重型火箭 (2014–至今)',
    era: 'realistic',
    tagline: '模块化通用芯级 URM · 接替质子号承担高轨与探月发射',
    description:
      '俄罗斯新一代现役环保重型运载火箭（LEO 24.5 t），采用 5 枚液氧煤油 RD-191 通用芯级并联，配合可多次点火的微风-M / 猎户座上面级执行高轨与地月转移任务（可用 Δv ≈ 5.4 km/s）。',
    dryMassTons: 6.5,
    propellantMassTons: 22.0,
    exhaustVelKmS: 3.65,
    ispSec: 372,
    cruiseAccelG: 0.5,
    maxAccelG: 3.0,
    maxSublightBeta: 0.00004,
    supportedModes: ['hohmann', 'nbody_maneuver'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#64748b',
    badge: '现役 · 俄航天',
  },
  {
    id: 'isro-lvm3',
    name: 'ISRO LVM3 (Chandrayaan-3 Cryogenic Upper Stage)',
    zh: '印度 LVM3 重型火箭 (月船三号南极着陆运载)',
    franchise: 'ISRO 现役主力火箭 (2017–至今)',
    era: 'realistic',
    tagline: 'CE-20 液氢低温上面级 · 成功护送月船三号软着陆月球南极',
    description:
      '印度空间研究组织现役最强运载火箭（LEO 8–10 t、GTO 4 t），三级搭载本土研发的 CE-20 液氢液氧引擎（比冲 442 s），配合多圈远地点变轨成功完成月船三号月球南极着陆任务（可用 Δv ≈ 5.35 km/s）。',
    dryMassTons: 7.8,
    propellantMassTons: 19.0,
    exhaustVelKmS: 4.336, // 442s CE-20
    ispSec: 442,
    cruiseAccelG: 0.55,
    maxAccelG: 3.0,
    maxSublightBeta: 0.00004,
    supportedModes: ['hohmann', 'nbody_maneuver'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#f59e0b',
    badge: '现役 · 印度',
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
    id: 'starship-kick-stage',
    name: 'SpaceX Starship V4 + Expendable LH2 Kick Stage',
    zh: 'SpaceX 星舰 V4 + 舱内一次性上面级 (深空特快)',
    franchise: 'SpaceX 深空概念架构 (二级 + 舱内三级)',
    era: 'realistic',
    tagline: '星舰满油加速 + 舱内释放百吨级一次性液氢上面级 · Δv 16–21 km/s',
    description:
      '设想中的终极化学深空构型：由 9 引擎星舰 V4 经在轨油库满油补给后先提供 ~9.4 km/s 加速，随后打开 9 米整流罩舱门释放内置的 100 吨级一次性液氢液氧高能上面级（比冲 460 s，干重 8.5 t），二次点火再叠加 7–10 km/s Δv！总 Δv 达 16.5–21.7 km/s，可实现 90 天火星快速直飞或木星/土星/天王星直达。',
    dryMassTons: 115,
    propellantMassTons: 2560,
    exhaustVelKmS: 3.756,
    ispSec: 383,
    cruiseAccelG: 1.25,
    maxAccelG: 4.0,
    maxSublightBeta: 0.00018, // ~54 km/s multi-stage high-energy chemical cap
    supportedModes: ['hohmann', 'nbody_maneuver', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    orbitalDepot: {
      defaultPayloadTons: 15,
      maxPayloadTons: 60,
      unrefueledPropTons: 220,
      heeoBonusDvKmS: 2.95,
      tankerFlightsLeo: 14,
    },
    kickStage: {
      name: 'Super-Centaur 100t 一次性液氢上面级',
      dryMassTons: 8.5,
      propellantMassTons: 91.5,
      exhaustVelKmS: 4.512, // 460s RL10-class expander cycle LH2/LOX
      ispSec: 460,
    },
    accentColor: '#0ea5e9',
    badge: '星舰三级概念',
  },
  {
    id: 'cz9-deep-space',
    name: 'Long March 9 (CZ-9 · 2040s Reusable + YF-79 LH2 Deep Space)',
    zh: '长征九号 CZ-9 (远期两级复用 + YF-79 液氢深空级)',
    franchise: '中国航天 CASC 远期重型方案 (2035–2040s)',
    era: 'realistic',
    tagline: '10.6m 巨箭 · 液氧甲烷全流量二级 + 液氢深空三级 · 支持在轨加注',
    description:
      '中国航天远期 10.6 米直径超重型完全可重复使用运载火箭（LEO 运力 100–150 t、LTO 50 t、火星转移 44 t）。二级采用液氧甲烷全流量分级燃烧引擎并支持在轨推进剂补给，配合内置 YF-79 膨胀循环液氢液氧深空上面级（比冲 455 s），单发即可直飞地月/火星（Δv ≈ 8.4 km/s），在轨满油后总 Δv 达 13.2–16.0 km/s，支持载人登火与木星/土星深空探测。',
    dryMassTons: 65,
    propellantMassTons: 1250,
    exhaustVelKmS: 3.7, // ~377s YF-215 class methalox
    ispSec: 377,
    cruiseAccelG: 0.95,
    maxAccelG: 3.2,
    maxSublightBeta: 0.00014, // ~42 km/s heavy methalox + LH2 cap
    supportedModes: ['hohmann', 'nbody_maneuver', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    orbitalDepot: {
      defaultPayloadTons: 25,
      maxPayloadTons: 80,
      unrefueledPropTons: 210,
      heeoBonusDvKmS: 2.8,
      tankerFlightsLeo: 8,
    },
    kickStage: {
      name: 'CZ-9 YF-79 液氢液氧深空上面级',
      dryMassTons: 9.0,
      propellantMassTons: 85.0,
      exhaustVelKmS: 4.463, // 455s YF-79 expander LH2/LOX
      ispSec: 455,
    },
    accentColor: '#ef4444',
    badge: '长征九号',
  },
  {
    id: 'draco-ntr',
    name: 'NASA / DARPA DRACO NTR Mars Transfer Vehicle',
    zh: 'DRACO / NERVA 核热推进火星转运舰 (NTR)',
    franchise: 'NASA / DARPA 近未来核热推进 (2030s)',
    era: 'realistic',
    tagline: '裂变堆芯直热液氢 · 900s 高比冲大推力 · 120 天快速火星航线',
    description:
      '基于 DARPA/NASA DRACO 计划演进的固体堆芯核热推进（NTP）载人深空转运舰：核裂变反应堆直接加热液氢工质，在保持高推力的同时将真空比冲提升至化学火箭的两倍以上（900 s，总 Δv ≈ 12.2 km/s），可轻松执行快速高能地火转移与高机动地月空间部署。',
    dryMassTons: 48,
    propellantMassTons: 142,
    exhaustVelKmS: 8.826, // 900s solid-core nuclear thermal LH2
    ispSec: 900,
    cruiseAccelG: 0.25,
    maxAccelG: 0.6,
    maxSublightBeta: 0.00012, // ~36 km/s NTR cap
    supportedModes: ['hohmann', 'nbody_maneuver', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#14b8a6',
    badge: '近未来核热',
  },
  {
    id: 'new-glenn-blue-ring',
    name: 'Blue Origin New Glenn Heavy + Blue Ring Tug',
    zh: '蓝色起源 新格伦重型 + 蓝环深空拖船',
    franchise: 'Blue Origin 近未来深空平台 (2028–2035)',
    era: 'realistic',
    tagline: '7m 液氢二级 BE-3U + 蓝环高比冲电推/化学混合深空平台',
    description:
      '蓝色起源重型可复用火箭「新格伦」高能液氢上面级（BE-3U，比冲 451 s）与「蓝环 Blue Ring」高比冲混合推进深空拖船组合，专为外太阳系旗舰探测、小行星采矿与地月轨道大规模物资投送设计，组合总 Δv 突破 18 km/s。',
    dryMassTons: 22,
    propellantMassTons: 165,
    exhaustVelKmS: 4.424, // 451s BE-3U LH2/LOX
    ispSec: 451,
    cruiseAccelG: 0.65,
    maxAccelG: 2.5,
    maxSublightBeta: 0.00012, // ~36 km/s
    supportedModes: ['hohmann', 'nbody_maneuver', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    kickStage: {
      name: 'Blue Ring 高比冲电推/混合深空拖船',
      dryMassTons: 4.5,
      propellantMassTons: 12.0,
      exhaustVelKmS: 18.0, // ~1,835s hybrid Hall-effect SEP/chemical
      ispSec: 1835,
    },
    accentColor: '#2563eb',
    badge: '近未来重型',
  },
  {
    id: 'princeton-dfd',
    name: 'Princeton Direct Fusion Drive (DFD · NASA NIAC)',
    zh: '普林斯顿直驱聚变深空飞船 (DFD · NASA NIAC)',
    franchise: 'NASA NIAC 近未来紧凑聚变概念 (2040s)',
    era: 'realistic',
    tagline: '紧凑 D-³He 核聚变直驱 · 10,000s 比冲 · 2 年抵土星 / 4 年抵冥王星',
    description:
      'NASA NIAC 资助研发的紧凑型场反位形（FRC）氘-氦3 直驱聚变火箭，同时输出兆瓦级电力与 10,000 s 超高比冲等离子体推力（总 Δv ≈ 56.4 km/s），无需引力弹弓即可在 60–90 天直抵火星、2 年直抵土星泰坦、4 年直抵冥王星！',
    dryMassTons: 18,
    propellantMassTons: 14,
    exhaustVelKmS: 98.07, // 10,000s D-He3 Direct Fusion Drive
    ispSec: 10000,
    cruiseAccelG: 0.008,
    maxAccelG: 0.05,
    maxSublightBeta: 0.00035, // ~105 km/s outer-system fusion cap
    supportedModes: ['hohmann', 'nbody_maneuver', 'constant_accel'],
    defaultMode: 'constant_accel',
    wormholeCapable: false,
    accentColor: '#8b5cf6',
    badge: '近未来聚变',
  },
  {
    id: 'hermes-martian',
    name: 'Hermes MTV (The Martian · Nuclear Thermal / VASIMR)',
    zh: '赫尔墨斯号 (《火星救援》核热/核电火星舰)',
    franchise: '《火星救援》The Martian (NASA Ares)',
    era: 'hard_scifi',
    tagline: '核反应堆高比冲推进 · 离心重力环 · 里奇·珀内尔弹弓救援',
    description:
      'NASA 阿瑞斯计划旗舰地火循环飞船，搭载核反应堆驱动高比冲热核/等离子推进系统（等效比冲 2,600 s，总 Δv ≈ 34.3 km/s），配备旋转离心人工重力舱段。支持 90–140 天快速高能地火转移、持续微推恒加速巡航以及经典的「里奇·珀内尔机动」地球引力弹弓折返救援。',
    dryMassTons: 120,
    propellantMassTons: 340,
    exhaustVelKmS: 25.5,
    ispSec: 2600,
    cruiseAccelG: 0.002,
    maxAccelG: 0.15,
    maxSublightBeta: 0.00022, // ~66 km/s interplanetary nuclear cap
    supportedModes: ['hohmann', 'nbody_maneuver', 'constant_accel'],
    defaultMode: 'hohmann',
    wormholeCapable: false,
    accentColor: '#f97316',
    badge: '火星救援 · 核推进',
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
  HAIL_MARY,
  HAIL_MARY_CONSTANT_ACCEL,
  RELATIVITY_DEMO_SHIP,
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

  {
    id: 'trisolaris-first-fleet',
    name: 'First Trisolaran Fleet',
    zh: '三体第一舰队',
    franchise: '《三体》The Three-Body Problem',
    era: 'hard_scifi',
    tagline: '亚光速远征 · 约 400 年抵达太阳系',
    description:
      '按原著约 400 年的远征时间折算，预设采用 0.011c 等效巡航。设定中的复杂加速过程简化为加速、滑行和制动。舰体质量与推进参数为模拟值。',
    dryMassTons: 200_000,
    propellantMassTons: 100_000,
    exhaustVelKmS: C_KM_S * 0.1,
    ispSec: 3_057_000,
    cruiseAccelG: 0.05,
    maxAccelG: 0.05,
    maxSublightBeta: 0.1,
    supportedModes: ['accel_coast_decel'],
    defaultMode: 'accel_coast_decel',
    wormholeCapable: false,
    accentColor: '#f59e0b',
    badge: '三体',
  },
  {
    id: 'trisolaris-second-fleet',
    name: 'Second Trisolaran Fleet',
    zh: '三体第二舰队',
    franchise: '《三体》The Three-Body Problem',
    era: 'hard_scifi',
    tagline: '曲率推进 · 表观巡航速度 1c',
    description:
      '采用《死神永生》的虚构曲率推进，以 1c 表观速度估算航程。舰体质量与常规出入轨推进参数为模拟值。',
    dryMassTons: 200_000,
    propellantMassTons: 100_000,
    exhaustVelKmS: C_KM_S * 0.1,
    ispSec: 3_057_000,
    cruiseAccelG: 0.05,
    maxAccelG: 0.05,
    maxSublightBeta: 0.1,
    curvatureSpeedC: 1,
    supportedModes: ['warp'],
    defaultMode: 'warp',
    wormholeCapable: false,
    accentColor: '#a78bfa',
    badge: '三体',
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
    tagline: '灵能跃迁 · 暗物质推进器 · L-星门通行',
    description: '灵能跃迁无需沿超航道航行。配备暗物质推进器，可经远古星门与 L-星门通行。',
    dryMassTons: 12_000_000,
    propellantMassTons: 4_000_000,
    exhaustVelKmS: 550_000,
    ispSec: 56_000_000,
    cruiseAccelG: 8.0,
    maxAccelG: 40.0,
    maxSublightBeta: 0.5, // Stellaris Dark Matter Thrusters sublight cap
    supportedModes: ['jump', 'hyperspace', 'warp', 'wormhole', 'constant_accel'],
    engines: [
      { mode: 'jump', name: '灵能跃迁（+50% 跃迁距离）', rangeLy: STELLARIS_PSI_JUMP_RANGE_LY, chargeDays: 14, cooldownDays: 200 },
      { mode: 'warp', name: '旧式曲速 III（规划估算）', rangeLy: 1200 },
    ],
    defaultMode: 'jump',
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
    description: '标准跃迁引擎与超空间引擎独立工作，另配暗物质亚光速引擎。',
    dryMassTons: 85_000_000,
    propellantMassTons: 25_000_000,
    exhaustVelKmS: 480_000,
    ispSec: 49_000_000,
    cruiseAccelG: 4.0,
    maxAccelG: 15.0,
    maxSublightBeta: 0.3, // Colossus sublight cap
    supportedModes: ['jump', 'hyperspace', 'wormhole', 'warp', 'constant_accel'],
    engines: [
      { mode: 'jump', name: '标准跃迁', rangeLy: STELLARIS_STANDARD_JUMP_RANGE_LY, chargeDays: 14, cooldownDays: 200 },
      { mode: 'warp', name: '旧式曲速 II（规划估算）', rangeLy: 900 },
    ],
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
      '适合星系勘探、异常调查与虫洞通行。规划器的跃迁模式模拟亚空间引擎组件，不模拟按超航道距离计时的实验性亚空间导航指令。',
    dryMassTons: 85_000,
    propellantMassTons: 35_000,
    exhaustVelKmS: 180_000,
    ispSec: 18_350_000,
    cruiseAccelG: 6.0,
    maxAccelG: 25.0,
    maxSublightBeta: 0.4, // Science Ship sublight cap
    supportedModes: ['jump', 'hyperspace', 'wormhole', 'warp', 'constant_accel'],
    engines: [
      { mode: 'jump', name: '亚空间引擎（-50% 跃迁距离）', rangeLy: STELLARIS_SUBSPACE_RANGE_LY, chargeDays: 14, cooldownDays: 150 },
      { mode: 'warp', name: '旧式曲速 I（规划估算）', rangeLy: 600 },
    ],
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
