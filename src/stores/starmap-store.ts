import { defineStore, acceptHMRUpdate } from 'pinia';
import type { ManeuverNodeSpec, PropulsionMode, ReferenceFrameId } from '@/types/astronomy';
import type { DepotRefuelMode } from '@/data/ships';

export const STARMAP_STORAGE_KEY = 'astronav_pinia_starmap_v1';

interface WaypointSetting {
  bodyId: string;
  refuelTons: number;
}

export interface StarMapSettingsState {
  referenceFrame: ReferenceFrameId;
  customFrameOriginId: string;
  viewMode: '3d' | '2d';
  starSizeScale: number;
  starBrightnessGain: number;
  starBrightnessBoost: boolean;
  planetScaleBoost: number;
  hdrEnabled: boolean;
  hdrBloomEnabled: boolean;
  hdrBloomStrength: number;
  ringBrightness: number;
  showGrid: boolean;
  showWormholes: boolean;
  showOrbits: boolean;
  showLabels: boolean;
  showRouteEndpoints: boolean;
  showSolarModels: boolean;
  showStarField: boolean;
  showGalaxyLayer: boolean;
  showObservationImages: boolean;
  showSkyBackground: boolean;
  panelCollapsed: boolean;
  showDetails: boolean;
  originId: string;
  destId: string;
  waypoints: WaypointSetting[];
  autoWaypoints: boolean;
  selectedShipId: string;
  propulsionMode: PropulsionMode;
  customAccelG: number;
  coastSpeedKmS: number;
  coastSpeedUnit: 'c' | 'km/s';
  customWarp: number;
  customHyperClass: number;
  includeGravityWells: boolean;
  enableGravityAssist: boolean;
  hohmannSpeedFactor: number;
  hohmannSamples: number;
  originOrbitAltKm: number;
  originOrbitEcc: number;
  originBurnAnomalyDeg: number;
  targetCaptureMode: 'auto' | 'circular' | 'elliptical' | 'aerobrake' | 'flyby';
  targetOrbitAltKm: number;
  targetOrbitEcc: number;
  depotRefuelMode: DepotRefuelMode;
  starshipPayloadTons: number;
  nbodyParkingAltKm: number;
  nbodyBurnPhaseDeg: number;
  nbodyHorizonDays: number;
  nbodyToleranceLog: number;
  nbodyStepLog: number;
  maneuverNodes: ManeuverNodeSpec[];
  activeManeuverNodeId: string;
  simSpeed: number;
  voiceEnabled: boolean;
  relativisticView: boolean;
  cockpitView: boolean;
  timeWarpSecPerSec: number;
  favoriteBodyIds: string[];
  commentAuthor: string;
}

function getDefaultState(): StarMapSettingsState {
  return {
    referenceFrame: 'heliocentric_ecliptic',
    customFrameOriginId: 'mars',
    viewMode: '3d',
    starSizeScale: 1.0,
    starBrightnessGain: 1.0,
    starBrightnessBoost: false,
    planetScaleBoost: 1,
    hdrEnabled: true,
    hdrBloomEnabled: false,
    hdrBloomStrength: 0.55,
    ringBrightness: 1,
    showGrid: true,
    showWormholes: false,
    showOrbits: true,
    showLabels: true,
    showRouteEndpoints: true,
    showSolarModels: true,
    showStarField: true,
    showGalaxyLayer: true,
    showObservationImages: true,
    showSkyBackground: true,
    panelCollapsed: false,
    showDetails: false,
    originId: 'earth',
    destId: 'mars',
    waypoints: [],
    autoWaypoints: true,
    selectedShipId: 'starship-v3',
    propulsionMode: 'hohmann',
    customAccelG: 0.9,
    coastSpeedKmS: 0,
    coastSpeedUnit: 'c',
    customWarp: 6.0,
    customHyperClass: 0.5,
    includeGravityWells: true,
    enableGravityAssist: true,
    hohmannSpeedFactor: 1.0,
    hohmannSamples: 384,
    originOrbitAltKm: 200,
    originOrbitEcc: 0,
    originBurnAnomalyDeg: 0,
    targetCaptureMode: 'auto',
    targetOrbitAltKm: 300,
    targetOrbitEcc: 0.7,
    depotRefuelMode: 'leo_depot',
    starshipPayloadTons: 100,
    nbodyParkingAltKm: 400,
    nbodyBurnPhaseDeg: 0,
    nbodyHorizonDays: 30,
    nbodyToleranceLog: 0,
    nbodyStepLog: 3.5,
    maneuverNodes: [
      { id: 'mn-1', label: '离轨', tDays: 0, progradeKmS: 3.12, normalKmS: 0, radialKmS: 0 },
      { id: 'mn-2', label: '修正', tDays: 4.5, progradeKmS: -0.65, normalKmS: 0, radialKmS: 0 },
    ],
    activeManeuverNodeId: 'mn-1',
    simSpeed: 1,
    voiceEnabled: true,
    relativisticView: true,
    cockpitView: false,
    timeWarpSecPerSec: 86400,
    favoriteBodyIds: [],
    commentAuthor: '',
  };
}

function loadHydratedState(): StarMapSettingsState {
  const defaults = getDefaultState();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(STARMAP_STORAGE_KEY);
    if (!raw) return defaults;
    const { waypointIds, ...parsed } = JSON.parse(raw) as Partial<StarMapSettingsState> & {
      waypointIds?: unknown[];
    };
    const waypoints = Array.isArray(parsed.waypoints)
      ? parsed.waypoints
      : Array.isArray(waypointIds)
        ? waypointIds.map((bodyId) => ({ bodyId, refuelTons: 0 }))
        : [];
    return {
      ...defaults,
      ...parsed,
      autoWaypoints: parsed.autoWaypoints !== false,
      coastSpeedUnit: parsed.coastSpeedUnit === 'km/s' ? 'km/s' : 'c',
      waypoints: waypoints.flatMap((stop) =>
        typeof stop?.bodyId === 'string' && stop.bodyId.length > 0
          ? [{ bodyId: stop.bodyId, refuelTons: Number.isFinite(stop.refuelTons) && stop.refuelTons > 0 ? stop.refuelTons : 0 }]
          : [],
      ),
      maneuverNodes:
        Array.isArray(parsed.maneuverNodes) && parsed.maneuverNodes.length > 0
          ? parsed.maneuverNodes
          : defaults.maneuverNodes,
    };
  } catch {
    return defaults;
  }
}

export const useStarMapStore = defineStore('starmap', {
  state: (): StarMapSettingsState => loadHydratedState(),

  actions: {
    persist() {
      if (typeof window === 'undefined') return;
      try {
        window.localStorage.setItem(STARMAP_STORAGE_KEY, JSON.stringify(this.$state));
      } catch {
        // Ignore storage quota errors
      }
    },

    resetAll() {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(STARMAP_STORAGE_KEY);
      }
      this.$patch(getDefaultState());
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useStarMapStore, import.meta.hot));
}
