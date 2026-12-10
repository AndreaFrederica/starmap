import type { Vec3 } from '@/types/astronomy';

export interface OrbitalState {
  positionKm: Vec3;
  velocityKmS: Vec3;
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function subtract(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function scale(a: Vec3, factor: number): Vec3 {
  return [a[0] * factor, a[1] * factor, a[2] * factor];
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function norm(a: Vec3): number {
  return Math.hypot(...a);
}

function stumpff(z: number): [number, number] {
  if (z > 1e-4) {
    const x = Math.sqrt(z);
    return [2 * (Math.sin(x / 2) / x) ** 2, (x - Math.sin(x)) / x ** 3];
  }
  if (z < -1e-4) {
    const x = Math.sqrt(-z);
    return [2 * (Math.sinh(x / 2) / x) ** 2, (Math.sinh(x) - x) / x ** 3];
  }
  return [1 / 2 - z / 24 + z ** 2 / 720, 1 / 6 - z / 120 + z ** 2 / 5040];
}

/** Zero-revolution Lambert solution, including elliptic and hyperbolic transfers. */
export function solveLambert(
  startKm: Vec3,
  endKm: Vec3,
  durationSec: number,
  mu: number,
  longWay = false,
): { departure: OrbitalState; arrival: OrbitalState } | null {
  const r1 = norm(startKm);
  const r2 = norm(endKm);
  if (!(r1 > 0 && r2 > 0 && durationSec > 0 && mu > 0)) return null;
  const cosAngle = Math.max(-1, Math.min(1, dot(startKm, endKm) / (r1 * r2)));
  if (norm(cross(startKm, endKm)) / (r1 * r2) < 1e-10) return null;
  const a = (longWay ? -1 : 1) * Math.sqrt(r1 * r2 * (1 + cosAngle));
  const target = durationSec * Math.sqrt(mu);

  const evaluate = (z: number) => {
    const [c, s] = stumpff(z);
    const y = r1 + r2 + (a * (z * s - 1)) / Math.sqrt(c);
    const tof = y > 0 ? (y / c) ** 1.5 * s + a * Math.sqrt(y) : 0;
    return { y, tof };
  };

  let low = -1;
  for (let i = 0; i < 20 && evaluate(low).tof > target; i++) low *= 2;
  let high = 4 * Math.PI ** 2 - 1e-6;
  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2;
    if (mid === low || mid === high) break;
    if (evaluate(mid).tof < target) low = mid;
    else high = mid;
  }
  const { y, tof } = evaluate((low + high) / 2);
  const g = a * Math.sqrt(y / mu);
  if (!Number.isFinite(tof) || Math.abs(tof - target) > target * 1e-7 || Math.abs(g) < 1e-9)
    return null;
  const departureVelocity = scale(subtract(endKm, scale(startKm, 1 - y / r1)), 1 / g);
  const arrivalVelocity = scale(subtract(scale(endKm, 1 - y / r2), startKm), 1 / g);
  return {
    departure: { positionKm: startKm, velocityKmS: departureVelocity },
    arrival: { positionKm: endKm, velocityKmS: arrivalVelocity },
  };
}

/** Universal Kepler propagation in the same inertial axes as the input state. */
export function propagateKepler(
  state: OrbitalState,
  durationSec: number,
  mu: number,
): OrbitalState | null {
  if (durationSec === 0) return state;
  const { positionKm, velocityKmS } = state;
  const r0 = norm(positionKm);
  const sqrtMu = Math.sqrt(mu);
  const radial = dot(positionKm, velocityKmS) / sqrtMu;
  const alpha = 2 / r0 - dot(velocityKmS, velocityKmS) / mu;
  const target = sqrtMu * durationSec;
  const elapsed = (chi: number) => {
    const [c, s] = stumpff(alpha * chi ** 2);
    return radial * chi ** 2 * c + (1 - alpha * r0) * chi ** 3 * s + r0 * chi;
  };
  let low = 0;
  let high = Math.max(1e-8, Math.min(Math.sqrt(r0), target / r0));
  for (let i = 0; i < 64 && elapsed(high) < target; i++) high *= 2;
  for (let i = 0; i < 65; i++) {
    const mid = (low + high) / 2;
    if (mid === low || mid === high) break;
    const time = elapsed(mid);
    if (Number.isFinite(time) && time < target) low = mid;
    else high = mid;
  }
  const chi = (low + high) / 2;
  const z = alpha * chi ** 2;
  const [c, s] = stumpff(z);
  const f = 1 - (chi ** 2 * c) / r0;
  const g = durationSec - (chi ** 3 * s) / sqrtMu;
  const pos = add(scale(positionKm, f), scale(velocityKmS, g));
  const r = norm(pos);
  if (!Number.isFinite(r) || r <= 0 || Math.abs(elapsed(chi) - target) > target * 1e-8) return null;
  const fdot = (sqrtMu / (r * r0)) * (z * s - 1) * chi;
  const gdot = 1 - (chi ** 2 * c) / r;
  return { positionKm: pos, velocityKmS: add(scale(positionKm, fdot), scale(velocityKmS, gdot)) };
}

export function periapsisWithinArcKm(
  departure: OrbitalState,
  arrival: OrbitalState,
  mu: number,
): number {
  const r1 = norm(departure.positionKm);
  const r2 = norm(arrival.positionKm);
  const h = cross(departure.positionKm, departure.velocityKmS);
  const eccentricityVector = subtract(
    scale(cross(departure.velocityKmS, h), 1 / mu),
    scale(departure.positionKm, 1 / r1),
  );
  const eccentricity = norm(eccentricityVector);
  const periapsis = dot(h, h) / (mu * (1 + eccentricity));
  const inboundAtStart = dot(departure.positionKm, departure.velocityKmS) < 0;
  const outboundAtEnd = dot(arrival.positionKm, arrival.velocityKmS) > 0;
  // Orient all angles along h, in the actual plane of the transfer.
  const angleFromStart = (vector: Vec3) =>
    (Math.atan2(
      dot(cross(departure.positionKm, vector), h) / norm(h),
      dot(departure.positionKm, vector),
    ) +
      2 * Math.PI) %
    (2 * Math.PI);
  return (inboundAtStart && outboundAtEnd) ||
    (eccentricity > 1e-10 &&
      angleFromStart(eccentricityVector) < angleFromStart(arrival.positionKm))
    ? periapsis
    : Math.min(r1, r2);
}
