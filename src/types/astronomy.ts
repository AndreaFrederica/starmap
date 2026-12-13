export type Vec3 = [number, number, number];

export interface FictionParameterSource {
  parameter: string;
  level: 'official' | 'game' | 'community' | 'estimate';
  source: string;
  detail: string;
}

export type BodyKind =
  | 'star'
  | 'gas_giant'
  | 'planet'
  | 'dwarf_planet'
  | 'moon'
  | 'asteroid'
  | 'ring'
  | 'station'
  | 'object';

export type BodyCategory =
  | 'solar_star'
  | 'planet'
  | 'moon'
  | 'dwarf_planet'
  | 'spacecraft_landmark'
  | 'nearby_star'
  | 'bright_star'
  | 'exoplanet_host'
  | 'exoplanet'
  | 'scifi_planet'
  | 'scifi_galaxy'
  | 'black_hole'
  | 'nebula'
  | 'galaxy'
  | 'star_cluster'
  | 'local_group'
  | 'wormhole';

export interface CelestialBody {
  id: string;
  name: string;
  zh: string;
  aliases?: readonly string[] | undefined;
  fiction?: { work: string; source: string; kind: 'system' | 'world' } | undefined;
  fictionParameters?: readonly FictionParameterSource[] | undefined;
  messier?: {
    number: number;
    type: string;
    imageUrl?: string;
    sourceUrl?: string;
    credit?: string;
    displayWidthLy?: number;
  };
  category: BodyCategory;
  /** Physical role, finer than category: star / gas giant / ring / station ... */
  kind?: BodyKind | undefined;
  note?: string | undefined;
  /** Position in ICRS Equatorial J2000 light-years relative to Sun */
  posLy: Vec3;
  /** Space velocity in km/s (ICRS J2000) */
  velKmS?: Vec3 | undefined;
  /** Distance from Sun in light-years */
  distLy: number;
  /** Apparent magnitude (for stars) */
  mag?: number | undefined;
  /** Spectral type (for stars) */
  spect?: string | undefined;
  /** Body mass in solar masses when convenient for stellar and orbital calculations. */
  massSolar?: number | undefined;
  /** Physical mass of the body, independent of the GM of its parent orbit. */
  massKg?: number | undefined;
  /** Physical radius and GM for bodies without their own orbit record. */
  radiusKm?: number | undefined;
  muKm3S2?: number | undefined;
  /** Dynamical reference point with no visible surface. */
  isBarycenter?: boolean;
  massSource?: 'catalog' | 'orbital-derived' | 'game-catalog' | 'spectral-estimate' | 'fictional-parameter' | undefined;
  /** B-V color index */
  ci?: number | undefined;
  /** Hex display color */
  color: string;
  /** Constellation abbreviation */
  con?: string | undefined;
  /** Featured in quick search / hotspots */
  featured?: boolean | undefined;
  /** Solar system orbital parameters (heliocentric, AU / deg) */
  orbit?: {
    parentId: string;
    /** A point fixed relative to its parent in the catalog frame. */
    fixed?: true;
    /** Semi-major axis in AU (or km if moon, converted to AU) */
    aAU: number;
    /** Eccentricity */
    e: number;
    /** Inclination to ecliptic (deg) */
    iDeg: number;
    /** Longitude of ascending node (deg) */
    omegaNodeDeg: number;
    /** Argument of periapsis (deg) */
    argPeriDeg: number;
    /** Mean anomaly at J2000 (deg) */
    meanAnomalyJ2000Deg: number;
    /** Orbital period in Julian years */
    periodYears: number;
    /** Body physical radius in km */
    radiusKm: number;
    /** Gravitational parameter GM in km^3/s^2 */
    muKm3S2: number;
    /** Typical low parking orbit altitude in km */
    parkingAltKm: number;
  };
}

export interface HygStarRaw {
  id: string;
  hip?: number;
  name: string;
  zh?: string;
  note?: string;
  con?: string;
  spect?: string;
  x: number;
  y: number;
  z: number;
  dist: number;
  mag: number;
  absmag?: number;
  ci: number;
  vx: number;
  vy: number;
  vz: number;
  featured?: boolean;
}

export type ReferenceFrameId =
  | 'heliocentric_ecliptic'
  | 'geocentric_equatorial'
  | 'body_inertial'
  | 'earth_moon_rotating'
  | 'sun_earth_rotating'
  | 'sun_mars_rotating'
  | 'galactocentric'
  | 'lsr'
  | 'ship_centered';

export interface ReferenceFrameInfo {
  id: ReferenceFrameId;
  name: string;
  zh: string;
  shortZh: string;
  description: string;
  originLabel: string;
  planeLabel: string;
}

export type PropulsionMode =
  | 'hohmann'
  | 'constant_accel'
  | 'accel_coast_decel'
  | 'nbody_maneuver'
  | 'warp'
  | 'jump'
  | 'hyperspace'
  | 'wormhole';

export type ShipEra = 'realistic' | 'hard_scifi' | 'space_opera';

export interface ShipSpec {
  id: string;
  name: string;
  zh: string;
  franchise: string;
  era: ShipEra;
  tagline: string;
  description: string;
  /** Dry mass in metric tons */
  dryMassTons: number;
  /** Propellant mass in metric tons */
  propellantMassTons: number;
  /** Effective exhaust velocity in km/s (for rocket equation; photon/astrophage ~ 299792.458 km/s) */
  exhaustVelKmS: number;
  /** Specific impulse Isp in seconds (ve / g0) */
  ispSec: number;
  /** Nominal sustained thrust acceleration in Earth g (9.80665 m/s^2) */
  cruiseAccelG: number;
  /** Max emergency acceleration in Earth g */
  maxAccelG: number;
  /** Equivalent vacuum thrust for the single-stage impulsive burn estimate. */
  thrustKN?: number;
  /** Maximum sublight cruise speed as fraction of c (e.g. 0.15 for 15% c, 0.0001 for ~30 km/s) */
  maxSublightBeta: number;
  /** Supported propulsion modes */
  supportedModes: PropulsionMode[];
  /** Default preferred mode for this ship */
  defaultMode: PropulsionMode;
  /** Star Trek TNG Warp factor (if warp capable) */
  cruiseWarp?: number;
  maxWarp?: number;
  engines?: Array<
    | { mode: 'jump'; name: string; rangeLy: number; chargeDays: number; cooldownDays: number }
    | { mode: 'warp'; name: string; rangeLy: number }
  >;
  /** Fixed apparent cruise speed for fictional curvature propulsion, in multiples of c. */
  curvatureSpeedC?: number;
  /** Star Wars Hyperdrive class (lower is faster, e.g. 0.5 = Millennium Falcon) */
  hyperdriveClass?: number;
  /** Whether ship can traverse wormholes safely */
  wormholeCapable: boolean;
  /** Optional SpaceX-style Orbital Propellant Depot refueling profile */
  orbitalDepot?: {
    defaultPayloadTons: number;
    maxPayloadTons: number;
    unrefueledPropTons: number;
    heeoBonusDvKmS: number;
    tankerFlightsLeo: number;
  };
  /** Optional expendable high-energy upper / kick stage carried inside the payload bay (exact 2-stage Tsiolkovsky) */
  kickStage?: {
    name: string;
    dryMassTons: number;
    propellantMassTons: number;
    exhaustVelKmS: number;
    ispSec: number;
  };
  /** Visual accent color */
  accentColor: string;
  /** Icon badge */
  badge: string;
}

export interface WormholeLink {
  kind?: 'wormhole' | 'hyperlane';
  id: string;
  name: string;
  zh: string;
  fromId: string;
  toId: string;
  transitSeconds: number;
  throatRadiusKm: number;
  note: string;
}

export interface ManeuverNodeSpec {
  id: string;
  label: string;
  /** Time offset from launch epoch (days) */
  tDays: number;
  progradeKmS: number;
  normalKmS: number;
  radialKmS: number;
}

export interface ManeuverMarker3D {
  id: string;
  index: number;
  label: string;
  deltaVKmS: number;
  tSec: number;
  posLy: Vec3;
}

export interface RouteSegment {
  label: string;
  detail: string;
  distanceLy: number;
  distanceKm: number;
  deltaVKmS: number;
  coordTimeSec: number;
  /** Exact integer milliseconds for this segment duration. */
  coordTimeMsBigInt?: bigint;
  properTimeSec: number;
  kind: 'burn' | 'coast' | 'flip' | 'warp' | 'hyperspace' | 'wormhole';
}

export interface LocalOrbitConic {
  bodyId: string;
  bodyZh: string;
  bodyRadiusKm: number;
  muKm3S2: number;
  periAltKm: number;
  ecc: number;
  vInfKmS: number;
  burnDvKmS: number;
  isFlyby: boolean;
  isDeparture: boolean;
  periAngleRad: number;
  /** ICRS radial and tangential unit vectors at periapsis. */
  basis?: [radial: Vec3, tangential: Vec3];
  /** Endpoint context for a propulsion model without a local insertion solution. */
  reference?: boolean;
  osculating?: boolean;
  transferArcKm?: Vec3[];
  epochOffsetSec?: number;
  centerLy?: Vec3;
  /** True anomaly (deg) on departure orbit where transfer burn occurs (0 = Pe, 180 = Ap) */
  burnAnomalyDeg?: number;
}

export type ParkingOrientation = [inclinationDeg: number, ascendingNodeDeg: number, periapsisDeg: number, anomalyDeg: number];

export interface RoutePlan {
  id: string;
  title: string;
  subtitle: string;
  mode: PropulsionMode;
  /** Epoch corresponding to zero seconds in the trajectory samples. */
  launchEpochMs?: number;
  /** Exact launch epoch in integer milliseconds for long-duration routes. */
  launchEpochMsBigInt?: bigint;
  /** Exact coordinate duration in integer milliseconds for long-duration routes. */
  coordTimeMsBigInt?: bigint;
  /** Exact arrival epoch in integer milliseconds for long-duration routes. */
  arrivalEpochMsBigInt?: bigint;
  /** Recorded spacecraft ephemeris displayed for historical playback. */
  historical?: boolean;
  encounterOrbits?: LocalOrbitConic[];
  /** Body relative to which speeds on a Lambert transfer are measured. */
  speedReferenceBodyId?: string;
  autoWaypoints?: CelestialBody[];
  legs?: Array<{
    origin: CelestialBody;
    destination: CelestialBody;
    startSec: number;
    endSec: number;
    firstStep: number;
    stepCount: number;
    speedReferenceBodyId?: string;
  }>;
  itineraryFuel?: {
    suppliedTons: number;
    arrivalTons: number | null;
    stops: Array<{
      waypointIndex: number;
      bodyName: string;
      availableTons: number;
      receivedTons: number;
      departureTons: number;
    }>;
  };
  origin: CelestialBody;
  destination: CelestialBody;
  ship: ShipSpec;
  /** Straight-line Euclidean distance in light-years */
  directDistanceLy: number;
  /** Actual trajectory arc length in light-years */
  pathDistanceLy: number;
  /** Required delta-v in km/s (for constant_accel this is relativistic rapidity delta-v a*tau) */
  requiredDeltaVKmS: number;
  /** Ship's available delta-v in km/s */
  shipDeltaVKmS: number;
  /** Ratio required / available */
  deltaVUtilization: number;
  /** Whether the selected ship has sufficient delta-v & drive capability */
  feasible: boolean;
  feasibilityNote: string;
  /** Propellant mass needed (tons) for this route */
  propellantNeededTons: number;
  /** Single-stage sublight mass budget, with the minimum loaded mass calculated backward from dry arrival. */
  sublightMass?: {
    dryTons: number;
    loadedPropellantTons: number;
    departureTons: number;
    minimumDepartureTons: number;
    arrivalPropellantTons: number;
    burns: Array<{ stepIndex: number; minimumPropellantTons: number }>;
  };
  /** Coordinate (Earth/observer) travel time in seconds */
  coordTimeSec: number;
  /** Ship proper time in seconds */
  properTimeSec: number;
  /** Peak velocity in km/s */
  peakVelKmS: number;
  /** Peak velocity as fraction of c (can exceed 1 for FTL apparent speed) */
  peakBeta: number;
  /** Peak Lorentz gamma (>= 1 for relativistic sublight, 1 for warp/hyperspace) */
  peakGamma: number;
  /** Acceleration used in g (for constant_accel) */
  accelUsedG?: number;
  /** Warp factor used (for warp) */
  warpFactorUsed?: number;
  /** Hohmann specific telemetry */
  hohmannInfo?: {
    departureBurnKmS: number;
    arrivalBurnKmS: number;
    planeChangeKmS: number;
    semiMajorAxisAU: number;
    phaseAngleDeg: number;
    synodicPeriodDays: number;
  };
  arrivalFlyby?: boolean;
  /** 3D sample points along trajectory in ICRS J2000 light-years */
  pointsLy: Vec3[];
  /** Coordinate time offset (seconds from departure) for each sample point — enables KSP Principia rotating-frame trajectory plotting! */
  pointTimesSec: number[];
  /** Exact absolute epoch in integer milliseconds for each sample point. */
  pointEpochMsBigInt?: bigint[];
  /** Physical instantaneous orbital speed (km/s) at each sample point (strictly obeys energy conservation!) */
  pointSpeedsKmS?: number[];
  pointVelocitiesKmS?: Vec3[];
  /** Optional midpoint index (e.g. flip-and-burn turnover or wormhole entry) */
  highlightIndex?: number;
  highlightLabel?: string;
  /** 3D maneuver node markers for multi-node N-body flight plans */
  maneuverMarkers?: ManeuverMarker3D[];
  /** Optional KSP-style local patched-conic departure & arrival orbit specs (for zoomed-in Pe/Ap & hyperbola rendering) */
  patchedConics?: {
    departure?: LocalOrbitConic;
    arrival?: LocalOrbitConic;
  };
  /** Turn-by-turn navigation steps */
  steps: RouteSegment[];
  /** Route color on 3D map */
  color: string;
  /** Warnings or physics insights */
  notes: string[];
}
