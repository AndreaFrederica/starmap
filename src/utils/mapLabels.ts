import type { BodyCategory, CelestialBody } from '@/types/astronomy';

const massNumberFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });

export function formatMassTons(tons: number): string {
  if (tons > 0 && tons < 0.01) return `${massNumberFormat.format(tons * 1000)} kg`;
  return `${massNumberFormat.format(tons)} t`;
}

const CATEGORY_LABELS: Record<BodyCategory, string> = {
  solar_star: '恒星 (太阳)', planet: '太阳系行星', moon: '天然卫星', dwarf_planet: '矮行星',
  spacecraft_landmark: '探测器', nearby_star: '近邻恒星', bright_star: '亮星',
  exoplanet_host: '系外行星母星', exoplanet: '真实系外行星', scifi_planet: '科幻行星 / 卫星',
  scifi_galaxy: '科幻星系', black_hole: '黑洞', nebula: '星云 / 星团', galaxy: '河外星系',
  star_cluster: '星团与星群', local_group: '本星系群星系', wormhole: '虫洞节点',
};

export function categoryLabel(cat: BodyCategory): string {
  return CATEGORY_LABELS[cat] ?? cat;
}

export function bodyLocation(body: CelestialBody, byId: ReadonlyMap<string, CelestialBody>, formatDistanceLy: (d: number) => string): string {
  const parent = body.orbit && byId.get(body.orbit.parentId);
  const distance = `距太阳 ${formatDistanceLy(body.distLy)}`;
  if (parent) return `环绕 ${parent.zh} · ${distance}`;
  return body.con ? `${body.con} · ${distance}` : distance;
}

export function bodyMassLabel(body: CelestialBody): string {
  if (body.massKg === undefined || body.massKg <= 0) return '';
  if (body.category === 'solar_star' || body.category === 'nearby_star' ||
      body.category === 'bright_star' || body.category === 'exoplanet_host') {
    return `质量 ${(body.massSolar ?? body.massKg / 1.98847e30).toPrecision(3)} M☉`;
  }
  const earthMasses = body.massKg / 5.9722e24;
  if (earthMasses >= 0.01) return `质量 ${Number(earthMasses.toPrecision(3))} M⊕`;
  if (body.massKg >= 1e12) return `质量 ${formatMassTons(body.massKg / 1000)}`;
  return `质量 ${new Intl.NumberFormat('zh-CN', { maximumSignificantDigits: 3 }).format(body.massKg)} kg`;
}

export const fictionParameterLabels = {
  official: '官方设定', game: '游戏数据', community: '第三方考据', estimate: '推算',
} as const;

export function bodyMassSourceLabel(source: NonNullable<CelestialBody['massSource']>): string {
  if (source === 'orbital-derived') return '质量·轨道反推';
  if (source === 'game-catalog') return '质量·KSP 设定数据';
  if (source === 'spectral-estimate') return '质量·光谱估算';
  if (source === 'fictional-parameter') return '质量·设定参数';
  return '质量·星表数据';
}
