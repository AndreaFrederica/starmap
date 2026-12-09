import { C_KM_S } from '@/data/ships';

/** Symmetric proper-acceleration profile in an inertial frame, with an optional coast. */
export function solveSublightFlight(
  distanceKm: number,
  accelerationKmS2: number,
  maxRapidity: number,
  coastFraction: number,
) {
  const lengthScale = C_KM_S ** 2 / accelerationKmS2;
  const timeScale = C_KM_S / accelerationKmS2;
  const burnLimit = (distanceKm * (1 - coastFraction)) / 2;
  const rapidity = Math.min(maxRapidity, 2 * Math.asinh(Math.sqrt(burnLimit / (2 * lengthScale))));
  const gamma = Math.cosh(rapidity);
  const speedKmS = C_KM_S * Math.tanh(rapidity);
  const burnTimeSec = timeScale * Math.sinh(rapidity);
  const burnProperSec = timeScale * rapidity;
  const coastDistance = Math.max(0, distanceKm - 4 * lengthScale * Math.sinh(rapidity / 2) ** 2);
  const coastDistanceKm = coastDistance > distanceKm * 1e-12 ? coastDistance : 0;
  const coastTimeSec = coastDistanceKm / speedKmS;
  const coastProperSec = coastTimeSec / gamma;
  return {
    gamma,
    rapidity,
    speedKmS,
    burnTimeSec,
    burnProperSec,
    coastDistanceKm,
    coastTimeSec,
    coastProperSec,
    timeSec: 2 * burnTimeSec + coastTimeSec,
    properSec: 2 * burnProperSec + coastProperSec,
  };
}

export function sampleSublightBurn(accelerationKmS2: number, elapsedSec: number) {
  const scaledTime = (accelerationKmS2 * elapsedSec) / C_KM_S;
  const gamma = Math.hypot(1, scaledTime);
  return {
    distanceKm: ((C_KM_S ** 2 / accelerationKmS2) * scaledTime ** 2) / (1 + gamma),
    speedKmS: (C_KM_S * scaledTime) / gamma,
  };
}
