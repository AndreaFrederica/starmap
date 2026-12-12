import type { FictionParameterSource } from '@/types/astronomy';
import {
  FICTION_WORLD_CALIBRATIONS as LOADED_WORLD_CALIBRATIONS,
  FICTION_STAR_CALIBRATIONS as LOADED_STAR_CALIBRATIONS,
} from '@/data/fictionData';

export interface WorldCalibration {
  radiusKm?: number;
  surfaceGravityG?: number;
  assumedDensityKgM3?: number;
  massEarth?: number;
  axisAU?: number;
  eccentricity?: number;
  periodDays?: number;
  coOrbital?: { referenceId: string; angleDeg: number };
  fixed?: true;
  orbitPlane?: { iDeg: number; omegaNodeDeg: number; argPeriDeg: number; meanAnomalyJ2000Deg: number };
  sources: FictionParameterSource[];
}

export interface FictionStarCalibration {
  massSolar?: number;
  radiusKm?: number;
  spect?: string;
  sources: FictionParameterSource[];
}

/**
 * Per-body and per-star calibrations live next to each work in
 * `src/data/fiction/<work>.json`; this module only exposes them.
 */
export const FICTION_WORLD_CALIBRATIONS = LOADED_WORLD_CALIBRATIONS as Record<string, WorldCalibration>;
export const FICTION_STAR_CALIBRATIONS = LOADED_STAR_CALIBRATIONS as Record<string, FictionStarCalibration>;

