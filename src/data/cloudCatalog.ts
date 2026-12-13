import type { CelestialBody, ManeuverNodeSpec, Vec3, WormholeLink } from '../types/astronomy';

export const CLOUD_ENTRY_LIMIT = 30;
export const CLOUD_STORAGE_BYTES = 2 * 1024 * 1024;
export const CLOUD_ENTRY_BYTES = 128 * 1024;

export const CLOUD_BODY_TYPES = [
  { value: 'exoplanet_host', label: '恒星 / 恒星系' },
  { value: 'galaxy', label: '星系' },
  { value: 'scifi_galaxy', label: '科幻星系' },
  { value: 'scifi_planet', label: '星球 / 卫星' },
  { value: 'nebula', label: '星云' },
  { value: 'star_cluster', label: '星团' },
  { value: 'black_hole', label: '黑洞' },
] as const;

export type CloudOrbit = NonNullable<CelestialBody['orbit']>;
export type CloudBodyType = (typeof CLOUD_BODY_TYPES)[number]['value'];
export type CloudSample = [number, number, number, number, number, number, number];
type CloudNBody = {
  parkingAltKm: number;
  burnPhaseDeg: number;
  horizonDays: number;
  toleranceLog: number;
  stepLog: number;
  nodes: Omit<ManeuverNodeSpec, 'id'>[];
};

export type CatalogDraft = { title: string; note: string } & (
  | { kind: 'body'; category: CloudBodyType; posLy: Vec3; color: string; aliases: string[]; orbit?: CloudOrbit }
  | { kind: 'wormhole'; fromId: string; toId: string; transitSeconds: number; throatRadiusKm: number }
  | { kind: 'hyperlane'; fromId: string; toId: string; transitSeconds: number }
  | { kind: 'route'; query: string; startEpochMs: number; nbody?: CloudNBody }
  | { kind: 'ephemeris'; fromId: string; toId: string; startEpochMs: number; samples: CloudSample[] }
);

export interface CloudEntry {
  id: string;
  author: string;
  mine: boolean;
  updatedAt: number;
  draft: CatalogDraft;
}
export interface CloudQuota { count: number; bytes: number }

const ID = /^[a-z0-9][a-z0-9_.:-]{0,127}$/i;
const MODES = [
  'hohmann',
  'nbody_maneuver',
  'constant_accel',
  'accel_coast_decel',
  'warp',
  'jump',
  'hyperspace',
  'wormhole',
];
const ROUTE_KEYS =
  /^(from|to|via|fuel\d{1,3}|mode|ship|frame|forig|view|spd|oalt|oecc|onu|oplane|cap|talt|tecc|tplane|acc|coast|warp|hyp|wells|assist)$/;

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('需要 JSON 对象');
  return value as Record<string, unknown>;
}

function string(value: unknown, max: number, field: string, required = true): string {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error(`${field}格式无效`);
  return value.trim();
}

function number(value: unknown, min: number, max: number, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new Error(`${field}超出范围`);
  return value;
}

function id(value: unknown): string {
  const result = string(value, 128, '天体编号');
  if (!ID.test(result)) throw new Error('天体编号格式无效');
  return result;
}

function epoch(value: unknown) {
  return number(value, -62_135_596_800_000, 253_402_214_400_000, 'UTC 历元');
}

function orbit(value: unknown): CloudOrbit {
  const raw = object(value);
  return {
    parentId: id(raw.parentId),
    aAU: number(raw.aAU, 1e-10, 100_000, '半长轴'),
    e: number(raw.e, 0, 0.9999, '偏心率'),
    iDeg: number(raw.iDeg, 0, 180, '倾角'),
    omegaNodeDeg: number(raw.omegaNodeDeg, -360, 360, '升交点经度'),
    argPeriDeg: number(raw.argPeriDeg, -360, 360, '近心点幅角'),
    meanAnomalyJ2000Deg: number(raw.meanAnomalyJ2000Deg, -360, 360, 'J2000 平近点角'),
    periodYears: number(raw.periodYears, 1e-9, 1e9, '公转周期'),
    radiusKm: number(raw.radiusKm, 0.001, 1e9, '半径'),
    muKm3S2: number(raw.muKm3S2, 0, 1e16, '引力参数 GM'),
    parkingAltKm: number(raw.parkingAltKm, 0, 1e8, '停泊高度'),
  };
}

function nbody(value: unknown): CloudNBody {
  const raw = object(value);
  const horizonDays = number(raw.horizonDays, 1, 900, '推演时长');
  if (!Array.isArray(raw.nodes) || raw.nodes.length > 512) throw new Error('机动节点最多 512 个');
  return {
    horizonDays,
    parkingAltKm: number(raw.parkingAltKm, 200, 25000, '停泊轨道高度'),
    burnPhaseDeg: number(raw.burnPhaseDeg, 0, 360, '出发相位'),
    toleranceLog: number(raw.toleranceLog, -3, 3, '积分误差容差'),
    stepLog: number(raw.stepLog, 0, 5.8, '积分步长'),
    nodes: raw.nodes.map((value) => {
      const node = object(value);
      return {
        label: string(node.label, 100, '机动名称'),
        tDays: number(node.tDays, 0, 900, '机动时间'),
        progradeKmS: number(node.progradeKmS, -6, 12, '顺行速度'),
        normalKmS: number(node.normalKmS, -5, 5, '法向速度'),
        radialKmS: number(node.radialKmS, -5, 5, '径向速度'),
      };
    }),
  };
}

export function parseCatalogDraft(value: unknown): CatalogDraft {
  const raw = object(value);
  const title = string(raw.title, 100, '名称');
  const note = string(raw.note ?? '', 2000, '介绍', false);
  if (raw.kind === 'body') {
    const category = CLOUD_BODY_TYPES.find(({ value }) => value === raw.category)?.value;
    if (!category) throw new Error('请选有效的天体类型');
    if (!Array.isArray(raw.posLy) || raw.posLy.length !== 3) throw new Error('坐标需要三个分量');
    const posLy = raw.posLy.map((part) => number(part, -2e9, 2e9, '坐标')) as Vec3;
    const color = string(raw.color, 7, '颜色');
    if (!/^#[\da-f]{6}$/i.test(color)) throw new Error('颜色应为 #RRGGBB');
    const aliases = raw.aliases ?? [];
    if (!Array.isArray(aliases) || aliases.length > 20) throw new Error('别名最多 20 个');
    return { kind: 'body', title, note, category, posLy, color, aliases: aliases.map((value) => string(value, 100, '别名')),
      ...(raw.orbit != null && { orbit: orbit(raw.orbit) }) };
  }
  if (raw.kind === 'route') {
    const input = new URLSearchParams(string(raw.query, 8192, '航线参数'));
    id(input.get('from'));
    id(input.get('to'));
    const mode = input.get('mode') ?? '';
    if (!MODES.includes(mode)) throw new Error('航行方式无效');
    const params = new URLSearchParams();
    for (const [key, value] of input) {
      if (!ROUTE_KEYS.test(key) || value.length > 128) throw new Error('航线参数无效');
      if (key === 'via') id(value);
      params.append(key, value);
    }
    return { kind: 'route', title, note, query: params.toString(), startEpochMs: epoch(raw.startEpochMs),
      ...(mode === 'nbody_maneuver' && raw.nbody != null && { nbody: nbody(raw.nbody) }) };
  }
  if (raw.kind !== 'wormhole' && raw.kind !== 'hyperlane' && raw.kind !== 'ephemeris') throw new Error('条目类型无效');
  const fromId = id(raw.fromId);
  const toId = id(raw.toId);
  if (raw.kind === 'wormhole' || raw.kind === 'hyperlane') {
    if (fromId === toId) throw new Error('航道两端需要不同天体');
    const transitSeconds = number(raw.transitSeconds, 0.001, 1e12, '通行时间');
    if (raw.kind === 'hyperlane') return { kind: 'hyperlane', title, note, fromId, toId, transitSeconds };
    return { kind: 'wormhole', title, note, fromId, toId,
      transitSeconds,
      throatRadiusKm: number(raw.throatRadiusKm, 0.001, 1e12, '喉部半径') };
  }
  if (!Array.isArray(raw.samples) || raw.samples.length < 2 || raw.samples.length > 2048) throw new Error('星历需要 2 至 2048 条采样');
  let previous = -1;
  const samples = raw.samples.map((sample, index) => {
    if (!Array.isArray(sample) || sample.length !== 7) throw new Error(`第 ${index + 1} 条星历需要七个分量`);
    const time = number(sample[0], 0, 1e13, '星历相对秒');
    if ((index === 0 && time !== 0) || time <= previous) throw new Error('星历时间必须从 0 开始并严格递增');
    previous = time;
    return [time, ...sample.slice(1, 4).map((part) => number(part, -1.9e22, 1.9e22, '星历位置')),
      ...sample.slice(4).map((part) => number(part, -299792.458, 299792.458, '星历速度'))] as CloudSample;
  });
  const startEpochMs = epoch(raw.startEpochMs);
  epoch(startEpochMs + previous * 1000);
  return { kind: 'ephemeris', title, note, fromId, toId, startEpochMs, samples };
}

export function cloudBody(entry: CloudEntry): CelestialBody | undefined {
  const draft = entry.draft;
  if (draft.kind !== 'body') return;
  return { id: entry.id, name: draft.title, zh: draft.title, note: draft.note, category: draft.category,
    color: draft.color, aliases: draft.aliases, posLy: [...draft.posLy], distLy: Math.hypot(...draft.posLy),
    ...(draft.orbit && { orbit: { ...draft.orbit } }) };
}

export function cloudWormhole(entry: CloudEntry): WormholeLink | undefined {
  const draft = entry.draft;
  if (draft.kind !== 'wormhole' && draft.kind !== 'hyperlane') return;
  return { id: entry.id, name: draft.title, zh: draft.title, note: draft.note, fromId: draft.fromId,
    toId: draft.toId, kind: draft.kind, transitSeconds: draft.transitSeconds,
    throatRadiusKm: draft.kind === 'wormhole' ? draft.throatRadiusKm : 0 };
}
