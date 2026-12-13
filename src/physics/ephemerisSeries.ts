import type { OrbitalState } from './orbits';

/** Unix seconds, ICRS position in km, ICRS velocity in km/s. */
export type EphemerisRow = readonly [number, number, number, number, number, number, number];
export type EphemerisPrecision = 'coarse' | 'standard' | 'precision';

/** Serializable ICRS dataset. A null center denotes the map's global origin. */
export interface EphemerisSeries {
  source: string;
  bodyId: string;
  centerId: string | null;
  precision: EphemerisPrecision;
  /** Estimated position error in km, if the producer can provide one. */
  positionErrorKm?: number;
  rows: readonly EphemerisRow[];
}

export function interpolateEphemeris(rows: readonly EphemerisRow[], epochMs: number): OrbitalState | undefined {
  const time = epochMs / 1000;
  if (!Number.isFinite(time) || !rows.length || time < rows[0]![0] || time > rows.at(-1)![0]) return;
  let low = 0;
  let high = rows.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >>> 1;
    if (rows[mid]![0] <= time) low = mid;
    else high = mid;
  }
  const a = rows[low]!;
  const b = rows[high]!;
  if (time === a[0]) return { positionKm: [a[1], a[2], a[3]], velocityKmS: [a[4], a[5], a[6]] };
  if (time === b[0]) return { positionKm: [b[1], b[2], b[3]], velocityKmS: [b[4], b[5], b[6]] };
  const dt = b[0] - a[0];
  if (!(dt > 0)) return;
  const t = (time - a[0]) / dt;
  const t2 = t * t;
  const t3 = t2 * t;
  const axes = [1, 2, 3] as const;
  return {
    positionKm: axes.map(i => a[i] + (3 * t2 - 2 * t3) * (b[i] - a[i]) +
      dt * ((t3 - 2 * t2 + t) * a[i + 3]! + (t3 - t2) * b[i + 3]!)) as OrbitalState['positionKm'],
    velocityKmS: axes.map(i => (6 * t - 6 * t2) * (b[i] - a[i]) / dt +
      (3 * t2 - 4 * t + 1) * a[i + 3]! + (3 * t2 - 2 * t) * b[i + 3]!) as OrbitalState['velocityKmS'],
  };
}
