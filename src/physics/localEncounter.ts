import { eclipticToEquatorial } from '@/data/solarSystem';
import type { LocalOrbitConic, ParkingOrientation, Vec3 } from '@/types/astronomy';
import { add, norm, propagateKepler, scale, type OrbitalState } from './orbits';

export function parkingBasis([inclination, ascendingNode, periapsis]: ParkingOrientation): [Vec3, Vec3] {
  const i = inclination * Math.PI / 180;
  const node = ascendingNode * Math.PI / 180;
  const peri = periapsis * Math.PI / 180;
  const p: Vec3 = [Math.cos(node), Math.sin(node), 0];
  const q: Vec3 = [-Math.sin(node) * Math.cos(i), Math.cos(node) * Math.cos(i), Math.sin(i)];
  const basisAt = (angle: number) => eclipticToEquatorial(add(scale(p, Math.cos(angle)), scale(q, Math.sin(angle))));
  return [basisAt(peri), basisAt(peri + Math.PI / 2)];
}

export function parkingStateOnBasis(spec: LocalOrbitConic, anomaly = (spec.burnAnomalyDeg ?? 0) * Math.PI / 180): OrbitalState {
  const [pAxis, qAxis] = spec.basis ?? parkingBasis([0, 0, 0, 0]);
  const radial = add(scale(pAxis, Math.cos(anomaly)), scale(qAxis, Math.sin(anomaly)));
  const tangent = add(scale(pAxis, -Math.sin(anomaly)), scale(qAxis, Math.cos(anomaly)));
  const p = (spec.bodyRadiusKm + spec.periAltKm) * (1 + spec.ecc);
  return {
    positionKm: scale(radial, p / (1 + spec.ecc * Math.cos(anomaly))),
    velocityKmS: scale(add(scale(radial, spec.ecc * Math.sin(anomaly)), scale(tangent, 1 + spec.ecc * Math.cos(anomaly))), Math.sqrt(spec.muKm3S2 / p)),
  };
}

export interface LocalArc {
  samples: OrbitalState[];
  timesSec: number[];
}

/** Sample from the burn to a finite body-relative patch radius. Arrival is integrated backwards. */
export function propagateLocalEncounter(spec: LocalOrbitConic, burn: OrbitalState, radiusKm: number, count: number): LocalArc | undefined {
  const start = spec.isDeparture ? burn : { ...burn, velocityKmS: scale(burn.velocityKmS, -1) };
  if (norm(start.positionKm) >= radiusKm) return;
  const at = (seconds: number) => propagateKepler(start, seconds, spec.muKm3S2);
  let low = 0;
  let high = radiusKm / Math.sqrt(spec.muKm3S2 / radiusKm);
  let bracketed = false;
  for (let pass = 0; pass < 12; pass++) {
    const state = at(high);
    if (!state) return;
    if (norm(state.positionKm) >= radiusKm) {
      bracketed = true;
      break;
    }
    high *= 2;
  }
  if (!bracketed) return;
  for (let pass = 0; pass < 27; pass++) {
    const mid = (low + high) / 2;
    const state = at(mid);
    if (!state) return;
    if (norm(state.positionKm) < radiusKm) low = mid;
    else high = mid;
  }
  const samples: OrbitalState[] = [];
  const timesSec: number[] = [];
  for (let i = 0; i <= count; i++) {
    const seconds = high * (i / count) ** 2;
    const state = at(seconds);
    if (!state || norm(state.positionKm) <= spec.bodyRadiusKm) return;
    samples.push(spec.isDeparture ? state : { ...state, velocityKmS: scale(state.velocityKmS, -1) });
    timesSec.push(seconds);
  }
  return { samples, timesSec };
}
