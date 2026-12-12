import { AU_IN_LY, LY_IN_KM } from '@/data/solarSystem';

/**
 * Convert B-V color index (-0.4 to +2.0) to realistic RGB hex color (Ballesteros blackbody approximation).
 */
export function bvToHexColor(bv = 0.65): string {
  const ci = Math.max(-0.4, Math.min(2.0, bv));
  let r: number;
  let g: number;
  let b: number;

  if (ci < 0.0) {
    const t = (ci + 0.4) / 0.4;
    r = 0.61 + 0.11 * t + 0.1 * t * t;
    g = 0.7 + 0.07 * t + 0.1 * t * t;
    b = 1.0;
  } else if (ci < 0.4) {
    const t = ci / 0.4;
    r = 0.82 + 0.18 * t;
    g = 0.87 + 0.13 * t;
    b = 1.0;
  } else if (ci < 1.6) {
    const t = (ci - 0.4) / 1.2;
    r = 1.0;
    g = 1.0 - 0.48 * t;
    b = Math.max(0.0, 1.0 - 0.95 * t);
  } else {
    const t = (ci - 1.6) / 0.4;
    r = 1.0;
    g = Math.max(0.28, 0.52 - 0.24 * t);
    b = 0.05;
  }

  const toHex = (v: number) =>
    Math.round(Math.max(0, Math.min(255, v * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Format cosmic distance adaptively (km -> AU -> light-years -> kly -> Mly).
 */
export function formatDistanceLy(ly: number): string {
  if (!Number.isFinite(ly)) return '—';
  if (ly >= 1_000_000) return `${(ly / 1_000_000).toFixed(2)} 百万光年`;
  if (ly >= 10_000) return `${(ly / 10_000).toFixed(2)} 万光年`;
  if (ly >= 1) return `${ly.toFixed(2)} 光年`;
  const au = ly / AU_IN_LY;
  if (au >= 0.05) return `${au.toFixed(3)} AU`;
  const km = ly * LY_IN_KM;
  if (km > 0 && km < 1) return `${Math.round(km * 1000).toLocaleString()} 米`;
  if (km >= 1e6) return `${(km / 1e6).toFixed(2)} 百万公里`;
  return `${Math.round(km).toLocaleString()} 公里`;
}

/**
 * Format duration adaptively (seconds -> minutes -> hours -> days -> years -> centuries).
 */
export function formatDurationSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '—';
  if (sec < 60) return `${sec.toFixed(0)} 秒`;
  if (sec < 3600) return `${(sec / 60).toFixed(1)} 分钟`;
  if (sec < 86400 * 2) return `${(sec / 3600).toFixed(1)} 小时`;
  const days = sec / 86400;
  if (days < 365.25) return `${days.toFixed(1)} 天`;
  const years = days / 365.25;
  if (years < 100) {
    const wholeY = Math.floor(years);
    const remMonths = Math.round((years - wholeY) * 12);
    return remMonths > 0 ? `${wholeY} 年 ${remMonths} 个月` : `${wholeY} 年`;
  }
  if (years < 10_000) return `${Math.round(years).toLocaleString()} 年`;
  if (years < 1e6) return `${(years / 1e4).toFixed(1)} 万年`;
  return `${(years / 1e6).toFixed(2)} 百万年`;
}

/**
 * Format Delta-V cleanly (km/s or multiples of c).
 */
export function formatDeltaV(kmS: number): string {
  if (!Number.isFinite(kmS)) return '∞';
  if (kmS >= 299_792.458 * 0.5) {
    return `${(kmS / 299_792.458).toFixed(2)} c (${Math.round(kmS).toLocaleString()} km/s)`;
  }
  if (kmS >= 1000) return `${Math.round(kmS).toLocaleString()} km/s`;
  return `${kmS.toFixed(2)} km/s`;
}

/**
 * Format speed cleanly (km/s or %c / multiples of c).
 */
export function formatSpeed(kmS: number, beta?: number): string {
  const b = beta ?? kmS / 299_792.458;
  if (b >= 1000) return `${(b / 1000).toFixed(2)}k c`;
  if (b >= 1.05) return `${b.toFixed(1)} c`;
  if (b >= 0.999 && b < 1) return `${Number((b * 100).toFixed(5)) < 100 ? (b * 100).toFixed(5) : '<100'}% c`;
  if (b >= 0.01) return `${(b * 100).toFixed(2)}% c`;
  return `${kmS.toFixed(1)} km/s`;
}
