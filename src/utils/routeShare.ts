import type { ParkingOrientation, PropulsionMode, ReferenceFrameId } from '@/types/astronomy';

export interface ShareRouteState {
  originId: string;
  destId: string;
  waypoints: readonly { bodyId: string; refuelTons: number }[];
  mode: PropulsionMode;
  shipId: string;
  frame: ReferenceFrameId;
  frameOriginId: string;
  viewMode: '2d' | '3d';
  hohmannSpeedFactor: number;
  originOrbitAltKm: number;
  originOrbitEcc: number;
  originBurnAnomalyDeg: number;
  parkingOrientations: Record<'departure' | 'arrival', { manual: boolean; angles: ParkingOrientation }>;
  targetCaptureMode: 'auto' | 'circular' | 'elliptical' | 'aerobrake' | 'flyby';
  targetOrbitAltKm: number;
  targetOrbitEcc: number;
  arrivalParkingScale: number | undefined;
  customAccelG: number;
  coastSpeedKmS: number;
  customWarp: number;
  customHyperClass: number;
}

/** Encode the route state into the compact query used by share links. */
export function encodeRouteShare(state: ShareRouteState): URLSearchParams {
  const params = new URLSearchParams();
  params.set('from', state.originId);
  params.set('to', state.destId);
  for (const [index, stop] of state.waypoints.entries()) {
    params.append('via', stop.bodyId);
    if (stop.refuelTons > 0) params.set(`fuel${index}`, String(stop.refuelTons));
  }
  params.set('mode', state.mode);
  params.set('ship', state.shipId);
  params.set('frame', state.frame);
  if (state.frame === 'body_inertial') params.set('forig', state.frameOriginId);
  if (state.viewMode === '2d') params.set('view', '2d');
  if (state.mode === 'hohmann' && state.hohmannSpeedFactor > 1.02) params.set('spd', state.hohmannSpeedFactor.toFixed(1));
  if (state.mode !== 'nbody_maneuver') {
    if (state.originOrbitAltKm !== 200) params.set('oalt', String(state.originOrbitAltKm));
    if (state.originOrbitEcc > 0.01) params.set('oecc', state.originOrbitEcc.toFixed(2));
    if (state.originBurnAnomalyDeg > 0) params.set('onu', String(state.originBurnAnomalyDeg));
    for (const side of ['departure', 'arrival'] as const) {
      const orientation = state.parkingOrientations[side];
      if (orientation.manual) params.set(side === 'departure' ? 'oplane' : 'tplane', orientation.angles.join(','));
    }
    if (state.targetCaptureMode !== 'auto') params.set('cap', state.targetCaptureMode);
    if (state.targetCaptureMode !== 'flyby' && (state.targetCaptureMode !== 'auto' || state.arrivalParkingScale)) {
      params.set('talt', String(state.targetOrbitAltKm));
    }
    if (state.targetCaptureMode === 'elliptical') params.set('tecc', state.targetOrbitEcc.toFixed(2));
  }
  if (state.mode === 'constant_accel' || state.mode === 'accel_coast_decel') {
    params.set('acc', state.customAccelG.toFixed(2));
    if (state.mode === 'accel_coast_decel') params.set('coast', String(state.coastSpeedKmS));
  } else if (state.mode === 'warp') {
    params.set('warp', state.customWarp.toFixed(2));
  } else if (state.mode === 'hyperspace') {
    params.set('hyp', state.customHyperClass.toFixed(2));
  }
  return params;
}

export function routeShareUrl(params: URLSearchParams, location: Pick<Location, 'origin' | 'pathname' | 'hash'>): string {
  const base = `${location.origin}${location.pathname}`;
  return location.hash.startsWith('#/') ? `${base}#/?${params.toString()}` : `${base}?${params.toString()}`;
}

export function readRouteQuery(hash: string, search: string): string {
  const hashQIdx = hash.indexOf('?');
  return hashQIdx >= 0 ? hash.slice(hashQIdx + 1) : search.replace(/^\?/, '');
}
