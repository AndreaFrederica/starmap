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
): TransferArc[] {
  const arcs: TransferArc[] = [];
  for (const longWay of [false, true]) {
    const solution = solveLambert(startKm, endKm, durationSec, mu, longWay);
    if (!solution) continue;
    const { departure, arrival } = solution;
    if (periapsisWithinArcKm(departure, arrival, mu) <= minimumRadiusKm) continue;
    const propagated = propagateKepler(departure, durationSec, mu);
    if (
      !propagated ||
      norm(subtract(propagated.positionKm, endKm)) > Math.max(0.01, norm(endKm) * 1e-8)
    )
      continue;
    arcs.push({ start: departure, end: propagated, durationSec, mu, centerId, launchMs, longWay });
  }
  return arcs;
}

export function sampleTransferArc(arc: TransferArc, count = 128) {
  const pointsLy: Vec3[] = [];
  const pointTimesSec: number[] = [];
  const pointSpeedsKmS: number[] = [];
  for (let index = 0; index <= count; index++) {
    const time = (index / count) * arc.durationSec;
    const state = index === count ? arc.end : propagateKepler(arc.start, time, arc.mu);
    if (!state) return null;
    const center = solarStateAt(arc.centerId, arc.launchMs + time * 1000);
    pointsLy.push(scale(add(state.positionKm, center.positionKm), 1 / LY_IN_KM));
    pointTimesSec.push(time);
    pointSpeedsKmS.push(norm(add(state.velocityKmS, center.velocityKmS)));
  }
  return { pointsLy, pointTimesSec, pointSpeedsKmS };
}
