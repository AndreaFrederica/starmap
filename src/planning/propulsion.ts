import type {
  CelestialBody,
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
  getSolarBodyPosAtMs,
  isSolarSystemEphemerisBody,
  LY_IN_KM,
  MU_SUN_KM3_S2,
} from '@/data/solarSystem';
import { C_KM_S, computeShipDeltaVKmS, G0_KM_S2, HAIL_MARY_CONSTANT_ACCEL } from '@/data/ships';
import { isSolarEphemerisBody, solarStateAt } from '@/physics/ephemeris';
import { add, cross, dot, norm, scale, subtract, type OrbitalState } from '@/physics/orbits';
import { sampleTransferArc, transferCandidates, type TransferArc } from '@/physics/transfer';
import { sampleSublightBurn, solveSublightFlight } from '@/physics/sublight';
import { computeNBodyManeuverRoute, type NBodyManeuverParams } from './nbody';
import { findGravityAssists } from './gravityAssist';

const SEC_PER_YEAR = 365.25 * 86400;

export type TargetCaptureMode = 'auto' | 'circular' | 'elliptical' | 'aerobrake' | 'flyby';

export interface PlanOptions {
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
  const rPeri = orb.radiusKm + Math.max(5, altKm);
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
  const rPark = orb.radiusKm + Math.max(5, altKm);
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
  if (
    origin.id === destination.id ||
    !isSolarEphemerisBody(origin) ||
    !isSolarEphemerisBody(destination)
  ) {
    return unavailable('轨道转移需要同一系统内的有效星历。恒加速与三段巡航支持恒星际路线。');
  }
  const centerId =
    destination.orbit?.parentId === origin.id
      ? origin.id
      : origin.orbit?.parentId === destination.id
        ? destination.id
        : origin.orbit?.parentId && origin.orbit.parentId === destination.orbit?.parentId
          ? origin.orbit.parentId
          : 'sol';
  const center = origin.id === centerId ? origin
    : destination.id === centerId ? destination
      : allBodies.find((body) => body.id === centerId);
  const mu = centerId === 'sol' ? MU_SUN_KM3_S2 : center?.orbit?.muKm3S2;
  const centerRadiusKm = centerId === 'sol' ? 696_340 : center?.orbit?.radiusKm;
  if (!mu || !centerRadiusKm) return unavailable('缺少中心天体质量或半径。');
  if (origin.id === 'sol' || destination.id === 'sol') {
    return unavailable('当前轨道转移没有太阳停泊轨道模型。');
  }

  const captureMode = options.targetCaptureMode ?? 'auto';
  const parkingRadius = (departure: boolean) =>
    centerRadiusKm +
    Math.max(
      5,
      (departure ? options.originOrbitAltKm : options.targetOrbitAltKm) ??
        center?.orbit?.parkingAltKm ??
        200,
    );
  const nominalRadius = (body: CelestialBody, departure: boolean) => {
    if (body.id === centerId) return parkingRadius(departure);
    return body.orbit?.parentId === centerId
      ? body.orbit.aAU * AU_IN_KM
      : norm(solarStateAt(body.id, launchMs, centerId).positionKm);
  };
  const referenceAxis = (nominalRadius(origin, true) + nominalRadius(destination, false)) / 2;
  const durationSec = (Math.PI * Math.sqrt(referenceAxis ** 3 / mu)) / factor;
  const arrivalMs = launchMs + durationSec * 1000;
  const bodyStart = solarStateAt(origin.id, launchMs, centerId);
  const bodyEnd = solarStateAt(destination.id, arrivalMs, centerId);
  const atDepartureCenter = origin.id === centerId;
  const atArrivalCenter = destination.id === centerId;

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

  const burns = (arc: TransferArc, start: OrbitalState, end: OrbitalState) => {
    const departureExcess = norm(subtract(arc.start.velocityKmS, start.velocityKmS));
    const arrivalExcess = norm(subtract(arc.end.velocityKmS, end.velocityKmS));
    const withWells = options.includeGravityWells ?? true;
    const departureDv =
      atDepartureCenter || !withWells
        ? departureExcess
        : computeOberthDepartureBurnKmS(origin, departureExcess, options);
    const arrivalDv =
      captureMode === 'flyby'
        ? 0
        : atArrivalCenter || !withWells
          ? arrivalExcess
          : computeOberthCaptureBurnKmS(destination, arrivalExcess, {
              ...options,
              targetCaptureMode: captureMode === 'aerobrake' ? 'circular' : captureMode,
            });
    return { departureDv, arrivalDv, departureExcess, arrivalExcess };
  };

  let best: { arc: TransferArc; cost: ReturnType<typeof burns> } | undefined;
  const phases = atDepartureCenter || atArrivalCenter ? 24 : 1;
  for (let index = 0; index < phases; index++) {
    const phase = (index / phases) * 2 * Math.PI + 1e-5;
    const start = atDepartureCenter ? parkingState(bodyEnd, phase, true) : bodyStart;
    const end = atArrivalCenter ? parkingState(bodyStart, phase, false) : bodyEnd;
    for (const arc of transferCandidates(
      start.positionKm,
      end.positionKm,
      durationSec,
      mu,
      centerRadiusKm,
      centerId,
      launchMs,
    )) {
      const cost = burns(arc, start, end);
      if (!best || cost.departureDv + cost.arrivalDv < best.cost.departureDv + best.cost.arrivalDv)
        best = { arc, cost };
    }
  }
  if (!best) return unavailable('当前出发时刻与飞行时间下没有避开中心天体的零圈轨迹。');
  let selectedAssist: ReturnType<typeof findGravityAssists>[number] | undefined;
  if (
    options.enableGravityAssist &&
    factor <= 1.02 &&
    centerId === 'sol' &&
    origin.orbit?.parentId === 'sol' &&
    destination.orbit?.parentId === 'sol'
  ) {
    for (const assist of findGravityAssists(
      origin,
      destination,
      allBodies,
      launchMs,
      durationSec,
    )) {
      const departure = burns(assist.incoming, bodyStart, bodyEnd);
      const arrival = burns(assist.outgoing, bodyStart, bodyEnd);
      if (departure.departureDv + arrival.arrivalDv >= best.cost.departureDv + best.cost.arrivalDv)
        continue;
      selectedAssist = assist;
      best = {
        arc: assist.incoming,
        cost: {
          ...departure,
          arrivalDv: arrival.arrivalDv,
          arrivalExcess: arrival.arrivalExcess,
        },
      };
    }
  }
  const sampled = sampleTransferArc(best.arc, options.transferSampleCount);
  if (!sampled) return unavailable('轨迹传播未收敛。');
  const flybyIndex = sampled.pointsLy.length - 1;
  if (selectedAssist) {
    const continuation = sampleTransferArc(selectedAssist.outgoing, options.transferSampleCount);
    if (!continuation) return unavailable('飞掠后的轨迹传播未收敛。');
    sampled.pointsLy.push(...continuation.pointsLy.slice(1));
    sampled.pointTimesSec.push(
      ...continuation.pointTimesSec.slice(1).map((time) => time + best.arc.durationSec),
    );
    sampled.pointSpeedsKmS.push(...continuation.pointSpeedsKmS.slice(1));
  }
  const { departureDv, arrivalDv, departureExcess, arrivalExcess } = best.cost;
  const totalDv = departureDv + arrivalDv;
  const peakSpeed = Math.max(...sampled.pointSpeedsKmS);
  const distance = sampled.pointsLy
    .slice(1)
    .reduce((length, point, index) => length + distanceLy(sampled.pointsLy[index]!, point), 0);
  const energy =
    dot(best.arc.start.velocityKmS, best.arc.start.velocityKmS) / 2 -
    mu / norm(best.arc.start.positionKm);
  const axisAU = Math.abs(energy) > 1e-12 ? -mu / (2 * energy * AU_IN_KM) : Infinity;
  notes.push(
    '以实际星历端点求解零圈 Lambert 转移，飞行时间以理想霍曼半周期为基准。中心天体之外的局部起降使用拼接圆锥 Δv 估算。',
  );
  if (captureMode === 'aerobrake') notes.push('大气密度与热负荷尚未建模，捕获预算按推进制动计算。');
  if (selectedAssist) {
    notes.push(
      `经过 ${selectedAssist.body.zh} 无动力飞掠，两段日心轨迹以飞掠时刻的星历连接。近心高度约 ${Math.round(selectedAssist.periapsisKm - selectedAssist.body.orbit!.radiusKm)} km。`,
    );
  } else if (options.enableGravityAssist) {
    notes.push('当前出发时刻和总航程内未选出更省 Δv 的单次无动力引力辅助。');
  }

  return {
    ...base,
    ...sampled,
    title: selectedAssist
      ? `轨道转移 · ${selectedAssist.body.zh}引力辅助`
      : factor > 1.02
        ? `快速高能转移 · ${factor.toFixed(1)}×`
        : '轨道转移 · 霍曼参考飞行时间',
    subtitle: `${center?.zh ?? '太阳'}心 Lambert 转移`,
    pathDistanceLy: distance,
    requiredDeltaVKmS: totalDv,
    deltaVUtilization: totalDv / Math.max(0.01, shipDv),
    feasible: shipDv >= totalDv,
    feasibilityNote:
      shipDv >= totalDv
        ? '推进剂预算满足当前转移'
        : `Δv 不足，尚缺 ${(totalDv - shipDv).toFixed(2)} km/s`,
    propellantNeededTons: computePropellantNeededTons(ship, totalDv),
    coordTimeSec: durationSec,
    properTimeSec: durationSec,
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
          highlightIndex: sampled.pointsLy.length - 1,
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
      {
        label: selectedAssist ? `滑行至 ${selectedAssist.body.zh}` : '沿中心引力场滑行',
        detail: '开普勒轨迹传播',
        distanceLy: distance,
        distanceKm: distance * LY_IN_KM,
        deltaVKmS: 0,
        coordTimeSec: best.arc.durationSec,
        properTimeSec: best.arc.durationSec,
        kind: 'coast',
      },
      ...(selectedAssist
        ? [
            {
              label: `无动力飞掠 ${selectedAssist.body.zh} 后继续滑行`,
              detail: '按飞掠出射速度传播第二段轨道',
              distanceLy: 0,
              distanceKm: 0,
              deltaVKmS: 0,
              coordTimeSec: selectedAssist.outgoing.durationSec,
              properTimeSec: selectedAssist.outgoing.durationSec,
              kind: 'coast' as const,
            },
          ]
        : []),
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
  const startPosLy: Vec3 = isSolarSystemEphemerisBody(origin.id)
    ? getSolarBodyPosAtMs(origin.id, launchMs)
    : [...origin.posLy];

  // Helper: target exact position at t0 + dtSec (Keplerian orbit for Solar System, real HYG proper motion for stars/exoplanets)
  const getTargetPosAtOffsetSec = (dtSec: number): Vec3 => {
    if (isSolarSystemEphemerisBody(destination.id)) {
      return getSolarBodyPosAtMs(destination.id, launchMs + dtSec * 1000);
    }
    if (destination.velKmS && !destination.orbit) {
      const kmSPerLySec = 1 / LY_IN_KM;
      return [
        destination.posLy[0] + destination.velKmS[0] * kmSPerLySec * dtSec,
        destination.posLy[1] + destination.velKmS[1] * kmSPerLySec * dtSec,
        destination.posLy[2] + destination.velKmS[2] * kmSPerLySec * dtSec,
      ];
    }
    return [...destination.posLy];
  };

  const destStartPosLy = getTargetPosAtOffsetSec(0);

  // Fixed-point iteration to solve exact moving-target intercept: d = |r_dest(t0 + t_coord) - r_origin(t0)|
  // Supports 3-Phase Relativistic Accel -> Cruise-Coast (at ship.maxSublightBeta) -> Decel!
  const shipBetaCap = Math.max(1e-5, Math.min(0.999, ship.maxSublightBeta || 0.995));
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
  for (let attempt = 0; attempt < 120; attempt++) {
    const position = getTargetPosAtOffsetSec(highSec);
    const range = distanceLy(startPosLy, position);
    if (!Number.isFinite(range) || highSec > (8.64e15 - launchMs) / 1000) break;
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
  // Relativistic Δv is ONLY spent during acceleration + deceleration (zero propellant spent during coast!)
  const requiredDeltaVKmS = 2 * C_KM_S * etaMax;

  // Compute how far the moving target traveled during the flight (lead distance!)
  const targetLeadDistLy = distanceLy(destStartPosLy, destArrivalPosLy);

  const propNeeded = computePropellantNeededTons(ship, requiredDeltaVKmS);
  const feasible = shipDv >= requiredDeltaVKmS && interceptConverged;

  const notes: string[] = [
    '相对论直线巡航使用星历求交会位置，起终速度在巡航参考系中近似取零。近天体引力、局部起降与轨道捕获另行计算。',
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
    const capStr =
      peakBeta >= 0.01 ? `${(peakBeta * 100).toFixed(2)}% c` : `${peakVelKmS.toFixed(2)} km/s`;
    notes.push(
      `${threePhase ? '规划巡航速度' : '已达到载具亚光速上限'} ${capStr}。滑行段关闭主引擎，推进 Δv 为 0。`,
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
      `显著相对论时间膨胀效应：峰值速度 ${(peakBeta * 100).toFixed(2)}% c（洛伦兹因子 γ = ${gammaMax.toFixed(2)}），地球时间流逝为船上时间的 ${ratio.toFixed(2)} 倍！`,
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

  const route: RoutePlan = {
    id: `${threePhase ? mode : 'brach'}-${origin.id}-${destination.id}`,
    title: threePhase
      ? `加速 · 滑行 · 减速航线 · ${accelG.toFixed(2)}g`
      : `恒加速度航线 · ${accelG.toFixed(2)}g ${hitSpeedCap ? '限速巡航' : '半程翻转'}`,
    subtitle:
      peakBeta > 0.05
        ? `相对论推进 · 峰值 ${(peakBeta * 100).toFixed(1)}% c (γ=${gammaMax.toFixed(2)})`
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
    feasibilityNote: !interceptConverged
      ? '当前巡航速度下未能求得目标交会点'
      : feasible
        ? '相对论 Δv 在飞船预算内'
        : `Δv 超出飞船携带燃料上限（需 ${requiredDeltaVKmS.toFixed(0)} km/s，可用 ${shipDv.toFixed(0)} km/s）`,
    propellantNeededTons: propNeeded,
    coordTimeSec,
    properTimeSec,
    peakVelKmS,
    peakBeta,
    peakGamma: gammaMax,
    accelUsedG: accelG,
    pointsLy: interceptConverged ? pts : [],
    pointTimesSec: interceptConverged ? times : [],
    pointSpeedsKmS: interceptConverged ? speeds : [],
    highlightIndex: brakeIndex,
    highlightLabel: hitSpeedCap ? '滑行结束 · 开始制动' : '半程翻转减速点 (Flip & Burn)',
    steps: hitSpeedCap
      ? [
          {
            label: `加速段：${accelG.toFixed(2)}g 加速至巡航速度`,
            detail: `加速至 ${peakBeta >= 0.01 ? `${(peakBeta * 100).toFixed(2)}% c` : `${peakVelKmS.toFixed(2)} km/s`}，消耗 Δv = ${(requiredDeltaVKmS * 0.5).toFixed(2)} km/s`,
            distanceLy: dAccCapKm / LY_IN_KM,
            distanceKm: dAccCapKm,
            deltaVKmS: requiredDeltaVKmS * 0.5,
            coordTimeSec: tAccCapSec,
            properTimeSec: tauAccCapSec,
            kind: 'burn',
          },
          {
            label: `恒速巡航段：${peakBeta >= 0.01 ? `${(peakBeta * 100).toFixed(2)}% c` : `${peakVelKmS.toFixed(1)} km/s`} 滑行`,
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
            deltaVKmS: requiredDeltaVKmS * 0.5,
            coordTimeSec: tAccCapSec,
            properTimeSec: tauAccCapSec,
            kind: 'burn',
          },
        ]
      : [
          {
            label: `前程恒定 ${accelG.toFixed(2)}g 持续加速`,
            detail: `由 ${origin.zh} 出发连续加速至峰值速度 ${peakBeta > 0.01 ? `${(peakBeta * 100).toFixed(2)}% c` : `${peakVelKmS.toFixed(1)} km/s`}`,
            distanceLy: interceptDistLy * 0.5,
            distanceKm: distKm * 0.5,
            deltaVKmS: requiredDeltaVKmS * 0.5,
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
            deltaVKmS: requiredDeltaVKmS * 0.5,
            coordTimeSec: coordTimeSec * 0.5,
            properTimeSec: properTimeSec * 0.5,
            kind: 'burn',
          },
        ],
    color: '#22d3ee',
    notes,
  };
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
  const warp = options.warpFactor ?? ship.cruiseWarp ?? 6.0;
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
  const steps: RouteSegment[] = [];
  let totalDv = 0;
  let totalTime = 0;
  let wormholeCount = 0;
  let sublightDistLy = 0;

  for (const seg of chain) {
    const segPts = sampleLine(seg.from.posLy, seg.to.posLy, 24);
    if (pts.length > 0) segPts.shift();
    pts.push(...segPts);

    const dLy = distanceLy(seg.from.posLy, seg.to.posLy);
    if (seg.wormhole) {
      wormholeCount++;
      const gateDv = 4.0;
      totalDv += gateDv;
      totalTime += seg.wormhole.transitSeconds;
      steps.push({
        label: `穿越虫洞：${seg.wormhole.zh}`,
        detail: `${seg.from.zh} → ${seg.to.zh}（喉径 ${seg.wormhole.throatRadiusKm} km，瞬时跨越 ${dLy.toFixed(1)} 光年）`,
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
      const approach = computeConstantAccelRoute(seg.from, seg.to, ship);
      totalDv += approach.requiredDeltaVKmS;
      totalTime += approach.coordTimeSec;
      steps.push({
        label: `常规接驳：${seg.from.zh} → ${seg.to.zh}`,
        detail: `常规推进接驳虫洞口，距离 ${dLy < 0.01 ? `${(dLy / AU_IN_LY).toFixed(2)} AU` : `${dLy.toFixed(2)} ly`}，需 Δv = ${approach.requiredDeltaVKmS.toFixed(1)} km/s`,
        distanceLy: dLy,
        distanceKm: dLy * LY_IN_KM,
        deltaVKmS: approach.requiredDeltaVKmS,
        coordTimeSec: approach.coordTimeSec,
        properTimeSec: approach.properTimeSec,
        kind: 'burn',
      });
    }
  }

  const feasible = ship.wormholeCapable && shipDv >= totalDv;
  const notes: string[] = [
    wormholeCount > 0
      ? `经由 ${wormholeCount} 段爱因斯坦-罗森桥虫洞跳接，实际常规空间仅需航行 ${sublightDistLy < 0.01 ? `${(sublightDistLy / AU_IN_LY).toFixed(2)} AU` : `${sublightDistLy.toFixed(2)} 光年`}。`
      : '起点与终点之间暂无更优虫洞捷径，已回退为直飞接驳。',
  ];
  if (!ship.wormholeCapable) {
    notes.unshift(
      `当前舰船「${ship.zh}」未配备潮汐力护盾，无法安全穿越虫洞（建议切换永恒号 / 罗西南特号 / 企业号）。`,
    );
  }

  return {
    id: `wormhole-${origin.id}-${destination.id}`,
    title: `虫洞跳接网络 · ${wormholeCount} 次穿越`,
    subtitle: wormholeCount > 0 ? `经由 ${wormholeCount} 个爱因斯坦-罗森桥` : '无可用虫洞捷径',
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
      ? `虫洞跳接可行（接驳总需 Δv = ${totalDv.toFixed(1)} km/s）`
      : !ship.wormholeCapable
        ? '舰船不支持虫洞穿越'
        : `常规接驳段 Δv 不足（需 ${totalDv.toFixed(1)} km/s）`,
    propellantNeededTons: computePropellantNeededTons(ship, totalDv),
    coordTimeSec: totalTime,
    properTimeSec: totalTime,
    peakVelKmS: (directDistLy * LY_IN_KM) / Math.max(1, totalTime),
    peakBeta: directDistLy / Math.max(1e-6, totalTime / SEC_PER_YEAR),
    peakGamma: 1,
    pointsLy: pts.length > 1 ? pts : sampleLine(origin.posLy, destination.posLy, 32),
    pointTimesSec: sampleLinearTimes(pts.length > 1 ? pts.length : 33, totalTime),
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
  const route = planRoute(mode, origin, destination, ship, allBodies, wormholes, {
    ...options,
    launchEpochMs,
  });
  const fictional = mode === 'warp' || mode === 'hyperspace' || mode === 'wormhole';
  return {
    ...route,
    launchEpochMs,
    ...(fictional ? { notes: ['科幻航行模型使用作品规则估算航程与耗时。', ...route.notes] } : {}),
  };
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
  if (stops.length === 2 || mode === 'nbody_maneuver') {
    return computeRoute(mode, origin, destination, ship, allBodies, wormholes, options);
  }
  const launchEpochMs = options.launchEpochMs ?? Date.now();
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
    const segment = computeRoute(mode, from, to, ship, allBodies, wormholes, {
      ...options,
      launchEpochMs: launchEpochMs + elapsed * 1000,
      shipDeltaVOverrideKmS: legBudget,
      ...(index < stops.length - 1 && options.targetCaptureMode === 'flyby'
        ? { targetCaptureMode: 'auto' as const }
        : {}),
    });
    last = segment;
    if (
      segment.pointsLy.length < 2 ||
      !Number.isFinite(segment.coordTimeSec) ||
      segment.coordTimeSec <= 0
    ) {
      failure = `第 ${index} 段（${from.zh} → ${to.zh}）无法规划。 ${segment.feasibilityNote}`;
      break;
    }
    legs.push({
      origin: from,
      destination: to,
      startSec: elapsed,
      endSec: elapsed + segment.coordTimeSec,
      firstStep: steps.length,
      stepCount: segment.steps.length,
    });
    for (const step of segment.steps)
      steps.push({ ...step, label: `第 ${index} 段 · ${step.label}` });
    for (let sample = 0; sample < segment.pointsLy.length; sample++) {
      pointsLy.push(segment.pointsLy[sample]!);
      pointTimesSec.push(
        elapsed +
          (segment.pointTimesSec[sample] ??
            (segment.coordTimeSec * sample) / (segment.pointsLy.length - 1)),
      );
      pointSpeedsKmS.push(segment.pointSpeedsKmS?.[sample] ?? segment.peakVelKmS);
    }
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

function planRoute(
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
        parkingAltKm: options.nbodyParams?.parkingAltKm ?? 400,
        burnPhaseDeg: options.nbodyParams?.burnPhaseDeg ?? 0,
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
    case 'warp':
      return computeWarpRoute(origin, destination, ship, options);
    case 'hyperspace':
      return computeHyperspaceRoute(origin, destination, ship, options);
    case 'wormhole':
      return computeWormholeRoute(origin, destination, ship, allBodies, wormholes);
  }
}
