import { computeOrbitPositionLy, getSolarBodyPosAtMs, isSolarSystemEphemerisBody, LY_IN_KM } from '@/data/solarSystem';
import type { CelestialBody } from '@/types/astronomy';
import { add, scale, subtract, type OrbitalState } from './orbits';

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

export function catalogStateAt(body: CelestialBody, epochMs: number, referenceMs: number, lookup: ReadonlyMap<string, CelestialBody>): OrbitalState {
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
