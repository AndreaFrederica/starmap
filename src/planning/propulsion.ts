import type {
  CelestialBody,
  LocalOrbitConic,
  ParkingOrientation,
  PropulsionMode,
  RoutePlan,
  RouteSegment,
  ShipSpec,
  Vec3,
  WormholeLink,
} from '@/types/astronomy';
import {
  AU_IN_KM,
  AU_IN_LY,
  eclipticToEquatorial,
  LY_IN_KM,
  isSolarSystemEphemerisBody,
  MU_SUN_KM3_S2,
} from '@/data/solarSystem';
import { C_KM_S, computeShipDeltaVKmS, G0_KM_S2, HAIL_MARY_CONSTANT_ACCEL } from '@/data/ships';
import { formatSpeed } from '@/physics/format';
import { estimateStellarMassSolar } from '@/data/stellarParameters';
import { catalogStateAt, createEphemeris, type EphemerisOptions } from '@/physics/ephemeris';

const MAX_DATE_EPOCH_MS = 8_640_000_000_000_000n;
function epochMsWithinDateRange(baseMs: number, offsetSec: number): number | undefined {
  if (!Number.isFinite(baseMs) || !Number.isFinite(offsetSec)) return;
  const base = BigInt(Math.trunc(baseMs));
  const offset = BigInt(Math.trunc(offsetSec * 1000));
  const epoch = base + offset;
  if (epoch < -MAX_DATE_EPOCH_MS || epoch > MAX_DATE_EPOCH_MS) return;
  return Number(epoch);
}

import { bodyAncestry, bodyGravity } from './system';
import { add, cross, dot, norm, propagateKepler, scale, subtract, type OrbitalState } from '@/physics/orbits';
import { sampleTransferArc, transferCandidates, type TransferArc } from '@/physics/transfer';
import { sampleSublightBurn, solveSublightFlight } from '@/physics/sublight';
import { computeNBodyManeuverRoute, type NBodyManeuverParams } from './nbody';
import { findGravityAssists } from './gravityAssist';
import { findRangeWaypoints, rangeLimitedEngine } from './rangeRouting';
import { parkingBasis, parkingStateOnBasis, propagateLocalEncounter } from '@/physics/localEncounter';
import { addSecondsToEpochMsBigInt, secondsToMillisecondsBigInt, toEpochMsBigInt } from '@/physics/epoch';

const SEC_PER_YEAR = 365.25 * 86400;

export type TargetCaptureMode = 'auto' | 'circular' | 'elliptical' | 'aerobrake' | 'flyby';

export interface PlanOptions {
  autoWaypoints?: boolean;
  repeatJump?: boolean;
  ephemerisReferenceMs?: number;
  ephemeris?: EphemerisOptions;
  waypointOrbit?: LocalOrbitConic;
  bodyLookup?: ReadonlyMap<string, CelestialBody>;
  /** Internal guard for a second automatic geometry solve. */
  cruiseDepartureRetry?: boolean;
  /** Try the alternate zero-revolution Lambert branch if the cheaper seed does not patch. */
  alternateLambertBranch?: boolean;
  departureOrientation?: ParkingOrientation;
  arrivalOrientation?: ParkingOrientation;
  /** Use fewer coast samples when only the launch-window budget is needed. */
  transferSampleCount?: number;
  /** Override acceleration in g for sublight powered routes */
  accelG?: number;
  /** Requested coast speed in km/s. Zero or omitted uses the available Δv budget. */
  coastSpeedKmS?: number;
  /** Override warp factor for warp mode */
  warpFactor?: number;
  /** Override hyperdrive class for hyperspace mode */
  hyperdriveClass?: number;
  /** Include parking-orbit departure/capture burns in Hohmann Δv */
  includeGravityWells?: boolean;
  /** Override available ship Δv (e.g. from Orbital Propellant Depot refueling & payload) */
  shipDeltaVOverrideKmS?: number;
  /** Available fuel at each intermediate stop, in itinerary order. */
  waypointRefuelTons?: readonly number[];
  /** Retained payload aboard a single-stage ship. */
  refuelPayloadTons?: number;
  /** Launch epoch timestamp (ms) so transfer curves intercept destination at arrival epoch t0 + t_transfer */
  launchEpochMs?: number;
  /** Enable automatic Gravity Assist (Slingshot) multi-leg trajectory optimizer for Solar System transfers */
  enableGravityAssist?: boolean;
  /** Fast Hohmann / High-Energy Transfer speedup factor (1.0 = classic minimum-energy Hohmann, >1.0 = faster Lambert/hyperbolic transfer at higher Δv) */
  hohmannSpeedFactor?: number;
  /** Departure parking orbit periapsis altitude above surface/cloud-tops in km (0 or undefined = body default) */
  originOrbitAltKm?: number;
  /** Departure parking orbit eccentricity (0..0.85; e.g. 0 = LEO circular, 0.7 = HEEO) */
  originOrbitEcc?: number;
  /** True anomaly (deg, 0..180) on departure parking orbit where departure burn occurs (0 = Pe max Oberth, 180 = Ap) */
  originBurnAnomalyDeg?: number;
  /** Target capture orbit mode at destination */
  targetCaptureMode?: TargetCaptureMode;
  /** Target capture periapsis altitude above surface/cloud-tops in km (0 or undefined = body default) */
  targetOrbitAltKm?: number;
  /** Target capture orbit eccentricity (0..0.95) used when targetCaptureMode === 'elliptical' */
  targetOrbitEcc?: number;
  /** Manual KSP Maneuver Node parameters for nbody_maneuver mode */
  nbodyParams?: Omit<NBodyManeuverParams, 'launchEpochMs' | 'shipDeltaVOverrideKmS'>;
}

export function distanceLy(a: Vec3, b: Vec3): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function sampleLine(a: Vec3, b: Vec3, segments = 48): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i <= segments; i++) {
    pts.push(lerpVec3(a, b, i / segments));
  }
  return pts;
}

function sampleLinearTimes(count: number, totalSec: number): number[] {
  const out: number[] = [];
  const denom = Math.max(1, count - 1);
  for (let i = 0; i < count; i++) {
    out.push((i / denom) * totalSec);
  }
  return out;
}

/**
 * Propellant mass needed (tons) for a given Δv (km/s) given ship dry mass & ve.
 * m_prop = m_dry * (exp(Δv / ve) - 1)
 */
function computePropellantNeededTons(ship: ShipSpec, deltaVKmS: number): number {
  const exponent = deltaVKmS / Math.max(0.1, ship.exhaustVelKmS);
  return ship.dryMassTons * Math.expm1(exponent);
}

function computeSublightMass(
  ship: ShipSpec,
  steps: readonly RouteSegment[],
  totalDv: number,
  budget: number,
): NonNullable<RoutePlan['sublightMass']> | undefined {
  if (ship.kickStage || ship.orbitalDepot || budget !== computeShipDeltaVKmS(ship)) return;

  // Reserve all downstream burns before determining the earlier burns' required mass.
  const burns: NonNullable<RoutePlan['sublightMass']>['burns'] = [];
  let endMass = ship.dryMassTons;
  for (let index = steps.length - 1; index >= 0; index--) {
    const step = steps[index]!;
    if (step.kind !== 'burn' || step.deltaVKmS <= 0) continue;
    const propellant = endMass * Math.expm1(step.deltaVKmS / ship.exhaustVelKmS);
    burns.push({ stepIndex: index, minimumPropellantTons: propellant });
    endMass += propellant;
  }
  return {
    dryTons: ship.dryMassTons,
    loadedPropellantTons: ship.propellantMassTons,
    departureTons: ship.dryMassTons + ship.propellantMassTons,
    minimumDepartureTons: endMass,
    arrivalPropellantTons:
      totalDv <= budget
        ? ship.dryMassTons * Math.expm1((budget - totalDv) / ship.exhaustVelKmS)
        : 0,
    burns: burns.reverse(),
  };
}

/**
 * Star Trek TNG Warp Scale (Okuda formula):
 * w <= 9: v/c = w^(10/3)
 * 9 < w < 10: smooth asymptotic climb matching TNG Technical Manual (w=9.6 -> ~1909c, w=9.9 -> ~3053c)
 */
export function warpFactorToSpeedC(warp: number): number {
  const w = Math.max(1, Math.min(9.99, warp));
  if (w <= 9) {
    return Math.pow(w, 10 / 3);
  }
  const base = Math.pow(9, 10 / 3); // ~1516.38 c
  const extra = Math.pow(w - 9, 1.35) / Math.pow(10 - w, 1.15);
  return base + extra * 520;
}

const GAS_GIANT_IDS = new Set(['jupiter', 'saturn', 'uranus', 'neptune']);

function minimumParkingAltitudeKm(body: CelestialBody) {
  return body.fiction?.work === '星际拓荒' ? 0.001 : 5;
}

/**
 * Helper: exact orbital radius r(ν), speed v_park(ν), and cos(flight-path angle γ) at true anomaly ν on an elliptical parking orbit.
 */
function getParkingOrbitStateAtAnomaly(
  muKm3S2: number,
  rPeriKm: number,
  ecc: number,
  nuRad: number,
): { rKm: number; vParkKmS: number; cosGamma: number } {
  const e = Math.max(0, Math.min(0.88, ecc));
  const pKm = rPeriKm * (1 + e);
  const denom = Math.max(0.08, 1 + e * Math.cos(nuRad));
  const rKm = pKm / denom;
  const vSq = Math.max(0, muKm3S2 * (2 / rKm - (1 - e) / rPeriKm));
  const vParkKmS = Math.sqrt(vSq);
  // Flight-path angle tan(γ) = e*sin(ν) / (1 + e*cos(ν)) -> cos(γ) = (1 + e*cos(ν)) / sqrt(1 + e^2 + 2e*cos(ν))
  const cosGamma = denom / Math.sqrt(Math.max(1e-6, 1 + e * e + 2 * e * Math.cos(nuRad)));
  return { rKm, vParkKmS, cosGamma };
}

/**
 * Exact Oberth departure burn from any true anomaly ν (0=Pe, 180=Ap) on a circular or elliptical parking orbit around `body`.
 */
function computeOberthDepartureBurnKmS(
  body: CelestialBody,
  vInfKmS: number,
  options?: Pick<PlanOptions, 'originOrbitAltKm' | 'originOrbitEcc' | 'originBurnAnomalyDeg'>,
): number {
  const orb = body.orbit;
  if (!orb || orb.muKm3S2 <= 0) return vInfKmS;
  const altKm =
    options?.originOrbitAltKm !== undefined && options.originOrbitAltKm > 0
      ? options.originOrbitAltKm
      : orb.parkingAltKm;
  const ecc = Math.max(0, Math.min(0.88, options?.originOrbitEcc ?? 0));
  const nuRad = ((options?.originBurnAnomalyDeg ?? 0) * Math.PI) / 180;
  const rPeri = orb.radiusKm + Math.max(minimumParkingAltitudeKm(body), altKm);
  const { rKm, vParkKmS, cosGamma } = getParkingOrbitStateAtAnomaly(orb.muKm3S2, rPeri, ecc, nuRad);
  const vHyp = Math.sqrt(vInfKmS * vInfKmS + (2 * orb.muKm3S2) / rKm);
  return Math.sqrt(Math.max(0, vParkKmS * vParkKmS + vHyp * vHyp - 2 * vParkKmS * vHyp * cosGamma));
}

function computeOberthCaptureBurnKmS(
  body: CelestialBody,
  vInfKmS: number,
  options?: Pick<PlanOptions, 'targetCaptureMode' | 'targetOrbitAltKm' | 'targetOrbitEcc'>,
): number {
  const mode = options?.targetCaptureMode ?? 'auto';
  if (mode === 'flyby') return 0;

  const orb = body.orbit;
  if (!orb || orb.muKm3S2 <= 0) return vInfKmS;
  const altKm =
    options?.targetOrbitAltKm !== undefined && options.targetOrbitAltKm > 0
      ? options.targetOrbitAltKm
      : orb.parkingAltKm;
  const rPark = orb.radiusKm + Math.max(minimumParkingAltitudeKm(body), altKm);
  const vHyp = Math.sqrt(vInfKmS * vInfKmS + (2 * orb.muKm3S2) / rPark);

  let targetEcc = 0;
  if (mode === 'elliptical') {
    targetEcc = Math.max(0, Math.min(0.95, options?.targetOrbitEcc ?? 0.65));
  } else if (mode === 'auto') {
    targetEcc = GAS_GIANT_IDS.has(body.id) ? 0.85 : 0;
  }
  const vTargetPeri = Math.sqrt((orb.muKm3S2 * (1 + targetEcc)) / rPark);
  const rawDv = Math.abs(vHyp - vTargetPeri);

  return rawDv;
}

function endpointOrbit(body: CelestialBody, departure: boolean, options: PlanOptions): LocalOrbitConic | undefined {
  const orbit = body.orbit;
  const isSun = body.id === 'sol';
  const stellar = ['nearby_star', 'bright_star', 'exoplanet_host'].includes(body.category);
  const massSolar = body.massSolar ??
    (stellar ? estimateStellarMassSolar(body.spect, body.ci) : 0);
  const muKm3S2 = body.muKm3S2 ?? orbit?.muKm3S2 ?? MU_SUN_KM3_S2 * (isSun ? 1 : massSolar);
  const bodyRadiusKm = body.radiusKm ?? orbit?.radiusKm ?? 696340 * (isSun ? 1 : massSolar ** 0.8);
  if (muKm3S2 <= 0 || bodyRadiusKm <= 0) return;
  if (departure && options.waypointOrbit?.bodyId === body.id) {
    const { bodyId, bodyZh, bodyRadiusKm, muKm3S2, periAltKm, ecc, periAngleRad, basis, burnAnomalyDeg } = options.waypointOrbit;
    return { bodyId, bodyZh, bodyRadiusKm, muKm3S2, periAltKm, ecc, periAngleRad,
      ...(basis && { basis }), ...(burnAnomalyDeg !== undefined && { burnAnomalyDeg }), isDeparture: true, isFlyby: false, vInfKmS: 0, burnDvKmS: 0 };
  }
  const mode = options.targetCaptureMode ?? 'auto';
  const alt = departure ? options.originOrbitAltKm : options.targetOrbitAltKm;
  return {
    bodyId: body.id, bodyZh: body.zh, bodyRadiusKm, muKm3S2,
    periAltKm: Math.max(minimumParkingAltitudeKm(body),
      alt && alt > 0 ? alt : orbit?.parkingAltKm ?? bodyRadiusKm * 0.5),
    ecc: departure ? Math.max(0, Math.min(0.88, options.originOrbitEcc ?? 0)) :
      mode === 'elliptical' ? Math.max(0, Math.min(0.95, options.targetOrbitEcc ?? 0.65)) :
        mode === 'auto' && GAS_GIANT_IDS.has(body.id) ? 0.85 : 0,
    isDeparture: departure, isFlyby: !departure && mode === 'flyby',
    vInfKmS: 0, burnDvKmS: 0, periAngleRad: 0,
    burnAnomalyDeg: (departure ? options.departureOrientation : options.arrivalOrientation)?.[3] ??
      (departure ? options.originBurnAnomalyDeg ?? 0 : 0),
  };
}

function specifiedParkingState(spec: LocalOrbitConic, orientation: ParkingOrientation): OrbitalState {
  spec.basis = parkingBasis(orientation);
  return parkingStateOnBasis(spec, orientation[3] * Math.PI / 180);
}

function cruiseEndpoint(body: CelestialBody, departure: boolean, options: PlanOptions, toward?: Vec3) {
  const spec = endpointOrbit(body, departure, options);
  if (!spec) return;
  const orientation = departure ? options.departureOrientation : options.arrivalOrientation;
  if (!spec.basis && (!orientation || spec.isFlyby) && toward && norm(toward) > 0) {
    const radial = scale(toward, 1 / norm(toward));
    let tangent = cross(eclipticToEquatorial([0, 0, 1]), radial);
    if (norm(tangent) < 1e-8) tangent = cross([1, 0, 0], radial);
    tangent = scale(tangent, 1 / norm(tangent));
    const anomaly = (spec.burnAnomalyDeg ?? 0) * Math.PI / 180;
    spec.basis = [
      add(scale(radial, Math.cos(anomaly)), scale(tangent, -Math.sin(anomaly))),
      add(scale(radial, Math.sin(anomaly)), scale(tangent, Math.cos(anomaly))),
    ];
  }
  const state = spec.basis ? parkingStateOnBasis(spec) :
    specifiedParkingState(spec, orientation && !spec.isFlyby ? orientation : [0, 0, 0, spec.burnAnomalyDeg ?? 0]);
  return { spec, state };
}

// Recover a local escape state from a fixed position and the outgoing asymptote.
// Arrival uses the same solution with time and velocity reversed.
function fixedEndpointTransfer(spec: LocalOrbitConic, park: OrbitalState, excess: Vec3): OrbitalState | undefined {
  const directionSign = spec.isDeparture ? 1 : -1;
  const vInf = norm(excess);
  if (vInf < 1e-8) return;
  const radius = norm(park.positionKm);
  const radial = scale(park.positionKm, 1 / radius);
  const direction = scale(excess, directionSign / vInf);
  const cosine = Math.max(-1, Math.min(1, dot(radial, direction)));
  let transverse = subtract(direction, scale(radial, cosine));
  const sine = norm(transverse);
  if (sine < 1e-10) transverse = cross(cross(park.positionKm, park.velocityKmS), radial);
  const tangent = scale(transverse, 1 / norm(transverse));
  const potential = spec.muKm3S2 / radius;
  const vt = (vInf * sine + Math.sqrt((vInf * sine) ** 2 + 4 * potential * (1 - cosine))) / 2;
  const vr = vt > 1e-10 ? vInf * cosine + potential * sine / vt : Math.sqrt(vInf ** 2 + 2 * potential);
  const e = Math.hypot(1 - vt ** 2 / potential, vr * vt / potential);
  if (vr < 0 && (radius * vt) ** 2 / (spec.muKm3S2 * (1 + e)) <= spec.bodyRadiusKm) return;
  return { positionKm: park.positionKm, velocityKmS: scale(add(scale(radial, vr), scale(tangent, vt)), directionSign) };
}

function orientEndpointOrbit(spec: LocalOrbitConic, state: OrbitalState, arcState: OrbitalState, sharesCenter: boolean) {
  const normal = sharesCenter ? cross(state.positionKm, state.velocityKmS) :
    cross(arcState.positionKm, arcState.velocityKmS);
  if (sharesCenter) {
    const radial = scale(state.positionKm, 1 / norm(state.positionKm));
    const tangent = cross(scale(normal, 1 / norm(normal)), radial);
    const anomaly = ((spec.burnAnomalyDeg ?? 0) * Math.PI) / 180;
    spec.basis = [
      add(scale(radial, Math.cos(anomaly)), scale(tangent, -Math.sin(anomaly))),
      add(scale(radial, Math.sin(anomaly)), scale(tangent, Math.cos(anomaly))),
    ];
    return;
  }
  const excess = subtract(arcState.velocityKmS, state.velocityKmS);
  spec.vInfKmS = norm(excess);
  if (spec.vInfKmS < 1e-8) return;
  const direction = scale(excess, 1 / spec.vInfKmS);
  let side = cross(normal, direction);
  if (norm(side) < 1e-8) side = cross(eclipticToEquatorial([0, 0, 1]), direction);
  if (norm(side) < 1e-8) side = cross([1, 0, 0], direction);
  side = scale(side, 1 / norm(side));
  const anomaly = ((spec.burnAnomalyDeg ?? 0) * Math.PI) / 180;
  const rPeri = spec.bodyRadiusKm + spec.periAltKm;
  const rBurn = rPeri * (1 + spec.ecc) / (1 + spec.ecc * Math.cos(anomaly));
  const e = 1 + rBurn * spec.vInfKmS ** 2 / spec.muKm3S2;
  const angle = (spec.isDeparture ? -1 : 1) * Math.asin(1 / e) - anomaly;
  spec.basis = [
    add(scale(direction, Math.sin(angle)), scale(side, -Math.cos(angle))),
    add(scale(direction, Math.cos(angle)), scale(side, Math.sin(angle))),
  ];
}

export const MAX_HOHMANN_SPEED_FACTOR = 20;

export function computeHohmannRoute(
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  options: PlanOptions = {},
  allBodies: CelestialBody[] = [],
): RoutePlan {
  const shipDv = options.shipDeltaVOverrideKmS ?? computeShipDeltaVKmS(ship);
  const launchMs = options.launchEpochMs ?? Date.now();
  const requestedFactor = options.hohmannSpeedFactor ?? 1;
  const factor = Number.isFinite(requestedFactor)
    ? Math.max(1, Math.min(MAX_HOHMANN_SPEED_FACTOR, requestedFactor))
    : 1;
  const notes: string[] = [];
  const base = {
    id: `hohmann-${origin.id}-${destination.id}`,
    mode: 'hohmann' as const,
    origin,
    destination,
    ship,
    directDistanceLy: distanceLy(origin.posLy, destination.posLy),
    shipDeltaVKmS: shipDv,
    peakGamma: 1,
    color: '#38bdf8',
    notes,
  };
  const unavailable = (reason: string): RoutePlan => ({
    ...base,
    title: '没有可用的轨道转移解',
    subtitle: reason,
    pathDistanceLy: 0,
    requiredDeltaVKmS: 0,
    deltaVUtilization: 0,
    feasible: false,
    feasibilityNote: reason,
    propellantNeededTons: 0,
    coordTimeSec: 0,
    properTimeSec: 0,
    peakVelKmS: 0,
    peakBeta: 0,
    pointsLy: [],
    pointTimesSec: [],
    steps: [],
  });
  if (origin.orbit?.fixed || destination.orbit?.fixed) {
    return unavailable('该目标采用固定地标位置，缺少可供霍曼转移的轨道状态。');
  }
  const lookup = options.bodyLookup ?? new Map([...allBodies, origin, destination].map((body) => [body.id, body]));
  if (origin.id === destination.id) return unavailable('轨道转移需要不同的起点与终点。');
  const originChain = bodyAncestry(origin, lookup);
  const destinationChain = bodyAncestry(destination, lookup);
  if (!originChain || !destinationChain) return unavailable('星历缺少母体，或母体关系存在循环。');
  const center = originChain.find((body) => destinationChain.some(({ id }) => id === body.id));
  if (center?.isBarycenter && allBodies.filter(body => body.orbit?.parentId === center.id &&
    ['solar_star', 'nearby_star', 'bright_star', 'exoplanet_host'].includes(body.category)).length > 1) {
    return unavailable('共同中心是多恒星质心，单中心转移近似不适用，请使用多体推演。');
  }
  if (!center) return unavailable('起点和终点不共享引力中心。请选择跨恒星系推进模式。');
  const departure = endpointOrbit(origin, true, options);
  const arrival = endpointOrbit(destination, false, options);
  if (!departure || !arrival) return unavailable('起点或终点缺少停泊轨道所需的质量和半径。');
  const centerId = center.id;
  const centerGravity = bodyGravity(center);
  const mu = centerGravity.muKm3S2;
  const centerRadiusKm = center.isBarycenter ? 0 : centerGravity.radiusKm;
  if (!(mu > 0) || (!center.isBarycenter && !(centerRadiusKm > 0))) return unavailable('缺少中心天体质量或半径。');
  const referenceMs = options.ephemerisReferenceMs ?? launchMs;
  const ephemeris = createEphemeris(lookup, referenceMs, options.ephemeris);
  const centerAt = (epoch: number) => ephemeris.requireState(center, epoch);
  const relativeAt = (body: CelestialBody, epoch: number) => ephemeris.requireState(body, epoch, center);

  const captureMode = options.targetCaptureMode ?? 'auto';
  const parkingRadius = (leaving: boolean) => centerRadiusKm + (leaving ? departure : arrival).periAltKm;
  const nominalRadius = (body: CelestialBody, departure: boolean) => {
    if (body.id === centerId) return parkingRadius(departure);
    return body.orbit?.parentId === centerId
      ? body.orbit.aAU * AU_IN_KM
      : norm(relativeAt(body, launchMs).positionKm);
  };
  const referenceAxis = (nominalRadius(origin, true) + nominalRadius(destination, false)) / 2;
  const halfPeriodSec = Math.PI * Math.sqrt(referenceAxis ** 3 / mu);
  // Nearby systems occupy a short arc of the Galactic orbit. A half-revolution
  // benchmark would send the spacecraft around the Galaxy over ~100 Myr.
  const durationSec = halfPeriodSec / factor;
  const arrivalMs = launchMs + durationSec * 1000;
  if (!Number.isFinite(arrivalMs) || Math.abs(arrivalMs) > 8.64e15) return unavailable('估算抵达时间超出星历日期范围。');
  const bodyStart = relativeAt(origin, launchMs);
  const bodyEnd = relativeAt(destination, arrivalMs);
  const atDepartureCenter = origin.id === centerId;
  const atArrivalCenter = destination.id === centerId;
  const fixedStart = departure?.basis ? parkingStateOnBasis(departure) : departure && options.departureOrientation
    ? specifiedParkingState(departure, options.departureOrientation) : undefined;
  const fixedEnd = arrival && !arrival.isFlyby && options.arrivalOrientation
    ? specifiedParkingState(arrival, options.arrivalOrientation) : undefined;

  const parkingState = (other: OrbitalState, phase: number, departure: boolean): OrbitalState => {
    const radial = scale(other.positionKm, 1 / norm(other.positionKm));
    const normal = cross(other.positionKm, other.velocityKmS);
    const tangent = scale(cross(normal, radial), 1 / norm(normal));
    const direction = add(scale(radial, Math.cos(phase)), scale(tangent, Math.sin(phase)));
    const perpendicular = add(scale(radial, -Math.sin(phase)), scale(tangent, Math.cos(phase)));
    const eccentricity = Math.max(
      0,
      Math.min(
        0.88,
        departure
          ? (options.originOrbitEcc ?? 0)
          : captureMode === 'elliptical'
            ? (options.targetOrbitEcc ?? 0.65)
            : 0,
      ),
    );
    const anomaly = departure ? ((options.originBurnAnomalyDeg ?? 0) * Math.PI) / 180 : 0;
    const pKm = parkingRadius(departure) * (1 + eccentricity);
    return {
      positionKm: scale(direction, pKm / (1 + eccentricity * Math.cos(anomaly))),
      velocityKmS: scale(
        add(
          scale(direction, eccentricity * Math.sin(anomaly)),
          scale(perpendicular, 1 + eccentricity * Math.cos(anomaly)),
        ),
        Math.sqrt(mu / pKm),
      ),
    };
  };

  const burns = (arc: TransferArc, start: OrbitalState, end: OrbitalState, outgoing = arc) => {
    const entryVector = subtract(arc.start.velocityKmS, start.velocityKmS);
    const exitVector = subtract(outgoing.end.velocityKmS, end.velocityKmS);
    const departureExcess = norm(entryVector);
    const arrivalExcess = norm(exitVector);
    const localDeparture = departure && fixedStart && !atDepartureCenter
      ? fixedEndpointTransfer(departure, fixedStart, entryVector) : undefined;
    const localArrival = arrival && fixedEnd && !atArrivalCenter
      ? fixedEndpointTransfer(arrival, fixedEnd, exitVector) : undefined;
    const departureDv =
      atDepartureCenter
        ? departureExcess
        : fixedStart ? localDeparture ? norm(subtract(localDeparture.velocityKmS, fixedStart.velocityKmS)) : Infinity
        : computeOberthDepartureBurnKmS(origin, departureExcess, options);
    const arrivalDv =
      captureMode === 'flyby'
        ? 0
        : atArrivalCenter
          ? arrivalExcess
          : fixedEnd ? localArrival ? norm(subtract(localArrival.velocityKmS, fixedEnd.velocityKmS)) : Infinity
          : computeOberthCaptureBurnKmS(destination, arrivalExcess, {
              ...options,
              targetCaptureMode: captureMode === 'aerobrake' ? 'circular' : captureMode,
            });
    return { departureDv, arrivalDv, departureExcess, arrivalExcess, localDeparture, localArrival };
  };

  let best: { arc: TransferArc; cost: ReturnType<typeof burns>; start: OrbitalState; end: OrbitalState } | undefined;
  const phases = (atDepartureCenter && !fixedStart) || (atArrivalCenter && !fixedEnd) ? 24 : 1;
  for (let index = 0; index < phases; index++) {
    const phase = (index / phases) * 2 * Math.PI + 1e-5;
    const start = atDepartureCenter ? fixedStart ?? parkingState(bodyEnd, phase, true) : bodyStart;
    const end = atArrivalCenter ? fixedEnd ?? parkingState(bodyStart, phase, false) : bodyEnd;
    for (const arc of transferCandidates(
      start.positionKm,
      end.positionKm,
      durationSec,
      mu,
      centerRadiusKm,
      centerId,
      launchMs,
    )) {
      if (options.alternateLambertBranch && !arc.longWay) continue;
      if (atDepartureCenter && !fixedStart && !departure.ecc) {
        const r = norm(start.positionKm);
        const radialKmS = dot(arc.start.velocityKmS, start.positionKm) / Math.max(1, r);
        // A prograde departure burn must leave the parking orbit outward.
        // Reject Lambert branches that initially dive toward the body.
        if (radialKmS < -1e-5) continue;
      }
      const cost = burns(arc, start, end);
      if (!Number.isFinite(cost.departureDv + cost.arrivalDv)) continue;
      if (!best || cost.departureDv + cost.arrivalDv < best.cost.departureDv + best.cost.arrivalDv)
        best = { arc, cost, start, end };
    }
  }
  let selectedAssist: ReturnType<typeof findGravityAssists>[number] | undefined;
  if (
    options.enableGravityAssist &&
    factor <= 1.02 &&
    center &&
    origin.orbit?.parentId === center.id &&
    destination.orbit?.parentId === center.id
  ) {
    for (const assist of findGravityAssists(
      origin,
      destination,
      allBodies,
      launchMs,
      durationSec,
      { id: center.id, mu, radiusKm: centerRadiusKm },
      relativeAt,
    )) {
      const cost = burns(assist.incoming, bodyStart, bodyEnd, assist.outgoing);
      const total = cost.departureDv + cost.arrivalDv;
      if (!Number.isFinite(total) || (best && total >= best.cost.departureDv + best.cost.arrivalDv)) continue;
      selectedAssist = assist;
      best = {
        arc: assist.incoming,
        start: bodyStart,
        end: bodyEnd,
        cost,
      };
    }
  }
  if (!best) return unavailable('当前日期、飞行时间和停泊轨道设置下没有避开天体的转移。');
  const sampled = sampleTransferArc(best.arc, options.transferSampleCount, centerAt);
  if (!sampled) return unavailable('轨迹传播未收敛。');
  let flybyIndex = sampled.pointsLy.length - 1;
  if (selectedAssist) {
    const continuation = sampleTransferArc(selectedAssist.outgoing, options.transferSampleCount, centerAt);
    if (!continuation) return unavailable('飞掠后的轨迹传播未收敛。');
    sampled.pointsLy.push(...continuation.pointsLy.slice(1));
    sampled.pointTimesSec.push(
      ...continuation.pointTimesSec.slice(1).map((time) => time + best.arc.durationSec),
    );
    sampled.pointSpeedsKmS.push(...continuation.pointSpeedsKmS.slice(1));
  }
  let { departureDv, arrivalDv } = best.cost;
  const { departureExcess, arrivalExcess } = best.cost;
  function sampleLocalTransfer(spec: LocalOrbitConic, state: OrbitalState, excess: number) {
    spec.vInfKmS = excess;
    if (options.transferSampleCount === 1) return;
    const r = norm(state.positionKm);
    const duration = 16 * r / Math.max(0.01, excess);
    const forwardState = spec.isDeparture ? state : { ...state, velocityKmS: scale(state.velocityKmS, -1) };
    const points: Vec3[] = [];
    for (let index = 0; index <= 80; index++) {
      const point = propagateKepler(forwardState, duration * (index / 80) ** 2, spec.muKm3S2);
      if (!point || norm(point.positionKm) <= spec.bodyRadiusKm || norm(point.positionKm) > r * 45) break;
      points.push(point.positionKm);
    }
    if (points.length > 1) spec.transferArcKm = points;
  }
  if (departure) {
    departure.burnDvKmS = departureDv;
    if (best.cost.localDeparture) sampleLocalTransfer(departure, best.cost.localDeparture, departureExcess);
    else if (!fixedStart) orientEndpointOrbit(departure, best.start, best.arc.start, atDepartureCenter);
  }
  if (arrival) {
    arrival.burnDvKmS = arrivalDv;
    if (best.cost.localArrival) sampleLocalTransfer(arrival, best.cost.localArrival, arrivalExcess);
    else if (!fixedEnd) orientEndpointOrbit(arrival, best.end, (selectedAssist?.outgoing ?? best.arc).end, atArrivalCenter);
  }
  // Replace the center-to-center Lambert approximation with finite-radius patches.
  // The original center solve is used to initialize the boundary velocities.
  const patchDeparture = departure && !atDepartureCenter && !departure.reference ? departure : undefined;
  const patchArrival = arrival && !atArrivalCenter && !arrival.reference ? arrival : undefined;
  let approachTime = 0;
  let escapeTime = 0;
  let firstCoastTime = best.arc.durationSec;
  let secondCoastTime = selectedAssist?.outgoing.durationSec ?? 0;
  let flybyExitTime = 0;
  let encounterIndex: number | undefined;
  const patchToleranceKmS = center?.fiction?.work === '星际拓荒' ? 0.0001 : 0.002;
  if (patchDeparture || patchArrival) {
    const escapePark = patchDeparture?.basis ? parkingStateOnBasis(patchDeparture) : undefined;
    const approachPark = patchArrival?.basis ? parkingStateOnBasis(patchArrival) : undefined;
    const makePatch = (spec: LocalOrbitConic | undefined, park: OrbitalState | undefined, guess: Vec3) => {
      if (!spec || !park) return;
      const burn = fixedEndpointTransfer(spec, park, guess);
      const body = spec.isDeparture ? origin : destination;
      const distanceKm = norm(relativeAt(body, launchMs).positionKm);
      const axisKm = body.orbit?.parentId === centerId ? body.orbit.aAU * AU_IN_KM : distanceKm;
      const hill = axisKm * Math.cbrt(spec.muKm3S2 / (3 * mu));
      const radius = hill * 0.55;
      const arc = burn && propagateLocalEncounter(spec, burn, radius, 1);
      return arc && burn ? { arc, burn, radius } : undefined;
    };
    const outerArrival = selectedAssist?.outgoing ?? best.arc;
    let flybyEpoch = selectedAssist?.outgoing.launchMs;
    let guessStart = subtract(best.arc.start.velocityKmS, best.start.velocityKmS);
    let guessEnd = subtract(outerArrival.end.velocityKmS, best.end.velocityKmS);
    let solved = false;
    for (let pass = 0; pass < 40; pass++) {
      const dep = makePatch(patchDeparture, escapePark, guessStart);
      const arr = makePatch(patchArrival, approachPark, guessEnd);
      if ((patchDeparture && !dep) || (patchArrival && !arr)) break;
      escapeTime = dep?.arc.timesSec.at(-1) ?? 0;
      approachTime = arr?.arc.timesSec.at(-1) ?? 0;
      const depEpoch = launchMs + escapeTime * 1000;
      const arrEpoch = arrivalMs - approachTime * 1000;
      const depCenter = relativeAt(origin, depEpoch);
      const arrCenter = relativeAt(destination, arrEpoch);
      const depPatch = dep?.arc.samples.at(-1);
      const arrPatch = arr?.arc.samples.at(-1);
      const start = depPatch ? add(depCenter.positionKm, depPatch.positionKm) : best.start.positionKm;
      const end = arrPatch ? add(arrCenter.positionKm, arrPatch.positionKm) : best.end.positionKm;
      const findArc = (from: Vec3, to: Vec3, fromMs: number, toMs: number, longWay: boolean) =>
        transferCandidates(
          from,
          to,
          (toMs - fromMs) / 1000,
          mu,
          centerRadiusKm,
          centerId,
          fromMs,
        ).find((arc) => arc.longWay === longWay);
      const flybyPosition =
        selectedAssist && flybyEpoch !== undefined
          ? relativeAt(selectedAssist.body, flybyEpoch).positionKm
          : undefined;
      let first = findArc(
        start,
        flybyPosition ?? end,
        depEpoch,
        flybyEpoch ?? arrEpoch,
        best.arc.longWay,
      );
      // The lunar encounter moves the Lambert endpoint. Solve the departure phase
      // against this boundary, not the original center-to-center approximation.
      let launchPark = best.start;
      if (
        atDepartureCenter &&
        !fixedStart &&
        !departure.ecc &&
        factor === 1 &&
        arr &&
        !selectedAssist
      ) {
        const target = { positionKm: end, velocityKmS: arrCenter.velocityKmS };
        let lo = -0.45;
        let hi = 0.45;
        for (let iteration = 0; iteration < 20; iteration++) {
          const offset = (lo + hi) / 2 || 1e-5;
          const park = parkingState(target, Math.PI + offset, true);
          const trial = findArc(park.positionKm, end, depEpoch, arrEpoch, offset < 0);
          if (!trial) break;
          const radial = dot(park.positionKm, trial.start.velocityKmS) / norm(park.positionKm);
          if (radial < 0) lo = offset;
          else hi = offset;
          if (Math.abs(radial) < 1e-5) {
            launchPark = park;
            first = trial;
            break;
          }
        }
      }
      const last =
        flybyEpoch === undefined || !flybyPosition
          ? first
          : findArc(flybyPosition, end, flybyEpoch, arrEpoch, outerArrival.longWay);
      if (!first || !last) break;
      const depError = depPatch ? subtract(subtract(first.start.velocityKmS, depCenter.velocityKmS), depPatch.velocityKmS) : [0, 0, 0] as Vec3;
      const arrError = arrPatch ? subtract(subtract(last.end.velocityKmS, arrCenter.velocityKmS), arrPatch.velocityKmS) : [0, 0, 0] as Vec3;
      if (Math.max(norm(depError), norm(arrError)) > patchToleranceKmS) {
        guessStart = add(guessStart, scale(depError, 0.55));
        guessEnd = add(guessEnd, scale(arrError, 0.55));
        continue;
      }
      // Recheck the unpowered assist after moving the departure and arrival patches.
      if (selectedAssist) {
        const flybyCenter = relativeAt(selectedAssist.body, last.launchMs).velocityKmS;
        const vin = subtract(first.end.velocityKmS, flybyCenter);
        const vout = subtract(last.start.velocityKmS, flybyCenter);
        const inSpeed = norm(vin);
        const outSpeed = norm(vout);
        const orbit = selectedAssist.body.orbit!;
        const turn = Math.acos(Math.max(-1, Math.min(1, dot(vin, vout) / (inSpeed * outSpeed))));
        const gravity = bodyGravity(selectedAssist.body);
        const periapsis = gravity.muKm3S2 / ((inSpeed + outSpeed) / 2) ** 2 * (1 / Math.sin(turn / 2) - 1);
        if (Math.abs(inSpeed - outSpeed) > 0.002 && flybyEpoch !== undefined) {
          const probeMs = flybyEpoch + 120_000;
          const probeBody = relativeAt(selectedAssist.body, probeMs);
          const probeIn = findArc(start, probeBody.positionKm, depEpoch, probeMs, best.arc.longWay);
          const probeOut = findArc(probeBody.positionKm, end, probeMs, arrEpoch, outerArrival.longWay);
          if (!probeIn || !probeOut) break;
          const probeError = norm(subtract(probeIn.end.velocityKmS, probeBody.velocityKmS)) -
            norm(subtract(probeOut.start.velocityKmS, probeBody.velocityKmS));
          const difference = inSpeed - outSpeed;
          const correctionMs = 120_000 * difference / (probeError - difference);
          if (!Number.isFinite(correctionMs) || Math.abs(correctionMs) > durationSec * 30) break;
          flybyEpoch -= correctionMs;
          continue;
        }
        if (!(periapsis >= gravity.radiusKm + orbit.parkingAltKm &&
          periapsis <= norm(flybyPosition!) * Math.cbrt(gravity.muKm3S2 / (3 * mu)))) {
          return computeHohmannRoute(origin, destination, ship, { ...options, enableGravityAssist: false }, allBodies);
        }
        selectedAssist.periapsisKm = periapsis;
        selectedAssist.excessKmS = (inSpeed + outSpeed) / 2;
        selectedAssist.turnDeg = turn * 180 / Math.PI;
        selectedAssist.centerRelativeSpeedChangeKmS = norm(last.start.velocityKmS) - norm(first.end.velocityKmS);
      }
      const coast = sampleTransferArc(first, options.transferSampleCount, centerAt);
      const second = last === first ? undefined : sampleTransferArc(last, options.transferSampleCount, centerAt);
      if (!coast || (last !== first && !second)) break;
      sampled.pointsLy.length = sampled.pointTimesSec.length = sampled.pointSpeedsKmS.length = 0;
      const appendLocal = (spec: LocalOrbitConic, burn: OrbitalState, radius: number, bodyId: string) => {
        const arc = propagateLocalEncounter(spec, burn, radius, options.transferSampleCount === 1 ? 1 : 96);
        if (!arc) return false;
        delete spec.transferArcKm;
        spec.vInfKmS = 0;
        const indices = arc.samples.map((_, i) => i);
        if (!spec.isDeparture) indices.reverse();
        for (const i of indices) {
          if (i === indices[0] && !spec.isDeparture) continue;
          const state = arc.samples[i]!;
          const time = spec.isDeparture ? arc.timesSec[i]! : durationSec - arc.timesSec[i]!;
          const parent = relativeAt(bodyId === origin.id ? origin : destination, launchMs + time * 1000);
          const centerAtTime = centerAt(launchMs + time * 1000);
          sampled.pointsLy.push(scale(add(add(parent.positionKm, centerAtTime.positionKm), state.positionKm), 1 / LY_IN_KM));
          sampled.pointTimesSec.push(time);
          sampled.pointSpeedsKmS.push(norm(add(parent.velocityKmS, state.velocityKmS)));
        }
        return true;
      };
      if (dep && patchDeparture && !appendLocal(patchDeparture, dep.burn, dep.radius, origin.id)) break;
      const appendCoast = (arc: NonNullable<ReturnType<typeof sampleTransferArc>>, offset: number, skip: boolean) => {
        for (let i = skip ? 1 : 0; i < arc.pointsLy.length; i++) {
          sampled.pointsLy.push(arc.pointsLy[i]!);
          sampled.pointTimesSec.push(offset + arc.pointTimesSec[i]!);
          sampled.pointSpeedsKmS.push(arc.pointSpeedsKmS[i]!);
        }
      };
      appendCoast(coast, escapeTime, Boolean(dep));
      flybyIndex = sampled.pointsLy.length - 1;
      if (second && flybyEpoch !== undefined)
        appendCoast(second, (flybyEpoch - launchMs) / 1000, true);
      if (arr && patchArrival && !appendLocal(patchArrival, arr.burn, arr.radius, destination.id))
        break;
      if (dep && escapePark)
        departureDv = norm(subtract(dep.burn.velocityKmS, escapePark.velocityKmS));
      if (atDepartureCenter) {
        departureDv = norm(subtract(first.start.velocityKmS, launchPark.velocityKmS));
        departure.burnDvKmS = departureDv;
        if (!fixedStart) orientEndpointOrbit(departure, launchPark, first.start, true);
        best.arc = first;
      }
      if (arr && approachPark && !patchArrival?.isFlyby)
        arrivalDv = norm(subtract(arr.burn.velocityKmS, approachPark.velocityKmS));
      if (patchDeparture) patchDeparture.burnDvKmS = departureDv;
      if (patchArrival) {
        patchArrival.burnDvKmS = arrivalDv;
        if (patchArrival.isFlyby && arr) {
          const exit = propagateLocalEncounter({ ...patchArrival, isDeparture: true }, arr.burn, arr.radius, 64);
          if (!exit) break;
          encounterIndex = sampled.pointsLy.length - 1;
          patchArrival.epochOffsetSec = durationSec;
          flybyExitTime = exit.timesSec.at(-1)!;
          for (let index = 1; index < exit.samples.length; index++) {
            const time = durationSec + exit.timesSec[index]!;
            const epoch = launchMs + time * 1000;
            const state = exit.samples[index]!;
            const bodyState = relativeAt(destination, epoch);
            const centerState = centerAt(epoch);
            sampled.pointsLy.push(scale(add(add(centerState.positionKm, bodyState.positionKm), state.positionKm), 1 / LY_IN_KM));
            sampled.pointTimesSec.push(time);
            sampled.pointSpeedsKmS.push(norm(add(bodyState.velocityKmS, state.velocityKmS)));
          }
        }
      }
      firstCoastTime = first.durationSec;
      secondCoastTime = second ? last.durationSec : 0;
      solved = true;
      break;
    }
    if (!solved) {
      if (selectedAssist) return computeHohmannRoute(origin, destination, ship, { ...options, enableGravityAssist: false }, allBodies);
      if (!best.arc.longWay && !options.alternateLambertBranch) {
        return computeHohmannRoute(origin, destination, ship, { ...options, alternateLambertBranch: true }, allBodies);
      }
      return unavailable('当前历元、航行时间和停泊轨道下，有限距离交接未收敛。可调整飞行时间倍率或搜索发射窗口。');
    }
  }
  if (sampled.pointTimesSec.length < 2 || sampled.pointTimesSec.some((time, i, times) => i > 0 && time <= times[i - 1]!)) {
    return unavailable('转移航段的时间顺序无效。');
  }
  const totalDv = departureDv + arrivalDv;
  if (
    !ship.kickStage &&
    !ship.orbitalDepot &&
    options.transferSampleCount !== 1 &&
    shipDv >= totalDv
  ) {
    let mass = ship.dryMassTons + ship.propellantMassTons;
    const thrust = ship.thrustKN ?? mass * ship.cruiseAccelG * 9.80665;
    for (const spec of [departure, arrival]) {
      if (spec.isFlyby || !(spec.burnDvKmS > 0 && thrust > 0 && ship.exhaustVelKmS > 0)) continue;
      const radius = norm(parkingStateOnBasis(spec).positionKm);
      const gravity = (1000 * spec.muKm3S2) / radius ** 2;
      const after = mass * Math.exp(-spec.burnDvKmS / ship.exhaustVelKmS);
      const seconds = ((mass - after) * ship.exhaustVelKmS * 1000) / thrust;
      const period = 2 * Math.PI * Math.sqrt(radius ** 3 / spec.muKm3S2);
      notes.push(
        `${spec.bodyZh}${spec.isDeparture ? '离轨' : '捕获'} · 单级等效估算${ship.thrustKN ? '' : '（按满载巡航加速度反推）'}：${thrust.toFixed(1)} kN，${mass.toFixed(2)} → ${after.toFixed(2)} t，当地重力 ${gravity.toFixed(3)} m/s²，初始 TWR ${(thrust / mass / gravity).toFixed(3)}，燃烧 ${seconds.toFixed(1)} s。${seconds > period / 10 ? '燃烧超过当地圆轨周期的 10%，瞬时点火近似误差可能较大。' : ''}`,
      );
      mass = after;
    }
  }
  const peakSpeed = Math.max(...sampled.pointSpeedsKmS);
  const distance = sampled.pointsLy
    .slice(1)
    .reduce((length, point, index) => length + distanceLy(sampled.pointsLy[index]!, point), 0);
  const energy =
    dot(best.arc.start.velocityKmS, best.arc.start.velocityKmS) / 2 -
    mu / norm(best.arc.start.positionKm);
  const axisAU = Math.abs(energy) > 1e-12 ? -mu / (2 * energy * AU_IN_KM) : Infinity;
  notes.push(
    `局部起降与 Lambert 航段在有限半径交接，交接速度容差为 ${patchToleranceKmS * 1000} m/s。`,
  );
  if (center?.massSource === 'game-catalog' || (origin.massSource === 'game-catalog' && destination.massSource === 'game-catalog')) {
    notes.push('采用 KSP 1 原版天体参数。计算以停泊轨道为起终点，游戏的 0 秒轨道相位对应星图的 J2000 历元。');
  } else if (centerId !== 'sol' && !isSolarSystemEphemerisBody(centerId)) notes.push('使用统一星历接口的轨道根数和恒星参数估算。');
  for (const [spec, body, epoch] of [[departure, origin, launchMs], [arrival, destination, arrivalMs]] as const) {
    if (options.ephemeris?.series?.length || !isSolarSystemEphemerisBody(body.id)) spec.centerLy = scale(add(centerAt(epoch).positionKm, relativeAt(body, epoch).positionKm), 1 / LY_IN_KM);
  }
  if (captureMode === 'aerobrake') notes.push('大气密度与热负荷尚未建模，捕获预算按推进制动计算。');
  if (selectedAssist) {
    notes.push(
      `经过 ${selectedAssist.body.zh} 无动力飞掠。航线总览用瞬时拼接近似表示飞掠，折角代表出入段方向变化。`,
    );
  } else if (options.enableGravityAssist) {
    notes.push('当前出发时刻和总航程内未选出更省 Δv 的单次无动力引力辅助。');
  }

  return {
    ...base,
    ...sampled,
    speedReferenceBodyId: centerId,
    patchedConics: { ...(departure && { departure }), ...(arrival && { arrival }) },
    title: selectedAssist
      ? `轨道转移 · ${selectedAssist.body.zh}引力辅助`
      : factor > 1.02
        ? `快速高能转移 · ${factor.toFixed(1)}×`
        : '轨道转移 · 霍曼参考飞行时间',
    subtitle: `${center.zh}心 Lambert 转移`,
    pathDistanceLy: distance,
    requiredDeltaVKmS: totalDv,
    deltaVUtilization: totalDv / Math.max(0.01, shipDv),
    feasible: shipDv >= totalDv,
    feasibilityNote:
      shipDv >= totalDv
        ? '推进剂预算满足当前转移'
        : `Δv 不足，尚缺 ${(totalDv - shipDv).toFixed(2)} km/s`,
    propellantNeededTons: computePropellantNeededTons(ship, totalDv),
    coordTimeSec: durationSec + flybyExitTime,
    properTimeSec: durationSec + flybyExitTime,
    peakVelKmS: peakSpeed,
    peakBeta: peakSpeed / C_KM_S,
    hohmannInfo: {
      departureBurnKmS: departureDv,
      arrivalBurnKmS: arrivalDv,
      planeChangeKmS: 0,
      semiMajorAxisAU: axisAU,
      phaseAngleDeg: 0,
      synodicPeriodDays: 0,
    },
    ...(captureMode === 'flyby'
      ? {
          arrivalFlyby: true,
          highlightIndex: encounterIndex ?? sampled.pointsLy.length - 1,
          highlightLabel: '飞掠到达',
        }
      : selectedAssist
        ? {
            highlightIndex: flybyIndex,
            highlightLabel: `${selectedAssist.body.zh}引力辅助`,
          }
        : {}),
    steps: [
      {
        label: `${origin.zh} · 转移注入`,
        detail: `点火 Δv ${departureDv.toFixed(2)} km/s · 转移相对速度 ${departureExcess.toFixed(2)} km/s`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: departureDv,
        coordTimeSec: 0,
        properTimeSec: 0,
        kind: 'burn',
      },
      ...(escapeTime > 0 ? [{
        label: `${origin.zh} · 离轨双曲线`, detail: '传播至有限距离交接点',
        distanceLy: 0, distanceKm: 0, deltaVKmS: 0, coordTimeSec: escapeTime, properTimeSec: escapeTime, kind: 'coast' as const,
      }] : []),
      {
        label: selectedAssist ? `滑行至 ${selectedAssist.body.zh}` : '沿中心引力场滑行',
        detail: '开普勒轨迹传播',
        distanceLy: distance,
        distanceKm: distance * LY_IN_KM,
        deltaVKmS: 0,
        coordTimeSec: firstCoastTime,
        properTimeSec: firstCoastTime,
        kind: 'coast',
      },
      ...(selectedAssist
        ? [
            {
              label: `无动力飞掠 ${selectedAssist.body.zh} 后继续滑行`,
              detail: `行星参考系 v∞ ${selectedAssist.excessKmS.toFixed(2)} km/s · 偏转 ${selectedAssist.turnDeg.toFixed(1)}° · 近心高度 ${Math.round(selectedAssist.periapsisKm - selectedAssist.body.orbit!.radiusKm).toLocaleString('zh-CN')} km · 相对中心天体航速变化 ${selectedAssist.centerRelativeSpeedChangeKmS.toFixed(2)} km/s`,
              distanceLy: 0,
              distanceKm: 0,
              deltaVKmS: 0,
              coordTimeSec: secondCoastTime,
              properTimeSec: secondCoastTime,
              kind: 'coast' as const,
            },
          ]
        : []),
      ...(approachTime > 0 ? [{
        label: `${destination.zh} · 双曲线接近`, detail: '从有限距离交接点传播至抵达轨道',
        distanceLy: 0, distanceKm: 0, deltaVKmS: 0, coordTimeSec: approachTime, properTimeSec: approachTime, kind: 'coast' as const,
      }] : []),
      {
        label:
          captureMode === 'flyby' ? `${destination.zh} · 飞掠` : `${destination.zh} · 到达制动`,
        detail: captureMode === 'flyby'
          ? `飞掠相对速度 ${arrivalExcess.toFixed(2)} km/s`
          : `制动 Δv ${arrivalDv.toFixed(2)} km/s · 交会相对速度 ${arrivalExcess.toFixed(2)} km/s`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: arrivalDv,
        coordTimeSec: 0,
        properTimeSec: 0,
        kind: captureMode === 'flyby' ? 'coast' : 'burn',
      },
      ...(flybyExitTime > 0 ? [{
        label: `${destination.zh} · 飞掠出射`, detail: '沿同一双曲线传播至交接半径',
        distanceLy: 0, distanceKm: 0, deltaVKmS: 0, coordTimeSec: flybyExitTime, properTimeSec: flybyExitTime, kind: 'coast' as const,
      }] : []),
    ],
  };
}

/**
 * 2. CONSTANT ACCELERATION (BRACHISTOCHRONE — EXACT SPECIAL RELATIVITY FLIP & BURN WITH MOVING-TARGET INTERCEPT)
 */
export function computeConstantAccelRoute(
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  options: PlanOptions = {},
  mode: 'constant_accel' | 'accel_coast_decel' = 'constant_accel',
): RoutePlan {
  const shipDv = options.shipDeltaVOverrideKmS ?? computeShipDeltaVKmS(ship);
  const launchMs = options.launchEpochMs ?? Date.now();
  const accelG = Math.max(0.001, options.accelG ?? ship.cruiseAccelG);
  const aKmS2 = accelG * G0_KM_S2;

  // Origin exact position at launch epoch t0
  const lookup = options.bodyLookup ?? new Map([[origin.id, origin], [destination.id, destination]]);
  const referenceMs = options.ephemerisReferenceMs ?? launchMs;
  const ephemeris = createEphemeris(lookup, referenceMs, options.ephemeris);
  const fromState = ephemeris.requireState(origin, launchMs);
  const initialTarget = ephemeris.requireState(destination, launchMs);
  const direction = subtract(initialTarget.positionKm, fromState.positionKm);
  const departure = cruiseEndpoint(origin, true, options, direction);
  const launchPosition = add(fromState.positionKm, departure?.state.positionKm ?? [0, 0, 0]);
  const startPosLy = scale(launchPosition, 1 / LY_IN_KM);
  const arrivalOnOrbit = (center: OrbitalState) => cruiseEndpoint(destination, false, options, subtract(launchPosition, center.positionKm));

  // Helper: target exact position at t0 + dtSec (Keplerian orbit for Solar System, real HYG proper motion for stars/exoplanets)
  const getTargetPosAtOffsetSec = (dtSec: number): Vec3 => {
    const center = ephemeris.requireState(destination, launchMs + dtSec * 1000);
    const arrival = arrivalOnOrbit(center);
    return scale(add(center.positionKm, arrival?.state.positionKm ?? [0, 0, 0]), 1 / LY_IN_KM);
  };

  const destStartPosLy = getTargetPosAtOffsetSec(0);

  // Fixed-point iteration to solve exact moving-target intercept: d = |r_dest(t0 + t_coord) - r_origin(t0)|
  // Supports 3-Phase Relativistic Accel -> Cruise-Coast (at ship.maxSublightBeta) -> Decel!
  const shipBetaCap = Math.max(1e-5, Math.min(0.999999, ship.maxSublightBeta || 0.995));
  const threePhase = mode === 'accel_coast_decel';
  const requestedSpeed = options.coastSpeedKmS ?? 0;
  const manualCoast = threePhase && Number.isFinite(requestedSpeed) && requestedSpeed > 0;
  const automaticCoast = threePhase && !manualCoast;
  const maxEta = manualCoast
    ? Math.atanh(Math.min(shipBetaCap, Math.max(0.001, requestedSpeed) / C_KM_S))
    : automaticCoast
      ? Math.min(Math.atanh(shipBetaCap), Math.max(0.001, shipDv * 0.4) / C_KM_S)
      : Math.atanh(shipBetaCap);
  const flightForDistance = (distance: number) =>
    solveSublightFlight(Math.max(1, distance * LY_IN_KM), aKmS2, maxEta, automaticCoast ? 0.5 : 0);
  let destArrivalPosLy: Vec3 = [...destStartPosLy];
  let interceptDistLy = Math.max(1e-12, distanceLy(startPosLy, destArrivalPosLy));
  let interceptConverged = false;

  // Bracket the time at which the flight can reach the moving target. A fixed-point
  // iteration can oscillate for a low cruise speed and a fast-orbiting destination.
  const initialTimeSec = flightForDistance(interceptDistLy).timeSec;
  let lowSec = 0;
  let highSec = initialTimeSec / 8;
  const maxOffsetSec = Number(MAX_DATE_EPOCH_MS - BigInt(Math.trunc(launchMs))) / 1000;
  for (let attempt = 0; attempt < 120; attempt++) {
    if (!Number.isFinite(highSec) || highSec > maxOffsetSec) break;
    const targetEpochMs = epochMsWithinDateRange(launchMs, highSec);
    if (targetEpochMs === undefined) break;
    const position = ephemeris.requireState(destination, targetEpochMs);
    const arrival = arrivalOnOrbit(position);
    const targetPosition = scale(add(position.positionKm, arrival?.state.positionKm ?? [0, 0, 0]), 1 / LY_IN_KM);
    const range = distanceLy(startPosLy, targetPosition);
    if (!Number.isFinite(range)) break;
    if (flightForDistance(range).timeSec <= highSec) {
      for (let refinement = 0; refinement < 48; refinement++) {
        const middleSec = (lowSec + highSec) / 2;
        const middleRange = distanceLy(startPosLy, getTargetPosAtOffsetSec(middleSec));
        if (flightForDistance(middleRange).timeSec > middleSec) lowSec = middleSec;
        else highSec = middleSec;
      }
      destArrivalPosLy = getTargetPosAtOffsetSec(highSec);
      interceptDistLy = distanceLy(startPosLy, destArrivalPosLy);
      interceptConverged = true;
      break;
    }
    lowSec = highSec;
    highSec *= 1.25;
  }

  const distKm = Math.max(1, interceptDistLy * LY_IN_KM);
  const {
    timeSec: coordTimeSec,
    properSec: properTimeSec,
    gamma: gammaMax,
    rapidity: etaMax,
    burnTimeSec: tAccCapSec,
    burnProperSec: tauAccCapSec,
    coastTimeSec: tCoastSec,
    coastProperSec: tauCoastSec,
    coastDistanceKm: dCoastKm,
    speedKmS: peakVelKmS,
  } = flightForDistance(interceptDistLy);
  const hitSpeedCap = tCoastSec > 0;
  const dAccCapKm = (distKm - dCoastKm) / 2;
  const peakBeta = peakVelKmS / C_KM_S;
  const peakSpeedLabel = formatSpeed(peakVelKmS, peakBeta);
  // Relativistic Δv is ONLY spent during acceleration + deceleration (zero propellant spent during coast!).
  // Keep the long-duration calculation in floating-point seconds, but use BigInt for the
  // epoch range check so a huge duration cannot overflow into an invalid JavaScript Date.
  const arrivalEpochMs = epochMsWithinDateRange(launchMs, coordTimeSec);
  if (arrivalEpochMs === undefined || !Number.isFinite(coordTimeSec) || coordTimeSec <= 0) {
    return {
      id: `constant-accel-${origin.id}-${destination.id}`,
      title: '没有可用的相对论转移解',
      subtitle: '航程时间超出星历日期范围',
      mode,
      color: '#38bdf8',
      launchEpochMsBigInt: BigInt(Math.trunc(launchMs)),
      coordTimeMsBigInt: BigInt(Math.trunc(coordTimeSec * 1000)),
      arrivalEpochMsBigInt: BigInt(Math.trunc(launchMs)) + BigInt(Math.trunc(coordTimeSec * 1000)),
      origin,
      destination,
      ship,
      directDistanceLy: distanceLy(origin.posLy, destination.posLy),
      pathDistanceLy: 0,
      requiredDeltaVKmS: 0,
      shipDeltaVKmS: shipDv,
      deltaVUtilization: 0,
      feasible: false,
      feasibilityNote: '航程时间超出当前星历和日历的可表示范围，已使用 BigInt 检查并停止继续传播。',
      propellantNeededTons: 0,
      coordTimeSec,
      properTimeSec: 0,
      peakVelKmS: 0,
      peakBeta: 0,
      peakGamma: 1,
      accelUsedG: accelG,
      pointsLy: [],
      pointTimesSec: [],
      steps: [],
      notes: ['长时间算术使用 BigInt 进行范围保护。'],
    };
  }
  const arrivalCenter = ephemeris.requireState(destination, arrivalEpochMs);
  const arrival = arrivalOnOrbit(arrivalCenter);
  destArrivalPosLy = scale(add(arrivalCenter.positionKm, arrival?.state.positionKm ?? [0, 0, 0]), 1 / LY_IN_KM);
  const chord = scale(subtract(destArrivalPosLy, startPosLy), LY_IN_KM);
  const crossesEndpointBody = (endpoint: ReturnType<typeof cruiseEndpoint>, chordFromEndpoint: Vec3) => {
    if (!endpoint || norm(chordFromEndpoint) < 1e-8) return false;
    const direction = scale(chordFromEndpoint, 1 / norm(chordFromEndpoint));
    const closest = Math.min(norm(chordFromEndpoint), Math.max(0, -dot(endpoint.state.positionKm, direction)));
    return norm(add(endpoint.state.positionKm, scale(direction, closest))) <= endpoint.spec.bodyRadiusKm;
  };
  const endpointCollision = crossesEndpointBody(departure, chord) || crossesEndpointBody(arrival, scale(chord, -1));
  if (endpointCollision && departure && !options.departureOrientation && !options.waypointOrbit && !options.cruiseDepartureRetry) {
    const adjusted = cruiseEndpoint(origin, true, options, chord);
    if (adjusted) return computeConstantAccelRoute(origin, destination, ship, {
      ...options, waypointOrbit: adjusted.spec, cruiseDepartureRetry: true,
    }, mode);
  }
  const fromVelocity = add(fromState.velocityKmS, departure?.state.velocityKmS ?? [0, 0, 0]);
  const toVelocity = add(arrivalCenter.velocityKmS, arrival?.state.velocityKmS ?? [0, 0, 0]);
  const trim = (velocity: Vec3) => C_KM_S * Math.atanh(Math.min(0.99999, norm(velocity) / C_KM_S));
  const departTrim = departure ? trim(fromVelocity) : 0;
  const arriveTrim = arrival && !arrival.spec.isFlyby ? trim(toVelocity) : 0;
  const requiredDeltaVKmS = 2 * C_KM_S * etaMax + departTrim + arriveTrim;

  // Compute how far the moving target traveled during the flight (lead distance!)
  const targetLeadDistLy = distanceLy(destStartPosLy, destArrivalPosLy);

  const propNeeded = computePropellantNeededTons(ship, requiredDeltaVKmS);
  const feasible = shipDv >= requiredDeltaVKmS && interceptConverged && !endpointCollision;

  const notes: string[] = [
    '相对论直线巡航连接轨道上的出发与抵达点。两端的速度匹配计入瞬时点火预算，近天体引力尚未加入直线推进模型。',
  ];
  if (ship.id === 'hail-mary') {
    notes.push('装载量以公开剧本中的 2,000 吨项目需求为基准，100 吨干重为模拟假设。采用理想光子推进，恒定固有加速度要求推力随剩余质量调节。');
  } else if (ship.id === HAIL_MARY_CONSTANT_ACCEL.id) {
    notes.push(ship.description);
  }
  if (!interceptConverged) {
    notes.push('当前巡航速度下，运动目标的交会估算未收敛。可提高巡航速度后重新规划。');
  } else if (targetLeadDistLy * LY_IN_KM > 1000) {
    const leadStr =
      targetLeadDistLy >= 0.01
        ? `${targetLeadDistLy.toFixed(4)} 光年`
        : targetLeadDistLy / AU_IN_LY >= 0.02
          ? `${(targetLeadDistLy / AU_IN_LY).toFixed(3)} AU`
          : `${Math.round(targetLeadDistLy * LY_IN_KM).toLocaleString()} 公里`;
    notes.push(
      `已计入运动目标交会提前量：航行期间 ${destination.zh} 沿自身轨道移动了 ${leadStr}，已迭代锁定抵达时刻交会点。`,
    );
  }
  if (hitSpeedCap) {
    notes.push(
      `${threePhase ? '规划巡航速度' : '已达到载具亚光速上限'} ${peakSpeedLabel}。滑行段关闭主引擎，推进 Δv 为 0。`,
    );
  } else if (threePhase) {
    notes.push('这段航程较短，飞船在达到设定巡航速度前就需开始制动。');
  }
  if (manualCoast && requestedSpeed > shipBetaCap * C_KM_S) {
    notes.push('设定巡航速度超过载具亚光速上限，计算使用载具上限。');
  }
  if (peakBeta > 0.05) {
    const ratio = coordTimeSec / Math.max(1, properTimeSec);
    notes.push(
      `峰值速度 ${peakSpeedLabel}（洛伦兹因子 γ = ${gammaMax.toFixed(2)}），参考系总航时为船上总航时的 ${ratio.toFixed(2)} 倍。`,
    );
  } else if (!hitSpeedCap) {
    notes.push(
      `采用恒定 ${accelG.toFixed(2)}g 加速度半程翻转制动（Brachistochrone 捷径弹道），船舱内全程获得 ${accelG.toFixed(2)}g 人工重力。`,
    );
  }

  const pts: Vec3[] = [];
  const speeds: number[] = [];
  const brakeStartSec = tAccCapSec + tCoastSec;
  const subdivisions = 32;
  const times = Array.from(
    { length: subdivisions + 1 },
    (_, index) => (index / subdivisions) * tAccCapSec,
  );
  if (hitSpeedCap) times.push(brakeStartSec);
  const brakeIndex = times.length - 1;
  for (let index = 1; index <= subdivisions; index++) {
    times.push(brakeStartSec + (index / subdivisions) * tAccCapSec);
  }
  times[times.length - 1] = coordTimeSec;

  for (const t of times) {
    let distanceKm: number;
    let speedKmS: number;
    if (t > tAccCapSec && t <= brakeStartSec) {
      distanceKm = dAccCapKm + ((t - tAccCapSec) / tCoastSec) * dCoastKm;
      speedKmS = peakVelKmS;
    } else {
      const accelerating = t <= tAccCapSec;
      const burn = sampleSublightBurn(aKmS2, Math.max(0, accelerating ? t : coordTimeSec - t));
      const burnDistanceKm = Math.min(dAccCapKm, burn.distanceKm);
      distanceKm = accelerating ? burnDistanceKm : distKm - burnDistanceKm;
      speedKmS = burn.speedKmS;
    }
    pts.push(lerpVec3(startPosLy, destArrivalPosLy, distanceKm / distKm));
    speeds.push(speedKmS);
  }
  pts[0] = startPosLy;
  pts[pts.length - 1] = destArrivalPosLy;
  times[times.length - 1] = coordTimeSec;

  const route: RoutePlan = {
    id: `${threePhase ? mode : 'brach'}-${origin.id}-${destination.id}`,
    title: threePhase
      ? `加速 · 滑行 · 减速航线 · ${accelG.toFixed(2)}g`
      : `恒加速度航线 · ${accelG.toFixed(2)}g ${hitSpeedCap ? '限速巡航' : '半程翻转'}`,
    subtitle:
      peakBeta > 0.05
        ? `相对论推进 · 峰值 ${peakSpeedLabel} (γ=${gammaMax.toFixed(2)})`
        : `${hitSpeedCap ? '恒速滑行' : '半程翻转'} · 峰值 ${peakVelKmS.toFixed(2)} km/s`,
    mode,
    origin,
    destination,
    ship,
    directDistanceLy: interceptDistLy,
    pathDistanceLy: interceptDistLy,
    requiredDeltaVKmS,
    shipDeltaVKmS: shipDv,
    deltaVUtilization: requiredDeltaVKmS / Math.max(0.01, shipDv),
    feasible,
    feasibilityNote: endpointCollision
      ? '直线推进会与端点天体相交，请调整停泊轨道点火位置。'
      : !interceptConverged
      ? '当前巡航速度下未能求得目标交会点'
      : feasible
        ? '相对论 Δv 在飞船预算内'
        : `Δv 超出飞船携带燃料上限（需 ${requiredDeltaVKmS.toFixed(0)} km/s，可用 ${shipDv.toFixed(0)} km/s）`,
    propellantNeededTons: propNeeded,
    coordTimeSec,
    coordTimeMsBigInt: BigInt(Math.trunc(coordTimeSec * 1000)),
    launchEpochMsBigInt: BigInt(Math.trunc(launchMs)),
    arrivalEpochMsBigInt: BigInt(Math.trunc(launchMs)) + BigInt(Math.trunc(coordTimeSec * 1000)),
    properTimeSec,
    peakVelKmS,
    peakBeta,
    peakGamma: gammaMax,
    accelUsedG: accelG,
    pointsLy: interceptConverged && !endpointCollision ? pts : [],
    pointTimesSec: interceptConverged && !endpointCollision ? times : [],
    pointSpeedsKmS: interceptConverged && !endpointCollision ? speeds : [],
    highlightIndex: brakeIndex,
    highlightLabel: hitSpeedCap ? '滑行结束 · 开始制动' : '半程翻转减速点 (Flip & Burn)',
    ...(departure && { patchedConics: { departure: { ...departure.spec, burnDvKmS: departTrim, centerLy: scale(fromState.positionKm, 1 / LY_IN_KM) },
      ...(arrival && { arrival: { ...arrival.spec, burnDvKmS: arriveTrim, centerLy: scale(arrivalCenter.positionKm, 1 / LY_IN_KM) } }) } }),
    ...(arrival?.spec.isFlyby && { arrivalFlyby: true }),
    steps: hitSpeedCap
      ? [
          {
            label: `加速段：${accelG.toFixed(2)}g 加速至巡航速度`,
            detail: `加速至 ${peakSpeedLabel}，消耗 Δv = ${(C_KM_S * etaMax).toFixed(2)} km/s`,
            distanceLy: dAccCapKm / LY_IN_KM,
            distanceKm: dAccCapKm,
            deltaVKmS: C_KM_S * etaMax,
            coordTimeSec: tAccCapSec,
            properTimeSec: tauAccCapSec,
            kind: 'burn',
          },
          {
            label: `恒速巡航段：${peakSpeedLabel} 滑行`,
            detail: `关闭主引擎零燃料滑行 ${(dCoastKm / LY_IN_KM).toFixed(interceptDistLy < 0.01 ? 6 : 3)} 光年`,
            distanceLy: dCoastKm / LY_IN_KM,
            distanceKm: dCoastKm,
            deltaVKmS: 0,
            coordTimeSec: tCoastSec,
            properTimeSec: tauCoastSec,
            kind: 'coast',
          },
          {
            label: `减速段：翻转 ${accelG.toFixed(2)}g 制动捕获`,
            detail: `沿航线逆向制动，在规划时刻抵达 ${destination.zh} 的交会点`,
            distanceLy: dAccCapKm / LY_IN_KM,
            distanceKm: dAccCapKm,
            deltaVKmS: C_KM_S * etaMax,
            coordTimeSec: tAccCapSec,
            properTimeSec: tauAccCapSec,
            kind: 'burn',
          },
        ]
      : [
          {
            label: `前程恒定 ${accelG.toFixed(2)}g 持续加速`,
            detail: `由 ${origin.zh} 出发连续加速至峰值速度 ${peakSpeedLabel}`,
            distanceLy: interceptDistLy * 0.5,
            distanceKm: distKm * 0.5,
            deltaVKmS: C_KM_S * etaMax,
            coordTimeSec: coordTimeSec * 0.5,
            properTimeSec: properTimeSec * 0.5,
            kind: 'burn',
          },
          {
            label: '中点 180° 姿态翻转 (Flip & Burn)',
            detail: `距起点 ${(interceptDistLy * 0.5).toFixed(interceptDistLy < 0.01 ? 6 : 3)} 光年处关闭引擎、调头 180° 准备制动`,
            distanceLy: 0,
            distanceKm: 0,
            deltaVKmS: 0,
            coordTimeSec: 0,
            properTimeSec: 0,
            kind: 'flip',
          },
          {
            label: `后程恒定 ${accelG.toFixed(2)}g 持续减速`,
            detail: `持续逆向制动至巡航参考系中的速度归零，抵达 ${destination.zh} 的交会点`,
            distanceLy: interceptDistLy * 0.5,
            distanceKm: distKm * 0.5,
            deltaVKmS: C_KM_S * etaMax,
            coordTimeSec: coordTimeSec * 0.5,
            properTimeSec: properTimeSec * 0.5,
            kind: 'burn',
          },
        ],
    color: '#22d3ee',
    notes,
  };
  const endpointBurn = (label: string, dv: number): RouteSegment => ({
    label, detail: `轨道速度匹配 · Δv ${dv.toFixed(3)} km/s`, deltaVKmS: dv,
    coordTimeSec: 0, properTimeSec: 0, distanceLy: 0, distanceKm: 0, kind: 'burn',
  });
  if (departure) route.steps.unshift(endpointBurn(`${origin.zh} · 离轨速度匹配`, departTrim));
  if (arrival && !arrival.spec.isFlyby) route.steps.push(endpointBurn(`${destination.zh} · 入轨速度匹配`, arriveTrim));
  const mass = interceptConverged && computeSublightMass(ship, route.steps, requiredDeltaVKmS, shipDv);
  if (mass) route.sublightMass = mass;
  return route;
}

/**
 * 3. WARP DRIVE (STAR TREK TNG SCALE / ALCUBIERRE METRIC)
 */
export function computeWarpRoute(
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  options: PlanOptions = {},
): RoutePlan {
  const shipDv = options.shipDeltaVOverrideKmS ?? computeShipDeltaVKmS(ship);
  const directDistLy = distanceLy(origin.posLy, destination.posLy);
  const hasWarp = ship.supportedModes.includes('warp');
  const warp = Math.min(ship.maxWarp ?? 9.9, options.warpFactor ?? ship.cruiseWarp ?? 6.0);
  const curvature = ship.curvatureSpeedC !== undefined;
  const speedC = ship.curvatureSpeedC ?? warpFactorToSpeedC(warp);
  const driveName = curvature ? '曲率推进' : '曲速';
  const speedKmS = speedC * C_KM_S;

  const tSec = (directDistLy / speedC) * SEC_PER_YEAR;
  // Sublight impulse Δv required to clear departure/arrival gravity wells
  const impulseDvKmS = 45.0;
  const propNeeded = computePropellantNeededTons(ship, impulseDvKmS);

  const notes: string[] = curvature ? [
    ship.description,
    '巡航按视在速度计时，船上计时沿用航程时间。Δv 预算只计算常规出入轨。',
  ] : [
    `采用《星际迷航》TNG 曲速标度：Warp ${warp.toFixed(1)} ≈ ${speedC.toFixed(1)} 倍光速。`,
    '阿库别瑞度规（Alcubierre Metric）曲速泡内飞船处于局域静止惯性系，无相对论时间膨胀（船上时间 = 地球时间）。',
  ];
  if (!hasWarp) {
    notes.unshift(
      `当前飞船「${ship.zh}」未装配曲速核心，以下为假想加装 Warp ${warp.toFixed(1)} 引擎的仿真推演。`,
    );
  }

  return {
    id: `warp-${origin.id}-${destination.id}`,
    title: curvature ? '曲率推进航线' : `曲速航线 · Warp ${warp.toFixed(1)}`,
    subtitle: curvature ? `表观速度 ${speedC} c` : `表观速度 ${speedC.toFixed(0)} c · 零时间膨胀`,
    mode: 'warp',
    origin,
    destination,
    ship,
    directDistanceLy: directDistLy,
    pathDistanceLy: directDistLy,
    requiredDeltaVKmS: impulseDvKmS,
    shipDeltaVKmS: shipDv,
    deltaVUtilization: impulseDvKmS / Math.max(0.01, shipDv),
    feasible: hasWarp && shipDv >= impulseDvKmS,
    feasibilityNote: hasWarp
      ? `${driveName}就绪（常规出入轨 Δv = ${impulseDvKmS.toFixed(0)} km/s）`
      : `当前舰船无曲速引擎（建议切换企业号-D / 企业号）`,
    propellantNeededTons: propNeeded,
    coordTimeSec: tSec,
    properTimeSec: tSec,
    peakVelKmS: speedKmS,
    peakBeta: speedC,
    peakGamma: 1,
    ...(!curvature ? { warpFactorUsed: warp } : {}),
    pointsLy: sampleLine(origin.posLy, destination.posLy, 48),
    pointTimesSec: sampleLinearTimes(49, tSec),
    steps: [
      {
        label: `脉冲引擎离轨至安全${driveName}界限`,
        detail: `脱离 ${origin.zh} 引力井，冲量消耗 Δv = ${(impulseDvKmS / 2).toFixed(1)} km/s`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: impulseDvKmS / 2,
        coordTimeSec: 600,
        properTimeSec: 600,
        kind: 'burn',
      },
      {
        label: curvature ? '启动曲率推进 · 光速巡航' : `展开曲速泡 · Warp ${warp.toFixed(1)} 巡航`,
        detail: `时空压缩表观航速 ${speedC.toFixed(1)} c，跨越 ${directDistLy.toFixed(3)} 光年`,
        distanceLy: directDistLy,
        distanceKm: directDistLy * LY_IN_KM,
        deltaVKmS: 0,
        coordTimeSec: tSec,
        properTimeSec: tSec,
        kind: 'warp',
      },
      {
        label: `结束${driveName}巡航并切入目标标准轨道`,
        detail: `脉冲引擎微调入轨 ${destination.zh}，Δv = ${(impulseDvKmS / 2).toFixed(1)} km/s`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: impulseDvKmS / 2,
        coordTimeSec: 600,
        properTimeSec: 600,
        kind: 'burn',
      },
    ],
    color: '#60a5fa',
    notes,
  };
}

/**
 * 4. HYPERSPACE JUMP (STAR WARS HYPERDRIVE CLASS)
 */
export function computeHyperspaceRoute(
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  options: PlanOptions = {},
): RoutePlan {
  const shipDv = options.shipDeltaVOverrideKmS ?? computeShipDeltaVKmS(ship);
  const directDistLy = distanceLy(origin.posLy, destination.posLy);
  const hasHyper = ship.supportedModes.includes('hyperspace');
  const hClass = Math.max(0.1, options.hyperdriveClass ?? ship.hyperdriveClass ?? 1.0);

  // Calibrated to Star Wars lore: Class 1.0 crosses ~50,000 ly galaxy in ~7 days (~300 ly/hour -> ~2.6e6 c)
  const baseLyPerHour = 300;
  const effectiveLyPerHour = baseLyPerHour / hClass;
  const speedC = effectiveLyPerHour * 8766; // ly/year = multiples of c
  const transitSec = Math.max(120, (directDistLy / effectiveLyPerHour) * 3600);
  const calcSec = 180; // navicomputer astrogation calculation time
  const sublightDv = 25.0;

  // Slightly curved hyperspace lane via 1 astrogation waypoint
  const pts: Vec3[] = [];
  const dir: Vec3 = [
    destination.posLy[0] - origin.posLy[0],
    destination.posLy[1] - origin.posLy[1],
    destination.posLy[2] - origin.posLy[2],
  ];
  const bend: Vec3 = [-dir[1] * 0.08, dir[0] * 0.08, dir[2] * 0.04];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const s = Math.sin(Math.PI * t);
    pts.push([
      origin.posLy[0] + dir[0] * t + bend[0] * s,
      origin.posLy[1] + dir[1] * t + bend[1] * s,
      origin.posLy[2] + dir[2] * t + bend[2] * s,
    ]);
  }

  const notes: string[] = [
    `超空间引擎等级 Class ${hClass.toFixed(1)}（数值越小越快），有效巡航速度约 ${effectiveLyPerHour.toFixed(0)} 光年/小时（${(speedC / 1e6).toFixed(2)}×10⁶ c）。`,
    '跃迁前必须由领航计算机避开大质量恒星与黑洞的质量阴影（Mass Shadow）。',
  ];
  if (!hasHyper) {
    notes.unshift(
      `当前飞船「${ship.zh}」未装配超空间引擎，以下为 Class ${hClass.toFixed(1)} 超空间推演。`,
    );
  }

  return {
    id: `hyperspace-${origin.id}-${destination.id}`,
    title: `超空间跃迁 · Class ${hClass.toFixed(1)}`,
    subtitle: `航速 ${effectiveLyPerHour.toFixed(0)} ly/h · 避让质量阴影`,
    mode: 'hyperspace',
    origin,
    destination,
    ship,
    directDistanceLy: directDistLy,
    pathDistanceLy: directDistLy * 1.03,
    requiredDeltaVKmS: sublightDv,
    shipDeltaVKmS: shipDv,
    deltaVUtilization: sublightDv / Math.max(0.01, shipDv),
    feasible: hasHyper && shipDv >= sublightDv,
    feasibilityNote: hasHyper
      ? `超空间导航计算机就绪（亚光速离轨 Δv = ${sublightDv} km/s）`
      : '当前舰船无超空间引擎（建议切换千年隼号）',
    propellantNeededTons: computePropellantNeededTons(ship, sublightDv),
    coordTimeSec: transitSec + calcSec,
    properTimeSec: transitSec + calcSec,
    peakVelKmS: speedC * C_KM_S,
    peakBeta: speedC,
    peakGamma: 1,
    pointsLy: pts,
    pointTimesSec: sampleLinearTimes(pts.length, transitSec + calcSec),
    steps: [
      {
        label: '领航计算机计算超空间坐标',
        detail: `脱离 ${origin.zh} 质量阴影区，亚光速 Δv = ${(sublightDv / 2).toFixed(1)} km/s`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: sublightDv / 2,
        coordTimeSec: calcSec,
        properTimeSec: calcSec,
        kind: 'burn',
      },
      {
        label: `Class ${hClass.toFixed(1)} 超空间隧道跃迁`,
        detail: `沿星际超空间航道跨越 ${directDistLy.toFixed(3)} 光年`,
        distanceLy: directDistLy * 1.03,
        distanceKm: directDistLy * 1.03 * LY_IN_KM,
        deltaVKmS: 0,
        coordTimeSec: transitSec,
        properTimeSec: transitSec,
        kind: 'hyperspace',
      },
      {
        label: '脱离超空间并切入目标实空间',
        detail: `抵达 ${destination.zh} 外缘质量阴影界限，亚光速制动 Δv = ${(sublightDv / 2).toFixed(1)} km/s`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: sublightDv / 2,
        coordTimeSec: 120,
        properTimeSec: 120,
        kind: 'burn',
      },
    ],
    color: '#c084fc',
    notes,
  };
}

/**
 * 5. WORMHOLE NETWORK ROUTER (DIJKSTRA OVER REAL BODIES + WORMHOLE BRIDGES)
 */
export function computeWormholeRoute(
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  allBodies: CelestialBody[],
  wormholes: WormholeLink[],
  options: PlanOptions = {},
): RoutePlan {
  const shipDv = computeShipDeltaVKmS(ship);
  const directDistLy = distanceLy(origin.posLy, destination.posLy);

  // Resolve wormhole endpoints against catalog (by exact id or name match)
  const findBody = (idOrName: string): CelestialBody | undefined => {
    const low = idOrName.toLowerCase();
    return (
      allBodies.find((b) => b.id.toLowerCase() === low) ||
      allBodies.find((b) => b.name.toLowerCase().includes(low)) ||
      (low === 'hyg-8096'
        ? allBodies.find((b) => b.name.toLowerCase().includes('tau ceti'))
        : undefined)
    );
  };

  // Build graph of wormhole anchor nodes + origin + destination
  const nodesMap = new Map<string, CelestialBody>();
  nodesMap.set(origin.id, origin);
  nodesMap.set(destination.id, destination);

  const validLinks: Array<{ link: WormholeLink; a: CelestialBody; b: CelestialBody }> = [];
  for (const wh of wormholes) {
    const a = findBody(wh.fromId);
    const b = findBody(wh.toId);
    if (a && b) {
      nodesMap.set(a.id, a);
      nodesMap.set(b.id, b);
      validLinks.push({ link: wh, a, b });
    }
  }

  const nodeIds = Array.from(nodesMap.keys());
  const sublightSpeedLyPerSec = Math.max(100, shipDv * 0.25) / LY_IN_KM; // sublight approach

  // Dijkstra minimizing total travel time
  const distTime = new Map<string, number>();
  const prev = new Map<string, { from: string; wormhole?: WormholeLink }>();
  const visited = new Set<string>();
  for (const id of nodeIds) distTime.set(id, Infinity);
  distTime.set(origin.id, 0);

  while (visited.size < nodeIds.length) {
    let u: string | null = null;
    let best = Infinity;
    for (const id of nodeIds) {
      if (!visited.has(id) && (distTime.get(id) ?? Infinity) < best) {
        best = distTime.get(id) ?? Infinity;
        u = id;
      }
    }
    if (!u || best === Infinity) break;
    visited.add(u);
    if (u === destination.id) break;

    const uBody = nodesMap.get(u)!;
    // Wormhole edges
    for (const { link, a, b } of validLinks) {
      let vBody: CelestialBody | null = null;
      if (a.id === u) vBody = b;
      else if (b.id === u) vBody = a;
      if (vBody && !visited.has(vBody.id)) {
        const alt = best + link.transitSeconds;
        if (alt < (distTime.get(vBody.id) ?? Infinity)) {
          distTime.set(vBody.id, alt);
          prev.set(vBody.id, { from: u, wormhole: link });
        }
      }
    }

    // Sublight approach edges to all other nodes
    for (const v of nodeIds) {
      if (visited.has(v) || v === u) continue;
      const vBody = nodesMap.get(v)!;
      const dLy = distanceLy(uBody.posLy, vBody.posLy);
      const tEdge = dLy / sublightSpeedLyPerSec;
      const alt = best + tEdge;
      if (alt < (distTime.get(v) ?? Infinity)) {
        distTime.set(v, alt);
        prev.set(v, { from: u });
      }
    }
  }

  // Reconstruct path
  const chain: Array<{
    from: CelestialBody;
    to: CelestialBody;
    wormhole?: WormholeLink | undefined;
  }> = [];
  let curr = destination.id;
  while (curr !== origin.id) {
    const p = prev.get(curr);
    if (!p) break;
    chain.unshift({
      from: nodesMap.get(p.from)!,
      to: nodesMap.get(curr)!,
      wormhole: p.wormhole,
    });
    curr = p.from;
  }

  const pts: Vec3[] = [];
  const pointTimesSec: number[] = [];
  const steps: RouteSegment[] = [];
  let totalDv = 0;
  let totalTime = 0;
  let wormholeCount = 0;
  let hyperlaneCount = 0;
  let sublightDistLy = 0;
  const launch = options.launchEpochMs ?? Date.now();
  const lookup = options.bodyLookup ?? new Map(allBodies.map((body) => [body.id, body]));
  const reference = options.ephemerisReferenceMs ?? launch;
  const encounters: LocalOrbitConic[] = [];
  let departure: LocalOrbitConic | undefined;
  let arrival: LocalOrbitConic | undefined;

  for (const seg of chain) {
    const legOptions: PlanOptions = {
      ...options,
      ...(arrival && { waypointOrbit: arrival }),
      ...(seg.to.id !== destination.id && { targetCaptureMode: 'circular' }),
    };
    const toward = subtract(seg.to.posLy, seg.from.posLy);
    const leave = cruiseEndpoint(seg.from, true, legOptions, toward);
    const reach = cruiseEndpoint(seg.to, false, legOptions, scale(toward, -1));
    if (!leave || !reach) break;
    const dLy = distanceLy(seg.from.posLy, seg.to.posLy);
    const departureSec = totalTime;
    const legEpoch = launch + departureSec * 1000;
    let segPts: Vec3[];
    let segTimes: number[];
    if (seg.wormhole) {
      const hyperlane = seg.wormhole.kind === 'hyperlane';
      if (hyperlane) hyperlaneCount++;
      else wormholeCount++;
      const departureCenter = catalogStateAt(seg.from, legEpoch, reference, lookup, options.ephemeris);
      const arrivalCenter = catalogStateAt(seg.to, legEpoch + seg.wormhole.transitSeconds * 1000, reference, lookup, options.ephemeris);
      const departureDv = norm(leave.state.velocityKmS);
      const arrivalDv = reach.spec.isFlyby ? 0 : norm(reach.state.velocityKmS);
      const gateDv = departureDv + arrivalDv;
      segPts = sampleLine(scale(add(departureCenter.positionKm, leave.state.positionKm), 1 / LY_IN_KM),
        scale(add(arrivalCenter.positionKm, reach.state.positionKm), 1 / LY_IN_KM), 24);
      segTimes = sampleLinearTimes(segPts.length, seg.wormhole.transitSeconds);
      departure ??= { ...leave.spec, burnDvKmS: departureDv, centerLy: scale(departureCenter.positionKm, 1 / LY_IN_KM) };
      arrival = { ...reach.spec, burnDvKmS: arrivalDv, centerLy: scale(arrivalCenter.positionKm, 1 / LY_IN_KM) };
      totalDv += gateDv;
      totalTime += seg.wormhole.transitSeconds;
      steps.push({
        label: `${hyperlane ? '使用超空间航道' : '穿越虫洞'}：${seg.wormhole.zh}`,
        detail: hyperlane
          ? `${seg.from.zh} → ${seg.to.zh}（${dLy.toFixed(1)} 光年）`
          : `${seg.from.zh} → ${seg.to.zh}（喉部半径 ${seg.wormhole.throatRadiusKm} km，跨越 ${dLy.toFixed(1)} 光年）`,
        distanceLy: dLy,
        distanceKm: dLy * LY_IN_KM,
        deltaVKmS: gateDv,
        coordTimeSec: seg.wormhole.transitSeconds,
        properTimeSec: seg.wormhole.transitSeconds,
        kind: 'wormhole',
      });
    } else {
      sublightDistLy += dLy;
      // Use constant accel or Hohmann-like Δv for approach leg
      const approach = computeConstantAccelRoute(seg.from, seg.to, ship, { ...legOptions, launchEpochMs: legEpoch,
        ephemerisReferenceMs: reference, bodyLookup: lookup });
      if (!approach.pointsLy.length || !approach.patchedConics?.departure || !approach.patchedConics.arrival) break;
      segPts = approach.pointsLy;
      segTimes = approach.pointTimesSec;
      departure ??= approach.patchedConics.departure;
      arrival = approach.patchedConics.arrival;
      totalDv += approach.requiredDeltaVKmS;
      totalTime += approach.coordTimeSec;
      steps.push({
        label: `常规接驳：${seg.from.zh} → ${seg.to.zh}`,
        detail: `常规推进接驳，距离 ${dLy < 0.01 ? `${(dLy / AU_IN_LY).toFixed(2)} AU` : `${dLy.toFixed(2)} ly`}，需 Δv = ${approach.requiredDeltaVKmS.toFixed(1)} km/s`,
        distanceLy: dLy,
        distanceKm: dLy * LY_IN_KM,
        deltaVKmS: approach.requiredDeltaVKmS,
        coordTimeSec: approach.coordTimeSec,
        properTimeSec: approach.properTimeSec,
        kind: 'burn',
      });
    }
    if (seg.to.id !== destination.id) encounters.push({ ...arrival, epochOffsetSec: totalTime });
    const firstIndex = pts.length > 0 ? 1 : 0;
    for (let i = firstIndex; i < segPts.length; i++) {
      pts.push(segPts[i]!);
      pointTimesSec.push(departureSec + segTimes[i]!);
    }
  }

  const needsWormholeShield = wormholeCount > 0 && !ship.wormholeCapable;
  const complete = arrival?.bodyId === destination.id && pts.length > 1;
  const feasible = complete && !needsWormholeShield && shipDv >= totalDv;
  const traversalCounts = [wormholeCount ? `虫洞 ${wormholeCount} 段` : '', hyperlaneCount ? `超空间航道 ${hyperlaneCount} 段` : ''].filter(Boolean).join(' · ');
  const notes: string[] = [
    traversalCounts
      ? `经由 ${traversalCounts}，常规空间航行 ${sublightDistLy < 0.01 ? `${(sublightDistLy / AU_IN_LY).toFixed(2)} AU` : `${sublightDistLy.toFixed(2)} 光年`}。`
      : '起点与终点之间暂无更快的科幻航道，使用常规推进接驳。',
  ];
  if (needsWormholeShield) {
    notes.unshift(
      `当前舰船「${ship.zh}」未配备潮汐力护盾，无法安全穿越虫洞（建议切换永恒号 / 罗西南特号 / 企业号）。`,
    );
  }

  return {
    id: `wormhole-${origin.id}-${destination.id}`,
    title: '科幻航道网络',
    subtitle: traversalCounts || '常规推进接驳',
    mode: 'wormhole',
    origin,
    destination,
    ship,
    directDistanceLy: directDistLy,
    pathDistanceLy: sublightDistLy,
    requiredDeltaVKmS: totalDv,
    shipDeltaVKmS: shipDv,
    deltaVUtilization: totalDv / Math.max(0.01, shipDv),
    feasible,
    feasibilityNote: feasible
      ? `航线可行（总需 Δv = ${totalDv.toFixed(1)} km/s）`
      : needsWormholeShield
        ? '舰船不支持虫洞穿越'
        : `常规接驳段 Δv 不足（需 ${totalDv.toFixed(1)} km/s）`,
    propellantNeededTons: computePropellantNeededTons(ship, totalDv),
    coordTimeSec: totalTime,
    properTimeSec: totalTime,
    peakVelKmS: (directDistLy * LY_IN_KM) / Math.max(1, totalTime),
    peakBeta: directDistLy / Math.max(1e-6, totalTime / SEC_PER_YEAR),
    peakGamma: 1,
    pointsLy: complete ? pts : [],
    pointTimesSec: complete ? pointTimesSec : [],
    ...(complete && departure && arrival && { patchedConics: { departure, arrival }, arrivalFlyby: arrival.isFlyby, encounterOrbits: encounters }),
    steps,
    color: '#a855f7',
    notes,
  };
}

/**
 * Compute route for any chosen PropulsionMode.
 */
export function computeRoute(
  mode: PropulsionMode,
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  allBodies: CelestialBody[],
  wormholes: WormholeLink[],
  options: PlanOptions = {},
): RoutePlan {
  const launchEpochMs = options.launchEpochMs ?? Date.now();
  const lookup = options.bodyLookup ?? new Map(allBodies.map((body) => [body.id, body]));
  const reference = options.ephemerisReferenceMs ?? launchEpochMs;
  const route = planRoute(mode, origin, destination, ship, allBodies, wormholes, {
    ...options,
    launchEpochMs,
    ephemerisReferenceMs: reference,
    bodyLookup: lookup,
  });
  const fictional =
    mode === 'warp' || mode === 'jump' || mode === 'hyperspace' || mode === 'wormhole';
  if (fictional && mode !== 'wormhole' && route.pointsLy.length > 1) {
    const toward = subtract(destination.posLy, origin.posLy);
    const departure = cruiseEndpoint(origin, true, options, toward);
    const arrival = cruiseEndpoint(destination, false, options, scale(toward, -1));
    if (departure && arrival) {
      const launchCenter = catalogStateAt(origin, launchEpochMs, reference, lookup, options.ephemeris);
      const arrivalEpoch = launchEpochMs + route.coordTimeSec * 1000;
      const arrivalCenter = catalogStateAt(destination, arrivalEpoch, reference, lookup, options.ephemeris);
      const from = scale(add(launchCenter.positionKm, departure.state.positionKm), 1 / LY_IN_KM);
      const to = scale(add(arrivalCenter.positionKm, arrival.state.positionKm), 1 / LY_IN_KM);
      route.pointsLy = route.pointsLy.map((point, i, points) => {
        const fraction = mode === 'jump' && i === 1 ? 0 : i / (points.length - 1);
        const old = lerpVec3(points[0]!, points.at(-1)!, fraction);
        return add(lerpVec3(from, to, fraction), subtract(point, old));
      });
      route.steps = route.steps.filter((step) => step.kind !== 'burn');
      const arrivalDv = arrival.spec.isFlyby ? 0 : norm(arrival.state.velocityKmS);
      const departureDv = norm(departure.state.velocityKmS);
      const impulse = (body: CelestialBody, dv: number, out: boolean): RouteSegment => ({
        label: `${body.zh} · ${out ? '离轨进入科幻巡航' : '抵达轨道速度匹配'}`,
        detail: `按科幻引擎可在轨道高度启动的规则估算 · Δv ${dv.toFixed(2)} km/s`,
        coordTimeSec: 0, properTimeSec: 0, distanceLy: 0, distanceKm: 0, deltaVKmS: dv, kind: 'burn',
      });
      route.steps.unshift(impulse(origin, departureDv, true));
      if (!arrival.spec.isFlyby) route.steps.push(impulse(destination, arrivalDv, false));
      route.steps[1]!.coordTimeSec = route.coordTimeSec;
      route.steps[1]!.properTimeSec = route.properTimeSec;
      route.requiredDeltaVKmS = departureDv + arrivalDv;
      route.deltaVUtilization = route.requiredDeltaVKmS / Math.max(0.01, route.shipDeltaVKmS);
      route.propellantNeededTons = computePropellantNeededTons(ship, route.requiredDeltaVKmS);
      route.feasible = ship.supportedModes.includes(mode) && route.requiredDeltaVKmS <= route.shipDeltaVKmS;
      route.feasibilityNote = route.feasible ? '科幻巡航与两端入轨预算可用' : '载具能力或出入轨 Δv 不足';
      route.arrivalFlyby = arrival.spec.isFlyby;
      route.patchedConics = {
        departure: { ...departure.spec, burnDvKmS: departureDv, centerLy: scale(launchCenter.positionKm, 1 / LY_IN_KM) },
        arrival: { ...arrival.spec, burnDvKmS: arrivalDv, centerLy: scale(arrivalCenter.positionKm, 1 / LY_IN_KM) },
      };
    }
  }
  if (mode !== 'nbody_maneuver' && route.pointsLy.length > 1 &&
    (!route.patchedConics?.departure || !route.patchedConics.arrival)) {
    const reason = '航线端点缺少停泊轨道所需的质量、半径或轨道解。已保留理论航线，端点入轨与燃烧结果仅供参考。';
    return { ...route, launchEpochMs, feasible: false, feasibilityNote: reason,
      notes: [reason, ...route.notes] };
  }
  return {
    ...route,
    launchEpochMs,
    ...(fictional ? { notes: ['科幻航行模型使用作品规则估算航程与耗时。', ...route.notes] } : {}),
  };
}

function planRoute(
  mode: PropulsionMode,
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  allBodies: CelestialBody[],
  wormholes: WormholeLink[],
  options: PlanOptions,
): RoutePlan {
  const route = planRouteRaw(mode, origin, destination, ship, allBodies, wormholes, options);
  return attachExactRouteTimes(route, options.launchEpochMs ?? route.launchEpochMs ?? Date.now());
}

export function computeItinerary(
  mode: PropulsionMode,
  stops: readonly [CelestialBody, ...CelestialBody[], CelestialBody],
  ship: ShipSpec,
  allBodies: CelestialBody[],
  wormholes: WormholeLink[],
  options: PlanOptions = {},
): RoutePlan {
  const origin = stops[0];
  const destination = stops[stops.length - 1]!;
  const engine = rangeLimitedEngine(mode, ship);
  if (stops.length === 2 && options.autoWaypoints !== false && engine &&
      distanceLy(origin.posLy, destination.posLy) > engine.rangeLy) {
    const candidates = allBodies.filter(body => !body.isBarycenter && !body.orbit?.fixed &&
      (body.kind === 'star' || ['solar_star', 'nearby_star', 'bright_star', 'exoplanet_host'].includes(body.category)) &&
      endpointOrbit(body, true, {}) && endpointOrbit(body, false, {}));
    const via = findRangeWaypoints(origin, destination, candidates, engine.rangeLy);
    if (via?.length) {
      const plan = computeItinerary(mode, [origin, ...via, destination], ship, allBodies, wormholes,
        { ...options, autoWaypoints: false, waypointRefuelTons: [] });
      return { ...plan, autoWaypoints: via, notes: [`自动规划 ${via.length} 个途经点（优先减少航段数，不安排补给）。`, ...plan.notes] };
    }
    const plan = computeRoute(mode, origin, destination, ship, allBodies, wormholes, options);
    const reason = `星表中未找到每段均在 ${engine.rangeLy} 光年内的中转路线。`;
    return { ...plan, subtitle: reason, feasibilityNote: reason, notes: [reason, ...plan.notes] };
  }
  if (stops.length === 2 || mode === 'nbody_maneuver') {
    return computeRoute(mode, origin, destination, ship, allBodies, wormholes, options);
  }
  const launchEpochMs = options.launchEpochMs ?? Date.now();
  const bodyLookup = options.bodyLookup ?? new Map(allBodies.map((body) => [body.id, body]));
  const budget = options.shipDeltaVOverrideKmS ?? computeShipDeltaVKmS(ship);
  const payloadTons = options.refuelPayloadTons ?? ship.orbitalDepot?.defaultPayloadTons ?? 0;
  const dryTons = Math.max(0.001, ship.dryMassTons) + Math.max(0, payloadTons);
  const capacity = ship.propellantMassTons;
  const exhaust = ship.exhaustVelKmS;
  const fullBudget = exhaust * Math.log1p(capacity / dryTons);
  const refillAmounts = options.waypointRefuelTons?.slice(0, stops.length - 2) ?? [];
  const refueling = refillAmounts.some((tons) => Number.isFinite(tons) && tons > 0);
  const canRefuel = !ship.kickStage && exhaust > 0 && budget <= fullBudget + 1e-8;
  const fuelStops: NonNullable<RoutePlan['itineraryFuel']>['stops'] = [];
  let availableDv = budget;
  let suppliedDv = 0;
  let suppliedTons = 0;
  let spentTons = 0;
  let peakUtilization = 0;
  let firstUnreachableLeg = 0;
  const remainingTons = () => dryTons * Math.expm1(availableDv / exhaust);
  const pointsLy: Vec3[] = [];
  const pointTimesSec: number[] = [];
  const pointSpeedsKmS: number[] = [];
  const steps: RouteSegment[] = [];
  const legs: NonNullable<RoutePlan['legs']> = [];
  const notes: string[] = [];
  let elapsed = 0;
  let properTime = 0;
  let deltaV = 0;
  let pathDistance = 0;
  let peak = 0;
  let gamma = 1;
  let failure = '';
  let feasible = true;
  let last: RoutePlan | undefined;
  let firstDeparture: LocalOrbitConic | undefined;
  const encounters: LocalOrbitConic[] = [];
  for (let index = 1; index < stops.length; index++) {
    const from = stops[index - 1]!;
    const to = stops[index]!;
    const availableTons = refillAmounts[index - 2] ?? 0;
    if (refueling && canRefuel && feasible && Number.isFinite(availableTons) && availableTons > 0) {
      const arrivalTons = remainingTons();
      const receivedTons = Math.min(availableTons, Math.max(0, capacity - arrivalTons));
      const departureTons = arrivalTons + receivedTons;
      const addedDv = exhaust * Math.log1p(receivedTons / (dryTons + arrivalTons));
      availableDv += addedDv;
      suppliedDv += addedDv;
      suppliedTons += receivedTons;
      fuelStops.push({
        waypointIndex: index - 2,
        bodyName: from.zh,
        availableTons,
        receivedTons,
        departureTons,
      });
    }
    if (from.id === to.id) continue;
    const legBudget = refueling && canRefuel ? availableDv : Math.max(0, budget - deltaV);
    const legOptions: PlanOptions = {
      ...options,
      bodyLookup,
      ephemerisReferenceMs: options.ephemerisReferenceMs ?? launchEpochMs,
      ...(last?.patchedConics?.arrival && { waypointOrbit: last.patchedConics.arrival }),
      launchEpochMs: launchEpochMs + elapsed * 1000,
      shipDeltaVOverrideKmS: legBudget,
      repeatJump: mode === 'jump' && index > 1,
      ...(index < stops.length - 1 && options.targetCaptureMode === 'flyby'
        ? { targetCaptureMode: 'auto' as const }
        : {}),
    };
    let segment = computeRoute(mode, from, to, ship, allBodies, wormholes, legOptions);
    const parking = legOptions.waypointOrbit;
    if (parking && !segment.pointsLy.length && (mode === 'constant_accel' || mode === 'accel_coast_decel' || mode === 'wormhole')) {
      const start = parkingStateOnBasis(parking);
      const semimajor = (parking.bodyRadiusKm + parking.periAltKm) / (1 - parking.ecc);
      const period = 2 * Math.PI * Math.sqrt(semimajor ** 3 / parking.muKm3S2);
      const axes = parking.basis ?? parkingBasis([0, 0, 0, 0]);
      for (let attempt = 1; attempt < 16; attempt++) {
        const wait = period * attempt / 16;
        const state = propagateKepler(start, wait, parking.muKm3S2);
        if (!state) break;
        const anomaly = Math.atan2(dot(state.positionKm, axes[1]), dot(state.positionKm, axes[0])) * 180 / Math.PI;
        const next = computeRoute(mode, from, to, ship, allBodies, wormholes, {
          ...legOptions, launchEpochMs: launchEpochMs + (elapsed + wait) * 1000,
          waypointOrbit: { ...parking, burnAnomalyDeg: (anomaly + 360) % 360 },
        });
        if (!next.pointsLy.length) continue;
        for (let sample = 1; sample <= 8; sample++) {
          const dt = wait * sample / 8;
          const coast = propagateKepler(start, dt, parking.muKm3S2)!;
          const center = catalogStateAt(from, launchEpochMs + (elapsed + dt) * 1000, legOptions.ephemerisReferenceMs!, bodyLookup, legOptions.ephemeris);
          const position = scale(add(center.positionKm, coast.positionKm), 1 / LY_IN_KM);
          pathDistance += distanceLy(pointsLy.at(-1)!, position);
          pointsLy.push(position);
          pointTimesSec.push(elapsed + dt);
          pointSpeedsKmS.push(norm(add(center.velocityKmS, coast.velocityKmS)));
        }
        steps.push({ label: `${from.zh} · 沿停泊轨道滑行至离轨点`, detail: '等待到达可向下一航段点火的位置',
          coordTimeSec: wait, properTimeSec: wait, deltaVKmS: 0, distanceLy: 0, distanceKm: 0, kind: 'coast' });
        elapsed += wait;
        properTime += wait;
        segment = next;
        break;
      }
    }
    if (!last) firstDeparture = segment.patchedConics?.departure;
    last = segment;
    if (
      segment.pointsLy.length < 2 ||
      !Number.isFinite(segment.coordTimeSec) ||
      segment.coordTimeSec <= 0
    ) {
      failure = `第 ${index} 段（${from.zh} → ${to.zh}）无法规划。 ${segment.feasibilityNote}`;
      break;
    }
    if (segment.patchedConics?.arrival && index < stops.length - 1) {
      encounters.push({ ...segment.patchedConics.arrival, epochOffsetSec: elapsed + (segment.patchedConics.arrival.epochOffsetSec ?? segment.coordTimeSec) });
    }
    for (const encounter of segment.encounterOrbits ?? []) {
      encounters.push({ ...encounter, epochOffsetSec: elapsed + (encounter.epochOffsetSec ?? 0) });
    }
    legs.push({
      origin: from,
      destination: to,
      startSec: elapsed,
      endSec: elapsed + segment.coordTimeSec,
      firstStep: steps.length,
      stepCount: segment.steps.length,
      ...(segment.speedReferenceBodyId && { speedReferenceBodyId: segment.speedReferenceBodyId }),
    });
    for (const step of segment.steps)
      steps.push({ ...step, label: `第 ${index} 段 · ${step.label}` });
    for (let sample = 0; sample < segment.pointsLy.length; sample++) {
      if (sample === 0 && pointsLy.length && distanceLy(pointsLy.at(-1)!, segment.pointsLy[0]!) * LY_IN_KM > 0.02) {
        failure = `第 ${index} 段与上一段未在同一停泊轨道状态交接。`;
        break;
      }
      if (sample === 0 && pointsLy.length) continue;
      pointsLy.push(segment.pointsLy[sample]!);
      pointTimesSec.push(
        elapsed +
          (segment.pointTimesSec[sample] ??
            (segment.coordTimeSec * sample) / (segment.pointsLy.length - 1)),
      );
      pointSpeedsKmS.push(segment.pointSpeedsKmS?.[sample] ?? segment.peakVelKmS);
    }
    if (failure) break;
    for (const note of segment.notes) notes.push(`第 ${index} 段 · ${note}`);
    elapsed += segment.coordTimeSec;
    properTime += segment.properTimeSec;
    pathDistance += segment.pathDistanceLy;
    deltaV += segment.requiredDeltaVKmS;
    peak = Math.max(peak, segment.peakVelKmS);
    gamma = Math.max(gamma, segment.peakGamma);
    if (refueling && canRefuel) {
      const legDv = segment.requiredDeltaVKmS;
      peakUtilization = Math.max(peakUtilization, legDv / Math.max(1e-12, legBudget));
      const canReach = segment.feasible && legDv <= legBudget;
      if (feasible && canReach) {
        const departureTons = remainingTons();
        availableDv = Math.max(0, legBudget - legDv);
        spentTons += departureTons - remainingTons();
      } else {
        firstUnreachableLeg ||= index;
        availableDv = 0;
      }
      feasible &&= canReach;
    } else {
      feasible &&= segment.feasible;
    }
  }
  if (!last) return computeRoute(mode, origin, destination, ship, allBodies, wormholes, options);
  const valid = !failure && elapsed > 0;
  const sufficient = deltaV <= budget;
  const exactLaunch = toEpochMsBigInt(launchEpochMs);
  const exactDuration = secondsToMillisecondsBigInt(elapsed);
  const exactArrival = addSecondsToEpochMsBigInt(launchEpochMs, elapsed);
  const exactPointEpochs = exactLaunch === undefined
    ? undefined
    : pointTimesSec.map((seconds) => addSecondsToEpochMsBigInt(exactLaunch, seconds));
  const plan: RoutePlan = {
    id: `itinerary-${stops.map(({ id }) => id).join('-')}`,
    title: '多段航线',
    subtitle: `${stops.length - 2} 个途经点 · ${legs.length} 个航段`,
    mode,
    origin,
    destination,
    ship,
    launchEpochMs,
    legs,
    encounterOrbits: valid ? encounters : [],
    directDistanceLy: distanceLy(origin.posLy, destination.posLy),
    pathDistanceLy: pathDistance,
    requiredDeltaVKmS: deltaV,
    shipDeltaVKmS: budget + suppliedDv,
    deltaVUtilization: refueling && canRefuel ? peakUtilization : deltaV / Math.max(0.01, budget),
    feasible: valid && feasible && (refueling ? canRefuel : sufficient),
    feasibilityNote:
      failure ||
      (refueling
        ? !canRefuel
          ? '当前载具或出发补给模式无法计算途经点加注'
          : firstUnreachableLeg
            ? `第 ${firstUnreachableLeg} 段无法抵达，后续补给尚不可用`
            : '各航段均在出发时的推进剂预算内'
        : !sufficient
        ? `全程 Δv 超出预算，尚缺 ${(deltaV - budget).toLocaleString(undefined, { maximumFractionDigits: 2 })} km/s`
        : feasible
          ? '全程 Δv 在飞船预算内'
          : '至少一个航段超出飞船的航行能力'),
    propellantNeededTons: refueling && canRefuel ? spentTons : computePropellantNeededTons(ship, deltaV),
    coordTimeSec: elapsed,
    ...(exactDuration === undefined ? {} : { coordTimeMsBigInt: exactDuration }),
    ...(exactLaunch === undefined ? {} : { launchEpochMsBigInt: exactLaunch }),
    ...(exactArrival === undefined ? {} : { arrivalEpochMsBigInt: exactArrival }),
    ...(exactPointEpochs?.every((epoch): epoch is bigint => epoch !== undefined) ? { pointEpochMsBigInt: exactPointEpochs } : {}),
    properTimeSec: properTime,
    peakVelKmS: peak,
    peakBeta: peak / C_KM_S,
    peakGamma: gamma,
    pointsLy: valid ? pointsLy : [],
    pointTimesSec: valid ? pointTimesSec : [],
    pointSpeedsKmS: valid ? pointSpeedsKmS : [],
    steps,
    notes,
    color: last.color,
  };
  if (last.arrivalFlyby !== undefined) plan.arrivalFlyby = last.arrivalFlyby;
  if (valid && (firstDeparture || last.patchedConics?.arrival)) {
    const finalEncounter = last.patchedConics?.arrival;
    const arrival = finalEncounter?.epochOffsetSec === undefined ? finalEncounter :
      { ...finalEncounter, epochOffsetSec: elapsed - last.coordTimeSec + finalEncounter.epochOffsetSec };
    plan.patchedConics = { ...(firstDeparture && { departure: firstDeparture }), ...(arrival && { arrival }) };
  }
  if (refueling && canRefuel) {
    plan.itineraryFuel = {
      suppliedTons,
      arrivalTons: plan.feasible ? remainingTons() : null,
      stops: fuelStops,
    };
  }
  if (!refueling && valid && (mode === 'constant_accel' || mode === 'accel_coast_decel')) {
    const mass = computeSublightMass(ship, steps, deltaV, budget);
    if (mass) plan.sublightMass = mass;
  }
  return plan;
}

function attachExactRouteTimes(route: RoutePlan, launchMs: number): RoutePlan {
  const exactLaunch = toEpochMsBigInt(route.launchEpochMs ?? launchMs);
  const exactDuration = secondsToMillisecondsBigInt(route.coordTimeSec);
  const exactArrival = addSecondsToEpochMsBigInt(route.launchEpochMs ?? launchMs, route.coordTimeSec);
  const pointEpochs = exactLaunch === undefined
    ? undefined
    : route.pointTimesSec.map((seconds) => addSecondsToEpochMsBigInt(exactLaunch, seconds));
  const steps = route.steps.map((step) => {
    const duration = secondsToMillisecondsBigInt(step.coordTimeSec);
    return duration === undefined ? step : { ...step, coordTimeMsBigInt: duration };
  });
  return {
    ...route,
    launchEpochMs: route.launchEpochMs ?? launchMs,
    steps,
    ...(exactLaunch === undefined ? {} : { launchEpochMsBigInt: exactLaunch }),
    ...(exactDuration === undefined ? {} : { coordTimeMsBigInt: exactDuration }),
    ...(exactArrival === undefined ? {} : { arrivalEpochMsBigInt: exactArrival }),
    ...(pointEpochs?.every((epoch): epoch is bigint => epoch !== undefined) ? { pointEpochMsBigInt: pointEpochs } : {}),
  };
}

function planRouteRaw(
  mode: PropulsionMode,
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  allBodies: CelestialBody[],
  wormholes: WormholeLink[],
  options: PlanOptions,
): RoutePlan {
  switch (mode) {
    case 'hohmann':
      return computeHohmannRoute(origin, destination, ship, options, allBodies);
    case 'constant_accel':
    case 'accel_coast_decel':
      return computeConstantAccelRoute(origin, destination, ship, options, mode);
    case 'nbody_maneuver':
      return computeNBodyManeuverRoute(origin, destination, ship, {
        systemBodies: allBodies,
        ...(options.ephemeris && { ephemeris: options.ephemeris }),
        parkingAltKm: options.nbodyParams?.parkingAltKm ?? 400,
        burnPhaseDeg: options.nbodyParams?.burnPhaseDeg ?? 0,
        ...(options.originOrbitEcc !== undefined && { parkingEcc: options.originOrbitEcc }),
        ...(options.departureOrientation && { departureOrientation: options.departureOrientation }),
        nodes: options.nbodyParams?.nodes ?? [
          {
            id: 'node-1',
            label: '离轨加速',
            tDays: 0,
            progradeKmS: 3.12,
            normalKmS: 0,
            radialKmS: 0,
          },
        ],
        horizonDays: options.nbodyParams?.horizonDays ?? 30,
        ...(options.nbodyParams?.positionToleranceM !== undefined
          ? { positionToleranceM: options.nbodyParams.positionToleranceM }
          : {}),
        ...(options.nbodyParams?.maxStepSec !== undefined
          ? { maxStepSec: options.nbodyParams.maxStepSec }
          : {}),
        launchEpochMs: options.launchEpochMs ?? Date.now(),
        ...(options.shipDeltaVOverrideKmS !== undefined
          ? { shipDeltaVOverrideKmS: options.shipDeltaVOverrideKmS }
          : {}),
      });
    case 'jump':
    case 'warp': {
      const engine = ship.engines?.find((e) => e.mode === mode);
      const route = computeWarpRoute(origin, destination, ship, options);
      if (mode === 'warp' && !engine) return route;
      const dist = route.directDistanceLy;
      if (!engine || dist > engine.rangeLy) {
        const reason = engine
          ? `单段 ${dist.toFixed(1)} 光年超出${engine.name}上限 ${engine.rangeLy} 光年，请添加途经点。`
          : '未安装跃迁引擎';
        return {
          ...route,
          mode,
          id: `${mode}-${origin.id}-${destination.id}`,
          title: reason,
          subtitle: reason,
          feasible: false,
          feasibilityNote: reason,
          pointsLy: [],
          pointTimesSec: [],
          steps: [],
          notes: [reason],
          coordTimeSec: 0,
          properTimeSec: 0,
          requiredDeltaVKmS: 0,
          deltaVUtilization: 0,
          propellantNeededTons: 0,
          pathDistanceLy: 0,
          peakVelKmS: 0,
          peakBeta: 0,
        };
      }
      if (engine.mode === 'warp') return route;
      const wait = (engine.chargeDays + (options.repeatJump ? engine.cooldownDays : 0)) * 86400;
      const duration = wait + 1;
      delete route.warpFactorUsed;
      return {
        ...route,
        mode: 'jump',
        id: `jump-${origin.id}-${destination.id}`,
        title: engine.name,
        subtitle: `单跳上限 ${engine.rangeLy} 光年`,
        color: ship.accentColor,
        pointsLy: [origin.posLy, origin.posLy, destination.posLy],
        pointTimesSec: [0, wait, duration],
        coordTimeSec: duration,
        properTimeSec: duration,
        peakVelKmS: dist * LY_IN_KM,
        peakBeta: dist * SEC_PER_YEAR,
        notes: ['模拟值：跃迁以 1 秒表示，峰值为表观速度；冷却仅计入下一跳。'],
        steps: [
          {
            kind: 'hyperspace',
            label: engine.name,
            detail: `${options.repeatJump ? `冷却 ${engine.cooldownDays} 天，再` : ''}充能 ${engine.chargeDays} 天，跃迁 ${dist.toFixed(2)} 光年`,
            distanceLy: dist,
            distanceKm: dist * LY_IN_KM,
            coordTimeSec: duration,
            properTimeSec: duration,
            deltaVKmS: 0,
          },
        ],
      };
    }
    case 'hyperspace':
      return computeHyperspaceRoute(origin, destination, ship, options);
    case 'wormhole':
      return computeWormholeRoute(origin, destination, ship, allBodies, wormholes, options);
  }
}
