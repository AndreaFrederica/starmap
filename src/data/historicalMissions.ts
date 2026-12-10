import { LY_IN_KM } from '@/data/solarSystem';
import { C_KM_S } from '@/data/ships';
import type { CelestialBody, RoutePlan, ShipSpec, Vec3 } from '@/types/astronomy';

export interface MissionEvent {
  date: string;
  title: string;
  epochMs?: number;
  altitudeKm?: number;
}

export interface HistoricalMission {
  id: string;
  name: string;
  summary: string;
  destination: string;
  shipId: string;
  hasCenterEphemeris?: boolean;
  events: MissionEvent[];
}

export const HISTORICAL_MISSIONS: HistoricalMission[] = [
  {
    id: 'bepicolombo',
    name: '贝皮科伦坡号',
    summary: '9 次引力辅助 · 地球 1 次、金星 2 次、水星 6 次',
    destination: 'mercury',
    shipId: 'voyager-1',
    hasCenterEphemeris: true,
    events: [
      { date: '2018-10-21', title: '回放起点' },
      { date: '2020-04-10', title: '地球引力辅助' },
      { date: '2020-10-15', title: '第一次金星引力辅助' },
      { date: '2021-08-10', title: '第二次金星引力辅助' },
      { date: '2021-10-01', title: '第一次水星引力辅助' },
      { date: '2022-06-23', title: '第二次水星引力辅助' },
      { date: '2023-06-19', title: '第三次水星引力辅助' },
      { date: '2024-09-04', title: '第四次水星引力辅助' },
      { date: '2024-12-01', title: '第五次水星引力辅助' },
      { date: '2025-01-08', title: '第六次水星引力辅助' },
    ],
  },
  {
    id: 'parker-solar-probe',
    name: '帕克太阳探测器',
    summary: '7 次金星引力辅助 · 逐次降低近日点',
    destination: 'sol',
    shipId: 'voyager-1',
    hasCenterEphemeris: true,
    events: [
      { date: '2018-08-13', title: '回放起点' },
      { date: '2018-10-03', title: '第一次金星引力辅助' },
      { date: '2019-12-26', title: '第二次金星引力辅助' },
      { date: '2020-07-11', title: '第三次金星引力辅助' },
      { date: '2021-02-20', title: '第四次金星引力辅助' },
      { date: '2021-10-16', title: '第五次金星引力辅助' },
      { date: '2023-08-21', title: '第六次金星引力辅助' },
      { date: '2024-11-06', title: '第七次金星引力辅助' },
      { date: '2024-12-24', title: '首次抵达最终近日点高度' },
    ],
  },
  {
    id: 'messenger',
    name: '信使号（MESSENGER）',
    summary: '6 次引力辅助 · 地球 1 次、金星 2 次、水星 3 次',
    destination: 'mercury',
    shipId: 'voyager-1',
    hasCenterEphemeris: true,
    events: [
      { date: '2004-08-04', title: '回放起点' },
      { date: '2005-08-02', title: '地球引力辅助' },
      { date: '2006-10-24', title: '第一次金星引力辅助' },
      { date: '2007-06-05', title: '第二次金星引力辅助' },
      { date: '2008-01-14', title: '第一次水星引力辅助' },
      { date: '2008-10-06', title: '第二次水星引力辅助' },
      { date: '2009-09-29', title: '第三次水星引力辅助' },
      { date: '2011-03-18', title: '进入水星轨道' },
    ],
  },
  {
    id: 'voyager-1',
    name: '旅行者 1 号',
    summary: '1977–1980 · 木星、土星与泰坦飞掠',
    destination: 'saturn',
    shipId: 'voyager-1',
    events: [
      { date: '1977-09-06', title: '离开地球后首段航迹' },
      { date: '1979-03-05', title: '木星飞掠' },
      { date: '1980-11-12', title: '土星与泰坦飞掠' },
    ],
  },
  {
    id: 'voyager-2',
    name: '旅行者 2 号',
    summary: '1977–1989 · 外行星巡游',
    destination: 'neptune',
    shipId: 'voyager-1',
    events: [
      { date: '1977-08-20', title: '发射' },
      { date: '1979-07-09', title: '木星飞掠' },
      { date: '1981-08-26', title: '土星飞掠' },
      { date: '1986-01-24', title: '天王星飞掠' },
      { date: '1989-08-25', title: '海王星与海卫一飞掠' },
    ],
  },
  {
    id: 'cassini',
    hasCenterEphemeris: true,
    name: '卡西尼–惠更斯号',
    summary: '1997–2017 · 奔赴土星与土星系统巡游',
    destination: 'saturn',
    shipId: 'cassini-huygens',
    events: [
      { date: '1997-10-15', title: '发射' },
      { date: '1998-04-26', title: '第一次金星飞掠' },
      { date: '1999-06-24', title: '第二次金星飞掠' },
      { date: '1999-08-18', title: '地球飞掠' },
      { date: '2000-12-30', title: '木星飞掠' },
      { date: '2004-07-01', title: '土星轨道插入' },
      { date: '2004-10-26', title: '首次近距离飞掠泰坦' },
      { date: '2005-01-14', title: '惠更斯号着陆泰坦' },
      { date: '2005-07-14', title: '近距离飞掠土卫二' },
      { date: '2017-04-26', title: '首次穿越土星与环之间' },
      { date: '2017-09-15', title: '任务终章' },
    ],
  },
  {
    id: 'galileo',
    name: '伽利略号',
    summary: '1989–2003 · 金星与地球引力辅助、木星巡游',
    destination: 'jupiter',
    shipId: 'voyager-1',
    events: [
      { date: '1989-10-19', title: '离开地球' },
      { date: '1990-02-10', title: '金星飞掠' },
      { date: '1990-12-08', title: '第一次地球飞掠' },
      { date: '1991-10-29', title: '加斯普拉小行星飞掠' },
      { date: '1992-12-08', title: '第二次地球飞掠' },
      { date: '1993-08-28', title: '艾达小行星飞掠' },
      { date: '1995-12-07', title: '进入木星轨道' },
      { date: '2003-09-21', title: '任务终章' },
    ],
  },
  {
    id: 'new-horizons',
    name: '新视野号',
    summary: '2006–2019 · 木星借力、冥王星与阿罗科斯飞掠',
    destination: 'pluto',
    shipId: 'voyager-1',
    events: [
      { date: '2006-01-20', title: '离开地球后首段航迹' },
      { date: '2007-02-28', title: '木星引力辅助' },
      { date: '2015-07-14', title: '冥王星飞掠' },
      { date: '2019-01-01', title: '阿罗科斯飞掠' },
    ],
  },
  {
    id: 'rosetta',
    name: '罗塞塔号',
    summary: '2004–2016 · 四次行星借力与 67P 彗星交会',
    destination: 'earth',
    shipId: 'voyager-1',
    events: [
      { date: '2004-03-03', title: '离开地球后首段航迹' },
      { date: '2005-03-04', title: '第一次地球飞掠' },
      { date: '2007-02-25', title: '火星飞掠' },
      { date: '2007-11-13', title: '第二次地球飞掠' },
      { date: '2008-09-05', title: '斯坦斯小行星飞掠' },
      { date: '2009-11-13', title: '第三次地球飞掠' },
      { date: '2010-07-10', title: '鲁特西亚小行星飞掠' },
      { date: '2014-08-06', title: '抵达 67P 彗星' },
      { date: '2014-11-12', title: '菲莱号着陆' },
      { date: '2016-09-30', title: '罗塞塔号受控降落' },
    ],
  },
];

export type EphemerisRow = [number, number, number, number, number, number, number];
export type MissionCenters = Record<string, EphemerisRow[]>;

export async function loadMissionCenters(
  mission: HistoricalMission,
  signal: AbortSignal,
): Promise<MissionCenters> {
  if (!mission.hasCenterEphemeris) return {};
  const response = await fetch(`/data/missions/${mission.id}-centers.json`, { signal });
  if (!response.ok) throw new Error(`任务天体星历读取失败 (${response.status})`);
  return (await response.json()) as MissionCenters;
}

export function missionCenterPosition(
  centers: MissionCenters,
  id: string,
  epochMs: number,
): Vec3 | undefined {
  const rows = centers[id];
  const time = epochMs / 1000;
  if (!rows?.length || time < rows[0]![0] || time > rows.at(-1)![0]) return undefined;
  let low = 0;
  let high = rows.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >>> 1;
    if (rows[mid]![0] <= time) low = mid;
    else high = mid;
  }
  const start = rows[low]!;
  const end = rows[high]!;
  const span = end[0] - start[0];
  const f = (time - start[0]) / span;
  const f2 = f * f;
  const f3 = f2 * f;
  return ([1, 2, 3] as const).map(
    (axis) =>
      (start[axis] +
        (3 * f2 - 2 * f3) * (end[axis] - start[axis]) +
        span * ((f3 - 2 * f2 + f) * start[axis + 3]! + (f3 - f2) * end[axis + 3]!)) /
      LY_IN_KM,
  ) as Vec3;
}

export async function loadMissionRoute(
  mission: HistoricalMission,
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  signal: AbortSignal,
): Promise<{ route: RoutePlan; events: MissionEvent[] }> {
  const response = await fetch(`/data/missions/${mission.id}.json`, { signal });
  if (!response.ok) throw new Error(`NASA 星历读取失败 (${response.status})`);
  const data = (await response.json()) as {
    startEpochMs: number;
    samples: EphemerisRow[];
    encounters?: Record<string, { epochMs: number; altitudeKm: number }>;
  };
  return {
    events: mission.events.map((event) => ({ ...event, ...data.encounters?.[event.date] })),
    route: buildEphemerisRoute(mission, origin, destination, ship, data),
  };
}

export function buildEphemerisRoute(
  mission: HistoricalMission,
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  data: { startEpochMs: number; samples: EphemerisRow[] },
): RoutePlan {
  const pointsLy: Vec3[] = [];
  const pointTimesSec: number[] = [];
  const pointVelocitiesKmS: Vec3[] = [];
  const pointSpeedsKmS: number[] = [];
  let pathDistanceLy = 0;
  for (const [time, x, y, z, vx, vy, vz] of data.samples) {
    const previous = pointsLy.at(-1);
    const point: Vec3 = [x / LY_IN_KM, y / LY_IN_KM, z / LY_IN_KM];
    if (previous)
      pathDistanceLy += Math.hypot(
        point[0] - previous[0],
        point[1] - previous[1],
        point[2] - previous[2],
      );
    pointsLy.push(point);
    pointTimesSec.push(time);
    pointVelocitiesKmS.push([vx, vy, vz]);
    pointSpeedsKmS.push(Math.hypot(vx, vy, vz));
  }
  const duration = pointTimesSec.at(-1) ?? 0;
  const first = pointsLy[0];
  const last = pointsLy.at(-1);
  if (!first || !last || !(duration > 0) || !Number.isFinite(data.startEpochMs)) {
    throw new Error('任务星历缺少有效采样');
  }
  const peakVelKmS = pointSpeedsKmS.reduce((peak, speed) => Math.max(peak, speed), 0);
  return {
      id: mission.id,
      title: mission.name,
      subtitle: mission.summary,
      historical: true,
      mode: 'nbody_maneuver',
      launchEpochMs: data.startEpochMs,
      origin,
      destination,
      ship,
      directDistanceLy: Math.hypot(last[0] - first[0], last[1] - first[1], last[2] - first[2]),
      pathDistanceLy,
      requiredDeltaVKmS: 0,
      shipDeltaVKmS: 0,
      deltaVUtilization: 0,
      feasible: true,
      feasibilityNote: '',
      propellantNeededTons: 0,
      coordTimeSec: duration,
      properTimeSec: duration,
      peakVelKmS,
      peakBeta: peakVelKmS / C_KM_S,
      peakGamma: 1,
      pointsLy,
      pointTimesSec,
      pointSpeedsKmS,
      pointVelocitiesKmS,
      steps: [],
      notes: [],
      color: '#fbbf24',
  };
}
