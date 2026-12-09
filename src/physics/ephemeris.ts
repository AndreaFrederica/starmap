import { getSolarBodyPosAtMs, isSolarSystemEphemerisBody, LY_IN_KM } from '@/data/solarSystem';
import type { CelestialBody } from '@/types/astronomy';
import { scale, subtract, type OrbitalState } from './orbits';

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
