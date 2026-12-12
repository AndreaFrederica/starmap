import type { ManeuverNodeSpec, ReferenceFrameId } from '@/types/astronomy';

export interface NBodyExperiment {
  destinationKey: string;
  parkingAltKm: number;
  horizonDays: number;
  nodes: ManeuverNodeSpec[];
  frame: ReferenceFrameId;
  zoomLy: number;
  zoomInstant: boolean;
}

export const NBODY_EXPERIMENTS: Record<'lunar' | 'mars' | 'jupiter', NBodyExperiment> = {
  lunar: {
    destinationKey: 'moon', parkingAltKm: 400, horizonDays: 14,
    frame: 'earth_moon_rotating', zoomLy: 0.00000012, zoomInstant: false,
    nodes: [
      { id: 'mn-l1', label: 'TLI 离轨', tDays: 0, progradeKmS: 3.12, normalKmS: 0, radialKmS: 0 },
      { id: 'mn-l2', label: 'LOI 捕获', tDays: 4.6, progradeKmS: -0.82, normalKmS: 0, radialKmS: 0 },
    ],
  },
  mars: {
    destinationKey: 'mars', parkingAltKm: 400, horizonDays: 365,
    frame: 'heliocentric_ecliptic', zoomLy: 0.000045, zoomInstant: true,
    nodes: [
      { id: 'mn-m1', label: 'TMI 注入', tDays: 0, progradeKmS: 3.68, normalKmS: 0, radialKmS: 0 },
      { id: 'mn-m2', label: '中途修正', tDays: 120, progradeKmS: 0.15, normalKmS: 0.1, radialKmS: 0 },
      { id: 'mn-m3', label: 'MOI 捕获', tDays: 258, progradeKmS: -1.65, normalKmS: 0, radialKmS: 0 },
    ],
  },
  jupiter: {
    destinationKey: 'jupiter', parkingAltKm: 400, horizonDays: 900,
    frame: 'heliocentric_ecliptic', zoomLy: 0.00012, zoomInstant: true,
    nodes: [
      { id: 'mn-j1', label: '高能注入', tDays: 0, progradeKmS: 6.3, normalKmS: 0, radialKmS: 0 },
      { id: 'mn-j2', label: '深空修正', tDays: 320, progradeKmS: 0.25, normalKmS: 0, radialKmS: 0.1 },
    ],
  },
};
