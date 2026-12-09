import { C_KM_S } from '@/data/ships';
import { LY_IN_KM } from '@/data/solarSystem';
import type { RoutePlan, Vec3 } from '@/types/astronomy';

/**
 * Sample exact spacecraft position, timestamp, and physical instantaneous speed along a RoutePlan
 * using elapsed coordinate time `tNow = progress * coordTimeSec` against `pointTimesSec[]` (Kepler's 2nd Law!).
 */
export function sampleRouteAtProgress(
  route: RoutePlan,
  progress: number,
  launchEpochMs: number,
): {
  posLy: Vec3;
  tSec: number;
  epochMs: number;
  segIndex: number;
  segFrac: number;
  p0: Vec3;
  p1: Vec3;
  t0Ms: number;
  t1Ms: number;
  speedKmS: number;
  speedBeta: number;
} {
  launchEpochMs = route.launchEpochMs ?? launchEpochMs;
  const pts = route.pointsLy;
  const nPts = pts.length;
  const pClamped = Math.max(0, Math.min(1, progress));
  const totalSec = Math.max(1e-6, route.coordTimeSec);
  const tNow = pClamped * totalSec;
  const times = route.pointTimesSec;

  if (nPts < 2) {
    const p = pts[0] ?? route.origin.posLy;
    return {
      posLy: p,
      tSec: tNow,
      epochMs: launchEpochMs + tNow * 1000,
      segIndex: 0,
      segFrac: 0,
      p0: p,
      p1: p,
      t0Ms: launchEpochMs,
      t1Ms: launchEpochMs,
      speedKmS: route.peakVelKmS,
      speedBeta: route.peakBeta,
    };
  }

  // Binary search pointTimesSec so motion obeys Kepler's 2nd Law (fast near Pe, slow near Ap!)
  let i0: number;
  let frac: number;
  if (times && times.length === nPts) {
    let lo = 0;
    let hi = nPts - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (times[mid]! <= tNow) lo = mid;
      else hi = mid - 1;
    }
    i0 = lo;
    const tA = times[i0]!;
    const tB = times[i0 + 1]!;
    frac = tB > tA + 1e-9 ? Math.max(0, Math.min(1, (tNow - tA) / (tB - tA))) : 0;
  } else {
    const fIdx = pClamped * (nPts - 1);
    i0 = Math.min(nPts - 2, Math.floor(fIdx));
    frac = fIdx - i0;
  }

  const p0 = pts[i0]!;
  const p1 = pts[i0 + 1]!;
  const posLy: Vec3 = [
    p0[0] + (p1[0] - p0[0]) * frac,
    p0[1] + (p1[1] - p0[1]) * frac,
    p0[2] + (p1[2] - p0[2]) * frac,
  ];
  const t0Sec = times && times.length === nPts ? times[i0]! : (i0 / (nPts - 1)) * totalSec;
  const t1Sec =
    times && times.length === nPts ? times[i0 + 1]! : ((i0 + 1) / (nPts - 1)) * totalSec;
  const velocities = route.pointVelocitiesKmS;
  let interpolatedSpeed: number | undefined;
  if (velocities?.length === nPts && t1Sec > t0Sec) {
    const v0 = velocities[i0]!;
    const v1 = velocities[i0 + 1]!;
    const span = t1Sec - t0Sec;
    const f2 = frac * frac;
    const f3 = f2 * frac;
    const velocity: Vec3 = [0, 0, 0];
    for (const axis of [0, 1, 2] as const) {
      const chord = p1[axis] - p0[axis];
      posLy[axis] =
        p0[axis] +
        (3 * f2 - 2 * f3) * chord +
        (span / LY_IN_KM) * ((f3 - 2 * f2 + frac) * v0[axis] + (f3 - f2) * v1[axis]);
      velocity[axis] =
        ((6 * frac - 6 * f2) * chord * LY_IN_KM) / span +
        (3 * f2 - 4 * frac + 1) * v0[axis] +
        (3 * f2 - 2 * frac) * v1[axis];
    }
    interpolatedSpeed = Math.hypot(...velocity);
  }
  const t0Ms = launchEpochMs + t0Sec * 1000;
  const t1Ms = launchEpochMs + t1Sec * 1000;
  const epochMs = launchEpochMs + tNow * 1000;

  // Compute physical instantaneous speed: prefer exact precomputed per-point vis-viva / RK4 speed (strict energy conservation!)
  let speedKmS = route.peakVelKmS;
  let speedBeta = route.peakBeta;
  const dtSeg = Math.abs(t1Sec - t0Sec);

  if (interpolatedSpeed !== undefined) {
    speedKmS = interpolatedSpeed;
    speedBeta = speedKmS / C_KM_S;
  } else if (route.pointSpeedsKmS && route.pointSpeedsKmS.length === nPts) {
    const v0 = route.pointSpeedsKmS[i0]!;
    const v1 = route.pointSpeedsKmS[i0 + 1]!;
    speedKmS = v0 + (v1 - v0) * frac;
    speedBeta = speedKmS / C_KM_S;
  } else if (dtSeg > 1e-9 && (route.mode === 'hohmann' || route.mode === 'nbody_maneuver')) {
    speedKmS = (Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) * LY_IN_KM) / dtSeg;
    speedBeta = speedKmS / C_KM_S;
  }

  return {
    posLy,
    tSec: tNow,
    epochMs,
    segIndex: i0,
    segFrac: frac,
    p0,
    p1,
    t0Ms,
    t1Ms,
    speedKmS,
    speedBeta,
  };
}
