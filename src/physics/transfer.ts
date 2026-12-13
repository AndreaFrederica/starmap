import { LY_IN_KM } from '@/data/solarSystem';
import type { Vec3 } from '@/types/astronomy';
import { solarStateAt } from './ephemeris';
import {
  add,
  norm,
  periapsisWithinArcKm,
  propagateKepler,
  scale,
  solveLambert,
  subtract,
  type OrbitalState,
} from './orbits';

export interface TransferArc {
  start: OrbitalState;
  end: OrbitalState;
  mu: number;
  durationSec: number;
  centerId: string;
  launchMs: number;
  longWay: boolean;
}

export function transferCandidates(
  startKm: Vec3,
  endKm: Vec3,
  durationSec: number,
  mu: number,
  minimumRadiusKm: number,
  centerId: string,
  launchMs: number,
  verifyEndpoint = true,
): TransferArc[] {
  const arcs: TransferArc[] = [];
  for (const longWay of [false, true]) {
    const solution = solveLambert(startKm, endKm, durationSec, mu, longWay);
    if (!solution) continue;
    const { departure, arrival } = solution;
    if (periapsisWithinArcKm(departure, arrival, mu) <= minimumRadiusKm) continue;
    const arc = { start: departure, end: arrival, durationSec, mu, centerId, launchMs, longWay };
    const verified = verifyEndpoint ? verifyTransferEndpoint(arc) : arc;
    if (verified) arcs.push(verified);
  }
  return arcs;
}

export function verifyTransferEndpoint(arc: TransferArc): TransferArc | null {
  const end = propagateKepler(arc.start, arc.durationSec, arc.mu);
  if (!end || norm(subtract(end.positionKm, arc.end.positionKm)) > Math.max(0.01, norm(arc.end.positionKm) * 1e-8)) {
    return null;
  }
  return { ...arc, end };
}

export function sampleTransferArc(
  arc: TransferArc,
  count = 384,
  centerAt = (epochMs: number) => solarStateAt(arc.centerId, epochMs),
) {
  const pointsLy: Vec3[] = [];
  const pointTimesSec: number[] = [];
  const pointSpeedsKmS: number[] = [];
  for (let index = 0; index <= count; index++) {
    // Cluster exact Kepler samples at both ends, especially near parking-orbit periapsis.
    const u = index / count;
    const time = u * u * (3 - 2 * u) * arc.durationSec;
    const state = index === count ? arc.end : propagateKepler(arc.start, time, arc.mu);
    if (!state) return null;
    const center = centerAt(arc.launchMs + time * 1000);
    pointsLy.push(scale(add(state.positionKm, center.positionKm), 1 / LY_IN_KM));
    pointTimesSec.push(time);
    pointSpeedsKmS.push(norm(state.velocityKmS));
  }
  return { pointsLy, pointTimesSec, pointSpeedsKmS };
}
