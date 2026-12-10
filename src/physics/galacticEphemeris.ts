import { LY_IN_KM, raDecDistToIcrs } from '@/data/solarSystem';
import { add, cross, dot, norm, scale, subtract, type OrbitalState } from './orbits';
import type { Vec3 } from '@/types/astronomy';

export const GALACTIC_CENTER_LY = raDecDistToIcrs(266.4168, -29.0078, 26670);
const pole = raDecDistToIcrs(192.85948, 27.12825, 1);
// Effective enclosed mass for a Kepler approximation near the solar circle, not the mass of Sgr A*.
export const GALACTIC_MU = 232 ** 2 * norm(GALACTIC_CENTER_LY) * LY_IN_KM;
export const GALACTIC_CENTRAL_EXCLUSION_KM = 100 * LY_IN_KM;

/** Circular motion of the guiding center, preserving height above the adopted Galactic plane. */
export function galacticGuidingCenterAt(posLy: Vec3, elapsedSec: number): OrbitalState {
  const initial = scale(subtract(posLy, GALACTIC_CENTER_LY), LY_IN_KM);
  const height = scale(pole, dot(initial, pole));
  const radial = subtract(initial, height);
  const radius = norm(radial);
  if (radius < GALACTIC_CENTRAL_EXCLUSION_KM) return { positionKm: initial, velocityKmS: [0, 0, 0] };
  const omega = Math.sqrt(GALACTIC_MU / radius ** 3);
  const angle = -omega * elapsedSec;
  const rotated = add(scale(radial, Math.cos(angle)), scale(cross(pole, radial), Math.sin(angle)));
  return { positionKm: add(rotated, height), velocityKmS: scale(cross(pole, rotated), -omega) };
}

