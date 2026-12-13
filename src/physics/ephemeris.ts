import { computeOrbitPositionLy, getSolarBodyPosAtMs, isSolarSystemEphemerisBody, LY_IN_KM } from '@/data/solarSystem';
import type { CelestialBody } from '@/types/astronomy';
import { add, scale, subtract, type OrbitalState } from './orbits';
import { interpolateEphemeris, type EphemerisPrecision, type EphemerisSeries } from './ephemerisSeries';
import { addSecondsWithinDateRange } from './epoch';

export interface EphemerisOptions {
  series?: readonly EphemerisSeries[];
  minimumPrecision?: EphemerisPrecision;
}

const ranks: Record<EphemerisPrecision, number> = { coarse: 0, standard: 1, precision: 2 };
type Source = Pick<EphemerisSeries, 'source' | 'precision' | 'positionErrorKm'>;
type Edge = { centerId: string | null; state: OrbitalState; source: Source };
const zero = (): OrbitalState => ({ positionKm: [0, 0, 0], velocityKmS: [0, 0, 0] });
const isTemporalEpoch = (epochMs: number): boolean => addSecondsWithinDateRange(epochMs, 0) !== undefined;
const finiteState = (state: OrbitalState): boolean =>
  state.positionKm.every(Number.isFinite) && state.velocityKmS.every(Number.isFinite);
const staticState = (body: CelestialBody, epochMs: number, referenceMs: number): OrbitalState => {
  const velocityKmS = body.velKmS ?? [0, 0, 0];
  const elapsedSec = Number.isFinite(epochMs - referenceMs) ? (epochMs - referenceMs) / 1000 : 0;
  const positionKm = add(scale(body.posLy, LY_IN_KM), scale(velocityKmS, elapsedSec));
  return finiteState({ positionKm, velocityKmS }) ? { positionKm, velocityKmS } : zero();
};

/** One resolver per catalog/solver request. Dataset selection is local to each orbital edge. */
export function createEphemeris(lookup: ReadonlyMap<string, CelestialBody>, referenceMs: number, options: EphemerisOptions = {}) {
  const byBody = new Map<string, EphemerisSeries[]>();
  for (const series of options.series ?? []) {
    if (!series.bodyId || !series.source || series.centerId === series.bodyId || !Object.hasOwn(ranks, series.precision) || !series.rows.length ||
      (series.positionErrorKm !== undefined && (!Number.isFinite(series.positionErrorKm) || series.positionErrorKm < 0)) ||
      series.rows.some((row, i) => row.length !== 7 || !row.every(Number.isFinite) || (i > 0 && row[0] <= series.rows[i - 1]![0]))) {
      throw new Error(`Invalid ephemeris dataset: ${series.source}`);
    }
    const list = byBody.get(series.bodyId) ?? [];
    list.push(series);
    byBody.set(series.bodyId, list);
  }
  for (const list of byBody.values()) list.sort((a, b) => ranks[b.precision] - ranks[a.precision] ||
    (a.positionErrorKm ?? Infinity) - (b.positionErrorKm ?? Infinity));

  function builtin(body: CelestialBody, epochMs: number): Edge {
    if (isSolarEphemerisBody(body) && isTemporalEpoch(epochMs)) {
      const parent = body.orbit?.parentId;
      const centerId = parent && lookup.has(parent) && isSolarSystemEphemerisBody(parent) ? parent : null;
      return { centerId, state: solarStateAt(body.id, epochMs, centerId ?? 'sol'),
        source: { source: 'solar-analytic', precision: 'standard' } };
    }
    if (body.orbit && lookup.has(body.orbit.parentId) && isTemporalEpoch(epochMs)) {
      const rel = computeOrbitPositionLy(body.orbit, new Date(epochMs));
      const state = { positionKm: scale(rel.posLy, LY_IN_KM), velocityKmS: rel.velKmS };
      if (finiteState(state)) {
        return { centerId: body.orbit.parentId, state, source: { source: 'catalog-kepler', precision: 'standard' } };
      }
    }
    return { centerId: null, state: staticState(body, epochMs, referenceMs),
      source: { source: 'catalog-linear', precision: 'coarse' } };
  }

  function path(body: CelestialBody, epochMs: number, visited = new Set<string>()): Edge[] | undefined {
    if (visited.has(body.id)) return;
    visited.add(body.id);
    function follow(edge: Edge): Edge[] | undefined {
      if (edge.centerId === null) return [edge];
      const parent = lookup.get(edge.centerId);
      const tail = parent && path(parent, epochMs, visited);
      return tail && [edge, ...tail];
    }
    try {
      const fallback = builtin(body, epochMs);
      for (const series of byBody.get(body.id) ?? []) {
        if (ranks[series.precision] < ranks[fallback.source.precision]) break;
        const state = interpolateEphemeris(series.rows, epochMs);
        if (!state) continue;
        const { source, precision, positionErrorKm } = series;
        const result = follow({ centerId: series.centerId, state, source: { source, precision, ...(positionErrorKm !== undefined && { positionErrorKm }) } });
        if (result) return result;
      }
      return follow(fallback);
    } finally {
      visited.delete(body.id);
    }
  }

  function stateAt(body: CelestialBody, epochMs: number, center?: CelestialBody) {
    if (!Number.isFinite(epochMs)) return;
    if (center?.id === body.id) return { state: zero(), sources: [] as Source[] };
    const first = path(body, epochMs);
    if (!first) return;
    const second = center ? path(center, epochMs) : [];
    if (!first || !second) return;
    const startAt = center ? second.findIndex(edge => edge.centerId === body.id) : -1;
    const secondIds = new Map<string | null, number>([[center?.id ?? null, 0]]);
    second.forEach((edge, i) => secondIds.set(edge.centerId, i + 1));
    const common = first.findIndex(edge => secondIds.has(edge.centerId));
    if (common < 0) return;
    const positive = startAt >= 0 ? [] : first.slice(0, common + 1);
    const negative = second.slice(0, startAt >= 0 ? startAt + 1 : secondIds.get(first[common]!.centerId));
    const sources = [...positive, ...negative].map(edge => edge.source);
    if (sources.some(source => ranks[source.precision] < ranks[options.minimumPrecision ?? 'coarse'])) return;
    const sum = (edges: Edge[]) => edges.reduce((acc, edge) => ({ positionKm: add(acc.positionKm, edge.state.positionKm), velocityKmS: add(acc.velocityKmS, edge.state.velocityKmS) }), zero());
    const a = sum(positive);
    const b = sum(negative);
    const state = { positionKm: subtract(a.positionKm, b.positionKm), velocityKmS: subtract(a.velocityKmS, b.velocityKmS) };
    return finiteState(state) ? { state, sources } : undefined;
  }
  function requireState(body: CelestialBody, epochMs: number, center?: CelestialBody): OrbitalState {
    const result = stateAt(body, epochMs, center);
    if (!result) throw new Error(`No ephemeris meeting coverage and precision requirements for ${body.id} at ${epochMs}`);
    return result.state;
  }
  return { stateAt, requireState };
}

export function solarStateAt(id: string, epochMs: number, centerId = 'sol'): OrbitalState {
  const relative = (ms: number) =>
    subtract(getSolarBodyPosAtMs(id, ms), getSolarBodyPosAtMs(centerId, ms));
  const intervalSec = 10;
  return {
    positionKm: scale(relative(epochMs), LY_IN_KM),
    velocityKmS: scale(
      subtract(relative(epochMs + intervalSec * 1000), relative(epochMs - intervalSec * 1000)),
      LY_IN_KM / (2 * intervalSec),
    ),
  };
}

export function isSolarEphemerisBody(body: CelestialBody): boolean {
  return isSolarSystemEphemerisBody(body.id);
}

/** Accumulate local Kepler offsets without subtracting interstellar coordinates. */
export function catalogStateRelativeToAncestor(
  body: CelestialBody,
  ancestorId: string,
  epochMs: number,
  lookup: ReadonlyMap<string, CelestialBody>,
): OrbitalState | undefined {
  const offsets: OrbitalState = { positionKm: [0, 0, 0], velocityKmS: [0, 0, 0] };
  const visited = new Set<string>();
  const date = new Date(epochMs);
  while (body.id !== ancestorId) {
    if (isSolarSystemEphemerisBody(body.id) && isSolarSystemEphemerisBody(ancestorId)) {
      const relative = solarStateAt(body.id, epochMs, ancestorId);
      offsets.positionKm = add(offsets.positionKm, relative.positionKm);
      offsets.velocityKmS = add(offsets.velocityKmS, relative.velocityKmS);
      return offsets;
    }
    if (!body.orbit || visited.has(body.id)) return;
    const parent = lookup.get(body.orbit.parentId);
    if (!parent) return;
    visited.add(body.id);
    const relative = computeOrbitPositionLy(body.orbit, date);
    offsets.positionKm = add(offsets.positionKm, scale(relative.posLy, LY_IN_KM));
    offsets.velocityKmS = add(offsets.velocityKmS, relative.velKmS);
    body = parent;
  }
  return offsets;
}

export function catalogStateAt(body: CelestialBody, epochMs: number, referenceMs: number, lookup: ReadonlyMap<string, CelestialBody>, options?: EphemerisOptions): OrbitalState {
  if (options) return createEphemeris(lookup, referenceMs, options).requireState(body, epochMs);
  if (isSolarEphemerisBody(body)) return solarStateAt(body.id, epochMs);
  const offsets: OrbitalState = { positionKm: [0, 0, 0], velocityKmS: [0, 0, 0] };
  const visited = new Set<string>();
  while (body.orbit && !visited.has(body.id)) {
    const parent = lookup.get(body.orbit.parentId);
    if (!parent) break;
    visited.add(body.id);
    const relative = computeOrbitPositionLy(body.orbit, new Date(epochMs));
    offsets.positionKm = add(offsets.positionKm, scale(relative.posLy, LY_IN_KM));
    offsets.velocityKmS = add(offsets.velocityKmS, relative.velKmS);
    body = parent;
  }
  const root = isSolarEphemerisBody(body) ? solarStateAt(body.id, epochMs) : {
    positionKm: add(scale(body.posLy, LY_IN_KM), scale(body.orbit ? [0, 0, 0] : body.velKmS ?? [0, 0, 0], (epochMs - referenceMs) / 1000)),
    velocityKmS: body.orbit ? [0, 0, 0] as const : body.velKmS ?? [0, 0, 0] as const,
  };
  return { positionKm: add(root.positionKm, offsets.positionKm), velocityKmS: add([...root.velocityKmS], offsets.velocityKmS) };
}
