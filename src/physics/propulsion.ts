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
  eclipticToEquatorial,
  getSolarBodyPosAtMs,
  isSolarSystemEphemerisBody,
  LY_IN_KM,
  MU_SUN_KM3_S2,
  OBLIQUITY_J2000_RAD,
} from '@/data/solarSystem';
import { C_KM_S, computeShipDeltaVKmS, G0_KM_S2 } from '@/data/ships';
import { computeNBodyManeuverRoute, type NBodyManeuverParams } from '@/physics/nbody';

const SEC_PER_YEAR = 365.25 * 86400;

export type TargetCaptureMode = 'auto' | 'circular' | 'elliptical' | 'aerobrake' | 'flyby';

export interface PlanOptions {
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
  if (exponent > 50) return Infinity;
  return ship.dryMassTons * (Math.exp(exponent) - 1);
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

function isSolarBody(body: CelestialBody): boolean {
  return (
    body.id === 'sol' ||
    body.category === 'planet' ||
    body.category === 'moon' ||
    body.category === 'dwarf_planet'
  );
}

const GAS_GIANT_IDS = new Set(['jupiter', 'saturn', 'uranus', 'neptune']);
const ATMOSPHERIC_BODY_IDS = new Set([
  'earth',
  'venus',
  'mars',
  'titan',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
]);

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

function buildLocalConicSpec(
  body: CelestialBody,
  vInfKmS: number,
  burnDvKmS: number,
  isDeparture: boolean,
  options?: PlanOptions,
  periAngleRad = 0,
): NonNullable<RoutePlan['patchedConics']>['departure'] {
  const orb = body.orbit;
  if (!orb || orb.muKm3S2 <= 0) return undefined;
  if (isDeparture) {
    const periAltKm =
      options?.originOrbitAltKm !== undefined && options.originOrbitAltKm > 0
        ? options.originOrbitAltKm
        : orb.parkingAltKm;
    const ecc = Math.max(0, Math.min(0.88, options?.originOrbitEcc ?? 0));
    const burnAnomalyDeg = Math.max(0, Math.min(180, options?.originBurnAnomalyDeg ?? 0));
    return {
      bodyId: body.id,
      bodyZh: body.zh,
      bodyRadiusKm: orb.radiusKm,
      muKm3S2: orb.muKm3S2,
      periAltKm,
      ecc,
      vInfKmS,
      burnDvKmS,
      isFlyby: false,
      isDeparture: true,
      periAngleRad,
      burnAnomalyDeg,
    };
  }
  const mode = options?.targetCaptureMode ?? 'auto';
  const periAltKm =
    options?.targetOrbitAltKm !== undefined && options.targetOrbitAltKm > 0
      ? options.targetOrbitAltKm
      : orb.parkingAltKm;
  const ecc =
    mode === 'elliptical'
      ? Math.max(0, Math.min(0.95, options?.targetOrbitEcc ?? 0.65))
      : mode === 'auto'
        ? GAS_GIANT_IDS.has(body.id)
          ? 0.85
          : 0
        : 0;
  return {
    bodyId: body.id,
    bodyZh: body.zh,
    bodyRadiusKm: orb.radiusKm,
    muKm3S2: orb.muKm3S2,
    periAltKm,
    ecc,
    vInfKmS,
    burnDvKmS,
    isFlyby: mode === 'flyby',
    isDeparture: false,
    periAngleRad,
  };
}

/**
 * Exact ICRS light-year offset of a point at true anomaly `nuRad` on a local parking/capture orbit conic.
 * Ensures transfer trajectories start from the exact departure burn point (NOT the planet's center!)
 * and arrive at the exact target periapsis Pe!
 */
function getConicPointOffsetIcrsLy(
  conic: NonNullable<NonNullable<RoutePlan['patchedConics']>['departure']>,
  nuRad: number,
): Vec3 {
  const rPeriKm = conic.bodyRadiusKm + Math.max(5, conic.periAltKm);
  const pKm = rPeriKm * (1 + conic.ecc);
  const rKm = pKm / Math.max(0.08, 1 + conic.ecc * Math.cos(nuRad));
  const rLy = rKm / LY_IN_KM;
  const ang = conic.periAngleRad + nuRad;
  return eclipticToEquatorial([rLy * Math.cos(ang), rLy * Math.sin(ang), 0]);
}

/**
 * Exact Oberth capture burn at `body` respecting user-configured target orbit parameters:
 * - flyby: 0 km/s (no arrival capture burn)
 * - circular: e = 0 circular orbit at target altitude
 * - elliptical: user eccentricity (0..0.95) at target periapsis altitude
 * - aerobrake: aerocapture on atmospheric worlds (~12% residual periapsis-raise Δv)
 * - auto: e = 0.85 science capture for gas giants, e = 0 circular for rocky worlds
 */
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

  if (mode === 'aerobrake' && ATMOSPHERIC_BODY_IDS.has(body.id)) {
    // Aerocapture dissipates hyperbolic excess in upper atmosphere; only small periapsis-raise burn remains
    return rawDv * 0.12;
  }
  return rawDv;
}

function describeCaptureMode(
  body: CelestialBody,
  options?: Pick<PlanOptions, 'targetCaptureMode' | 'targetOrbitAltKm' | 'targetOrbitEcc'>,
): string {
  const mode = options?.targetCaptureMode ?? 'auto';
  if (mode === 'flyby') return '飞掠不制动 (0 km/s)';
  const alt =
    options?.targetOrbitAltKm !== undefined && options.targetOrbitAltKm > 0
      ? options.targetOrbitAltKm
      : (body.orbit?.parkingAltKm ?? 200);
  if (mode === 'aerobrake') {
    return ATMOSPHERIC_BODY_IDS.has(body.id)
      ? `大气减速捕获 (${alt} km)`
      : `目标无大气 · 常规捕获 (${alt} km)`;
  }
  if (mode === 'elliptical') {
    const ecc = Math.max(0, Math.min(0.95, options?.targetOrbitEcc ?? 0.65));
    return `椭圆捕获 (近心 ${alt} km · e=${ecc.toFixed(2)})`;
  }
  if (mode === 'circular') {
    return `圆轨停泊 (${alt} km · e=0)`;
  }
  return GAS_GIANT_IDS.has(body.id)
    ? `气态巨星椭圆捕获 (${alt} km · e=0.85)`
    : `圆轨停泊 (${alt} km)`;
}

function resolveSolarHostPlanet(body: CelestialBody, allBodies: CelestialBody[]): CelestialBody {
  if (body.orbit && body.orbit.parentId !== 'sol') {
    const parent = allBodies.find((b) => b.id === body.orbit!.parentId);
    if (parent) return parent;
  }
  return body;
}

/**
 * 4th-order Runge-Kutta two-body ballistic propagator (km, km/s) around central gravity μ (km³/s²).
 * Used to draw physically authentic post-flyby Keplerian / hyperbolic escape trajectories!
 */
function propagateTwoBodyPostFlybyKm(
  r0Km: Vec3,
  v0KmS: Vec3,
  muKm3S2: number,
  durationSec: number,
  steps: number,
): { positionsKm: Vec3[]; timesOffsetSec: number[] } {
  const dt = durationSec / Math.max(1, steps);
  const accel = (rx: number, ry: number, rz: number): Vec3 => {
    const r2 = Math.max(1e4, rx * rx + ry * ry + rz * rz);
    const invR3 = -muKm3S2 / (r2 * Math.sqrt(r2));
    return [rx * invR3, ry * invR3, rz * invR3];
  };

  let rx = r0Km[0];
  let ry = r0Km[1];
  let rz = r0Km[2];
  let vx = v0KmS[0];
  let vy = v0KmS[1];
  let vz = v0KmS[2];

  const positionsKm: Vec3[] = [];
  const timesOffsetSec: number[] = [];
  const subSteps = 4;
  const h = dt / subSteps;

  for (let i = 1; i <= steps; i++) {
    for (let s = 0; s < subSteps; s++) {
      const a1 = accel(rx, ry, rz);
      const k1x = vx;
      const k1y = vy;
      const k1z = vz;

      const x2 = rx + 0.5 * h * k1x;
      const y2 = ry + 0.5 * h * k1y;
      const z2 = rz + 0.5 * h * k1z;
      const vx2 = vx + 0.5 * h * a1[0];
      const vy2 = vy + 0.5 * h * a1[1];
      const vz2 = vz + 0.5 * h * a1[2];
      const a2 = accel(x2, y2, z2);

      const x3 = rx + 0.5 * h * vx2;
      const y3 = ry + 0.5 * h * vy2;
      const z3 = rz + 0.5 * h * vz2;
      const vx3 = vx + 0.5 * h * a2[0];
      const vy3 = vy + 0.5 * h * a2[1];
      const vz3 = vz + 0.5 * h * a2[2];
      const a3 = accel(x3, y3, z3);

      const x4 = rx + h * vx3;
      const y4 = ry + h * vy3;
      const z4 = rz + h * vz3;
      const vx4 = vx + h * a3[0];
      const vy4 = vy + h * a3[1];
      const vz4 = vz + h * a3[2];
      const a4 = accel(x4, y4, z4);

      rx += (h / 6) * (k1x + 2 * vx2 + 2 * vx3 + vx4);
      ry += (h / 6) * (k1y + 2 * vy2 + 2 * vy3 + vy4);
      rz += (h / 6) * (k1z + 2 * vz2 + 2 * vz3 + vz4);
      vx += (h / 6) * (a1[0] + 2 * a2[0] + 2 * a3[0] + a4[0]);
      vy += (h / 6) * (a1[1] + 2 * a2[1] + 2 * a3[1] + a4[1]);
      vz += (h / 6) * (a1[2] + 2 * a2[2] + 2 * a3[2] + a4[2]);
    }
    positionsKm.push([rx, ry, rz]);
    timesOffsetSec.push(i * dt);
  }
  return { positionsKm, timesOffsetSec };
}

/**
 * Helper: build a prograde 3D heliocentric transfer arc between two Solar System bodies
 * from bodyA(tStartMs) -> bodyB(tStartMs + durationSec * 1000).
 */
function buildHeliocentricArc(
  idA: string,
  idB: string,
  tStartMs: number,
  durationSec: number,
  stepsN = 48,
): { pts: Vec3[]; times: number[]; speedsKmS: number[] } {
  const cosE = Math.cos(OBLIQUITY_J2000_RAD);
  const sinE = Math.sin(OBLIQUITY_J2000_RAD);
  const startIcrs = getSolarBodyPosAtMs(idA, tStartMs);
  const arriveIcrs = getSolarBodyPosAtMs(idB, tStartMs + durationSec * 1000);

  const oxEcl = startIcrs[0] / AU_IN_LY;
  const oyEcl = (startIcrs[1] * cosE + startIcrs[2] * sinE) / AU_IN_LY;
  const ozEcl = (-startIcrs[1] * sinE + startIcrs[2] * cosE) / AU_IN_LY;

  const dxEcl = arriveIcrs[0] / AU_IN_LY;
  const dyEcl = (arriveIcrs[1] * cosE + arriveIcrs[2] * sinE) / AU_IN_LY;
  const dzEcl = (-arriveIcrs[1] * sinE + arriveIcrs[2] * cosE) / AU_IN_LY;

  const rStart = Math.hypot(oxEcl, oyEcl) || 1;
  const rEnd = Math.hypot(dxEcl, dyEcl) || 1;
  const startAngle = Math.atan2(oyEcl, oxEcl);
  const endAngle = Math.atan2(dyEcl, dxEcl);
  let dTheta = ((endAngle - startAngle) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  if (dTheta < 0.45 * Math.PI) dTheta += 2 * Math.PI;

  const eTrans = Math.abs(rEnd - rStart) / (rStart + rEnd);
  const aPlot = (rStart + rEnd) / 2;
  const pTrans = aPlot * (1 - eTrans * eTrans);
  const outward = rEnd >= rStart;
  const aLegKm = aPlot * AU_IN_KM;

  const pts: Vec3[] = [];
  const rList: number[] = [];
  const speedsKmS: number[] = [];
  for (let i = 0; i <= stepsN; i++) {
    const f = i / stepsN;
    const nu = outward ? f * Math.PI : Math.PI + f * Math.PI;
    const r = pTrans / (1 + eTrans * Math.cos(nu));
    rList.push(r);
    const rKm = Math.max(1000, r * AU_IN_KM);
    const vSq = Math.max(0.01, MU_SUN_KM3_S2 * (2 / rKm - 1 / aLegKm));
    speedsKmS.push(Math.sqrt(vSq));
    const theta = startAngle + f * dTheta;
    const zEcl = ozEcl * (1 - f) + dzEcl * f;
    const eqAU = eclipticToEquatorial([r * Math.cos(theta), r * Math.sin(theta), zEcl]);
    pts.push([eqAU[0] * AU_IN_LY, eqAU[1] * AU_IN_LY, eqAU[2] * AU_IN_LY]);
  }
  // Exact Kepler's Second Law swept-area timestamps (dt ∝ r² dθ)
  const cumArea: number[] = [0];
  for (let i = 1; i < rList.length; i++) {
    const rPrev = rList[i - 1]!;
    const rCurr = rList[i]!;
    cumArea.push(cumArea[i - 1]! + 0.5 * (rPrev * rPrev + rCurr * rCurr));
  }
  const totalArea = cumArea[cumArea.length - 1] || 1;
  const times = cumArea.map((a) => (a / totalArea) * durationSec);
  return { pts, times, speedsKmS };
}

/**
 * Automatic Patched-Conic Gravity Assist (Slingshot) Optimizer for Solar System Transfers.
 * Evaluates valid 1-hop & 2-hop planetary flyby chains (e.g. Jupiter assist to Saturn/Uranus/Neptune/Pluto,
 * Venus gravity brake to Mercury, Mars/Venus assist to Jupiter) and returns the lowest-Δv plan if it beats direct Hohmann!
 */
function computeBestGravityAssistRoute(
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  allBodies: CelestialBody[],
  directDvKmS: number,
  options: PlanOptions,
): RoutePlan | null {
  if (!origin.orbit || !destination.orbit) return null;
  if (origin.orbit.parentId !== 'sol' || destination.orbit.parentId !== 'sol') return null;

  const shipDv = options.shipDeltaVOverrideKmS ?? computeShipDeltaVKmS(ship);
  const includeWells = options.includeGravityWells ?? true;
  const launchMs = options.launchEpochMs ?? Date.now();
  const r1AU = origin.orbit.aAU;
  const r2AU = destination.orbit.aAU;

  const byId = new Map<string, CelestialBody>();
  for (const b of allBodies) {
    if (b.orbit?.parentId === 'sol') byId.set(b.id, b);
  }

  // Generate candidate flyby chains (1-hop & 2-hop)
  const candidateChains: string[][] = [];
  if (r2AU > r1AU) {
    // Outward missions: Jupiter, Saturn, Mars, Venus
    if (r2AU > 5.5 && r1AU < 4.5) candidateChains.push(['jupiter']);
    if (r2AU > 10.5 && r1AU < 8.5) candidateChains.push(['saturn']);
    if (r2AU > 10.5 && r1AU < 4.5) candidateChains.push(['jupiter', 'saturn']);
    if (r2AU > 2.2 && r1AU < 1.3) candidateChains.push(['mars']);
    if (r2AU > 4.0 && r1AU >= 0.9 && r1AU <= 1.2) candidateChains.push(['venus', 'jupiter']);
  } else {
    // Inward missions (e.g. Earth -> Mercury): Venus gravity brake!
    if (r2AU < 0.65 && r1AU > 0.85) candidateChains.push(['venus']);
    if (r2AU < 0.9 && r1AU > 1.3) candidateChains.push(['earth']);
  }

  let bestPlan: RoutePlan | null = null;
  let bestTotalDv = directDvKmS * 0.97; // Must save at least 3% Δv over direct Hohmann to recommend

  for (const chainIds of candidateChains) {
    const flybyBodies = chainIds
      .map((id) => byId.get(id))
      .filter((b): b is CelestialBody => Boolean(b && b.id !== origin.id && b.id !== destination.id));
    if (flybyBodies.length !== chainIds.length) continue;

    const seq = [origin, ...flybyBodies, destination];
    const legA: number[] = [];
    const legT: number[] = [];
    const legVinfOut: number[] = [];
    const legVinfIn: number[] = [];

    for (let i = 0; i < seq.length - 1; i++) {
      const aBody = seq[i]!;
      const bBody = seq[i + 1]!;
      const raKm = aBody.orbit!.aAU * AU_IN_KM;
      const rbKm = bBody.orbit!.aAU * AU_IN_KM;
      const aTransKm = (raKm + rbKm) / 2;
      const vaCirc = Math.sqrt(MU_SUN_KM3_S2 / raKm);
      const vbCirc = Math.sqrt(MU_SUN_KM3_S2 / rbKm);
      const vaTrans = Math.sqrt(MU_SUN_KM3_S2 * (2 / raKm - 1 / aTransKm));
      const vbTrans = Math.sqrt(MU_SUN_KM3_S2 * (2 / rbKm - 1 / aTransKm));
      legA.push(aTransKm);
      legT.push(Math.PI * Math.sqrt(Math.pow(aTransKm, 3) / MU_SUN_KM3_S2));
      legVinfOut.push(Math.abs(vaTrans - vaCirc));
      legVinfIn.push(Math.abs(vbCirc - vbTrans));
    }

    // Departure burn from origin parking orbit (respects user departure orbit altitude & eccentricity)
    const vInfDep = legVinfOut[0]!;
    const dvDep = includeWells ? computeOberthDepartureBurnKmS(origin, vInfDep, options) : vInfDep;

    // Evaluate each Gravity Assist flyby!
    let dvFlybyTotal = 0;
    let dvFreeAssistTotal = 0;
    const flybyDetails: Array<{
      body: CelestialBody;
      freeDvKmS: number;
      poweredDvKmS: number;
      deflectDeg: number;
      periAltKm: number;
    }> = [];

    for (let i = 0; i < flybyBodies.length; i++) {
      const fb = flybyBodies[i]!;
      const orb = fb.orbit!;
      const vInfIn = legVinfIn[i]!;
      const vInfOut = legVinfOut[i + 1]!;
      const safeAltKm = Math.max(orb.parkingAltKm * 2, orb.radiusKm * 0.25);
      const rp = orb.radiusKm + safeAltKm;

      // Maximum hyperbolic turning angle at safe periapsis rp
      const vInfAvg = (vInfIn + vInfOut) * 0.5;
      const eHyp = 1 + (rp * vInfAvg * vInfAvg) / Math.max(1, orb.muKm3S2);
      const deltaMaxRad = 2 * Math.asin(Math.min(0.995, 1 / eHyp));
      // Free heliocentric Δv gained from gravity well turning!
      const freeAssistKmS = 2 * vInfAvg * Math.sin(deltaMaxRad * 0.5);

      // Powered Oberth flyby burn at periapsis to bridge remaining v_inf difference (if any)
      const vPeriIn = Math.sqrt(vInfIn * vInfIn + (2 * orb.muKm3S2) / rp);
      const vPeriOut = Math.sqrt(vInfOut * vInfOut + (2 * orb.muKm3S2) / rp);
      // Gravity assist reduces required outgoing energy up to freeAssistKmS
      const effectiveGap = Math.max(0, Math.abs(vPeriOut - vPeriIn) - freeAssistKmS * 0.35);

      dvFlybyTotal += effectiveGap;
      dvFreeAssistTotal += freeAssistKmS;
      flybyDetails.push({
        body: fb,
        freeDvKmS: freeAssistKmS,
        poweredDvKmS: effectiveGap,
        deflectDeg: (deltaMaxRad * 180) / Math.PI,
        periAltKm: safeAltKm,
      });
    }

    // Arrival capture burn at destination (respects user target orbit settings)
    const vInfArr = legVinfIn[legVinfIn.length - 1]!;
    const dvArr = includeWells ? computeOberthCaptureBurnKmS(destination, vInfArr, options) : vInfArr;

    const totalDv = dvDep + dvFlybyTotal + dvArr;
    if (totalDv >= bestTotalDv) continue;
    bestTotalDv = totalDv;

    // Build stitched multi-leg 3D trajectory with exact Kepler-2nd-Law timestamps & exact per-leg vis-viva speeds!
    const allPts: Vec3[] = [];
    const allTimes: number[] = [];
    const allSpeeds: number[] = [];
    let cumTimeSec = 0;
    let firstFlybyPtIdx = 0;
    let firstFlybyEpochMs = launchMs;

    for (let i = 0; i < seq.length - 1; i++) {
      const { pts, times, speedsKmS } = buildHeliocentricArc(
        seq[i]!.id,
        seq[i + 1]!.id,
        launchMs + cumTimeSec * 1000,
        legT[i]!,
        44,
      );
      if (i > 0) {
        pts.shift();
        times.shift();
        speedsKmS.shift();
      }
      if (i === 0) {
        firstFlybyPtIdx = pts.length - 1;
        firstFlybyEpochMs = launchMs + legT[0]! * 1000;
      }
      for (let k = 0; k < pts.length; k++) {
        allPts.push(pts[k]!);
        allTimes.push(cumTimeSec + times[k]!);
        allSpeeds.push(speedsKmS[k]!);
      }
      cumTimeSec += legT[i]!;
    }

    const steps: RouteSegment[] = [
      {
        label: `${origin.zh} 停泊轨道离轨点火`,
        detail: `注入前往 ${flybyBodies[0]!.zh} 的借力转移轨道，实需 Δv = ${dvDep.toFixed(2)} km/s`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: dvDep,
        coordTimeSec: 900,
        properTimeSec: 900,
        kind: 'burn',
      },
    ];

    for (let i = 0; i < flybyDetails.length; i++) {
      const fd = flybyDetails[i]!;
      steps.push({
        label: `滑行至 ${fd.body.zh} 引力弹弓窗口`,
        detail: `第 ${i + 1} 段巡航，耗时 ${(legT[i]! / 86400).toFixed(0)} 天`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: 0,
        coordTimeSec: legT[i]!,
        properTimeSec: legT[i]!,
        kind: 'coast',
      });
      steps.push({
        label: `${fd.body.zh} 引力弹弓飞掠 (+${fd.freeDvKmS.toFixed(2)} km/s)`,
        detail: `近心点高度 ${Math.round(fd.periAltKm).toLocaleString()} km，双曲线偏转 ${fd.deflectDeg.toFixed(1)}°，免费借力 ${fd.freeDvKmS.toFixed(2)} km/s（奥伯特微调 ${fd.poweredDvKmS.toFixed(2)} km/s）`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: fd.poweredDvKmS,
        coordTimeSec: 3600,
        properTimeSec: 3600,
        kind: 'flip',
      });
    }

    steps.push({
      label: `飞往 ${destination.zh} 末段巡航`,
      detail: `借助引力弹弓能量飞抵目标，耗时 ${(legT[legT.length - 1]! / 86400).toFixed(0)} 天`,
      distanceLy: 0,
      distanceKm: 0,
      deltaVKmS: 0,
      coordTimeSec: legT[legT.length - 1]!,
      properTimeSec: legT[legT.length - 1]!,
      kind: 'coast',
    });
    steps.push({
      label: `${destination.zh} 捕获制动入轨`,
      detail: `目标交会捕获制动 Δv = ${dvArr.toFixed(2)} km/s`,
      distanceLy: 0,
      distanceKm: 0,
      deltaVKmS: dvArr,
      coordTimeSec: 900,
      properTimeSec: 900,
      kind: 'burn',
    });

    const savedDv = directDvKmS - totalDv;
    const chainLabel = flybyBodies.map((b) => b.zh).join(' → ');
    const directDistLy = distanceLy(origin.posLy, destination.posLy);
    const propNeeded = computePropellantNeededTons(ship, totalDv);
    const feasible = shipDv >= totalDv;
    const peakVel = Math.sqrt(MU_SUN_KM3_S2 * (2 / (r1AU * AU_IN_KM) - 1 / legA[0]!));

    bestPlan = {
      id: `gravity-assist-${origin.id}-${chainIds.join('-')}-${destination.id}`,
      title: `引力弹弓转移 · 经 ${chainLabel}`,
      subtitle: `免费借力 +${dvFreeAssistTotal.toFixed(2)} km/s · 较直飞省 ${savedDv.toFixed(2)} km/s`,
      mode: 'hohmann',
      origin,
      destination,
      ship,
      directDistanceLy: directDistLy,
      pathDistanceLy: directDistLy * 1.45,
      requiredDeltaVKmS: totalDv,
      shipDeltaVKmS: shipDv,
      deltaVUtilization: totalDv / Math.max(0.01, shipDv),
      feasible,
      feasibilityNote: feasible
        ? `引力弹弓可行！较直飞节省 ${savedDv.toFixed(2)} km/s（余量 ${(shipDv - totalDv).toFixed(2)} km/s）`
        : `经引力弹弓已省 ${savedDv.toFixed(2)} km/s，仍缺 ${(totalDv - shipDv).toFixed(2)} km/s`,
      propellantNeededTons: propNeeded,
      coordTimeSec: cumTimeSec,
      properTimeSec: cumTimeSec,
      peakVelKmS: peakVel,
      peakBeta: peakVel / C_KM_S,
      peakGamma: 1,
      hohmannInfo: {
        departureBurnKmS: dvDep,
        arrivalBurnKmS: dvArr,
        planeChangeKmS: dvFlybyTotal,
        semiMajorAxisAU: legA[0]! / AU_IN_KM,
        phaseAngleDeg: 0,
        synodicPeriodDays: 365.25,
      },
      pointsLy: allPts,
      pointTimesSec: allTimes,
      pointSpeedsKmS: allSpeeds,
      highlightIndex: firstFlybyPtIdx,
      highlightLabel: `${flybyBodies[0]!.zh}引力弹弓 (${new Date(firstFlybyEpochMs).getUTCFullYear()}-${String(new Date(firstFlybyEpochMs).getUTCMonth() + 1).padStart(2, '0')} · +${flybyDetails[0]!.freeDvKmS.toFixed(1)} km/s)`,
      patchedConics: {
        ...(buildLocalConicSpec(origin, vInfDep, dvDep, true, options, 0.4)
          ? { departure: buildLocalConicSpec(origin, vInfDep, dvDep, true, options, 0.4)! }
          : {}),
        ...(buildLocalConicSpec(destination, vInfArr, dvArr, false, options, 2.35)
          ? { arrival: buildLocalConicSpec(destination, vInfArr, dvArr, false, options, 2.35)! }
          : {}),
      },
      steps,
      color: '#10b981',
      notes: [
        `引力弹弓自动寻路：借力序列 ${origin.zh} → ${chainLabel} → ${destination.zh}，总计免费获取 ${dvFreeAssistTotal.toFixed(2)} km/s 动量交换，较直飞霍曼转移节省 ${savedDv.toFixed(2)} km/s 燃料 Δv！`,
      ],
    };
  }

  return bestPlan;
}

/**
 * 1. HOHMANN TRANSFER CALCULATOR (with optional Automatic Gravity Assist Optimizer)
 */
export const MAX_HOHMANN_SPEED_FACTOR = 20;

export function computeHohmannRoute(
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  options: PlanOptions = {},
  allBodies: CelestialBody[] = [],
): RoutePlan {
  const shipDv = options.shipDeltaVOverrideKmS ?? computeShipDeltaVKmS(ship);
  const directDistLy = distanceLy(origin.posLy, destination.posLy);
  const includeWells = options.includeGravityWells ?? true;
  const requestedSpeedFactor = options.hohmannSpeedFactor ?? 1;
  const speedFactor = Number.isFinite(requestedSpeedFactor)
    ? Math.max(1, Math.min(MAX_HOHMANN_SPEED_FACTOR, requestedSpeedFactor))
    : 1;
  const isFastTransfer = speedFactor > 1.02;
  const notes: string[] = [];

  // Case A: Local Planet-Moon or Moon-Moon Hohmann / Fast Transfer around the same parent planet
  // (covers Earth<->Moon, Jupiter<->Europa/Io/Ganymede/Callisto, Saturn<->Titan/Enceladus, Mars<->Phobos, Neptune<->Triton!)
  const origParentId = origin.orbit?.parentId;
  const destParentId = destination.orbit?.parentId;
  const sharedPlanetId =
    destParentId && destParentId === origin.id
      ? origin.id
      : origParentId && origParentId === destination.id
        ? destination.id
        : origParentId && origParentId !== 'sol' && origParentId === destParentId
          ? origParentId
          : null;
  const sharedPlanet = sharedPlanetId
    ? allBodies.find((b) => b.id === sharedPlanetId) ??
      (origin.id === sharedPlanetId ? origin : destination.id === sharedPlanetId ? destination : null)
    : null;

  if (isSolarBody(origin) && isSolarBody(destination) && sharedPlanet && sharedPlanet.orbit && sharedPlanet.orbit.muKm3S2 > 0) {
    const muParent = sharedPlanet.orbit.muKm3S2;
    const origAltKm =
      options.originOrbitAltKm !== undefined && options.originOrbitAltKm > 0
        ? options.originOrbitAltKm
        : sharedPlanet.orbit.parkingAltKm;
    const origEcc = Math.max(0, Math.min(0.88, options.originOrbitEcc ?? 0));
    const origNuRad = ((options.originBurnAnomalyDeg ?? 0) * Math.PI) / 180;
    const rPeriParent = sharedPlanet.orbit.radiusKm + Math.max(5, origAltKm);
    const parentParkState = getParkingOrbitStateAtAnomaly(muParent, rPeriParent, origEcc, origNuRad);

    const r1 = origin.id === sharedPlanet.id ? parentParkState.rKm : (origin.orbit?.aAU ?? 0.00257) * AU_IN_KM;
    const r2 = destination.id === sharedPlanet.id ? rPeriParent : (destination.orbit?.aAU ?? 0.00257) * AU_IN_KM;
    const aT = (r1 + r2) / 2;
    const tHoh = Math.PI * Math.sqrt(Math.pow(aT, 3) / muParent);
    const tTransfer = tHoh / speedFactor;
    const vExtra = isFastTransfer
      ? (Math.abs(r2 - r1) / tTransfer) * Math.sqrt(1 - 1 / (speedFactor * speedFactor))
      : 0;

    const vTrans1 = Math.sqrt(muParent * (2 / r1 - 1 / aT));
    const vTrans1Fast = Math.hypot(vTrans1, 0.72 * vExtra);
    const v1Circ = Math.sqrt(muParent / r1);
    // Exact vector burn from user's departure orbit (r1, vPark, flight-path angle γ at true anomaly ν)
    const vInfDep =
      origin.id === sharedPlanet.id
        ? Math.sqrt(
            Math.max(
              0,
              parentParkState.vParkKmS * parentParkState.vParkKmS +
                vTrans1Fast * vTrans1Fast -
                2 * parentParkState.vParkKmS * vTrans1Fast * parentParkState.cosGamma,
            ),
          )
        : Math.hypot(Math.abs(vTrans1 - v1Circ), 0.72 * vExtra);

    const vTrans2 = Math.sqrt(muParent * (2 / r2 - 1 / aT));
    const v2Circ = Math.sqrt(muParent / r2);
    const vInfArr = Math.hypot(Math.abs(v2Circ - vTrans2), 0.85 * vExtra);

    // If departing from a moon, include Oberth escape from moon parking orbit; if from parent planet, vInfDep IS the exact burn Δv!
    const dvDep =
      includeWells && origin.id !== sharedPlanet.id
        ? computeOberthDepartureBurnKmS(origin, vInfDep, options)
        : vInfDep;
    // If arriving at a moon, include Oberth capture into moon target orbit; if at parent planet, respect flyby/capture mode
    const dvArr =
      options.targetCaptureMode === 'flyby'
        ? 0
        : includeWells && destination.id !== sharedPlanet.id
          ? computeOberthCaptureBurnKmS(destination, vInfArr, options)
          : vInfArr;

    const totalDv = dvDep + dvArr;
    const propNeeded = computePropellantNeededTons(ship, totalDv);
    const feasible = shipDv >= totalDv;

    // Compute exact planet-centered Keplerian transfer ellipse directly from the departure burn point on the parking orbit
    // to the arrival Pe point on the target capture orbit (zero artificial offset blending!)
    const cosE = Math.cos(OBLIQUITY_J2000_RAD);
    const sinE = Math.sin(OBLIQUITY_J2000_RAD);
    const launchMs = options.launchEpochMs ?? Date.now();
    const parentLaunch = getSolarBodyPosAtMs(sharedPlanet.id, launchMs);
    const parentArrive = getSolarBodyPosAtMs(sharedPlanet.id, launchMs + tTransfer * 1000);
    const origLaunch = getSolarBodyPosAtMs(origin.id, launchMs);
    const destArrive = getSolarBodyPosAtMs(destination.id, launchMs + tTransfer * 1000);

    const rawStartEq: Vec3 = [
      origLaunch[0] - parentLaunch[0],
      origLaunch[1] - parentLaunch[1],
      origLaunch[2] - parentLaunch[2],
    ];
    const rawEndEq: Vec3 = [
      destArrive[0] - parentArrive[0],
      destArrive[1] - parentArrive[1],
      destArrive[2] - parentArrive[2],
    ];
    const rawEndEcl: Vec3 = [
      rawEndEq[0],
      rawEndEq[1] * cosE + rawEndEq[2] * sinE,
      -rawEndEq[1] * sinE + rawEndEq[2] * cosE,
    ];
    const endBaseAngle = Math.atan2(rawEndEcl[1], rawEndEcl[0]);
    // Exact physical transfer sweep angle: 180° for standard Hohmann (1x), tighter ~100°–140° for fast high-energy transfers!
    const targetSweep = Math.max(0.56 * Math.PI, Math.min(Math.PI, Math.PI / Math.pow(speedFactor, 0.42)));
    // Align departure burn point exactly targetSweep behind arrival so the transfer conic leaves Pe 100% tangentially!
    const depPeriAngle = endBaseAngle - targetSweep - origNuRad;
    const arrPeriAngle = endBaseAngle;
    const depConic = buildLocalConicSpec(origin, vInfDep, dvDep, true, options, depPeriAngle);
    const arrConic = buildLocalConicSpec(destination, vInfArr, dvArr, false, options, arrPeriAngle);

    const depBurnOffset: Vec3 = depConic
      ? getConicPointOffsetIcrsLy(depConic, ((depConic.burnAnomalyDeg ?? 0) * Math.PI) / 180)
      : [0, 0, 0];
    const arrPeOffset: Vec3 = arrConic ? getConicPointOffsetIcrsLy(arrConic, 0) : [0, 0, 0];

    const startRelEq: Vec3 = [
      rawStartEq[0] + depBurnOffset[0],
      rawStartEq[1] + depBurnOffset[1],
      rawStartEq[2] + depBurnOffset[2],
    ];
    const endRelEq: Vec3 = [
      rawEndEq[0] + arrPeOffset[0],
      rawEndEq[1] + arrPeOffset[1],
      rawEndEq[2] + arrPeOffset[2],
    ];

    // Convert true departure & arrival relative positions to parent ecliptic plane and solve EXACT tangential conic!
    // r(ν) = rStart*(1 + eConic) / (1 + eConic*cos(ν)) for ν ∈ [0, dTheta] -> dr/dν = 0 at Pe (100% tangent, zero kink!)
    const startEcl: Vec3 = [
      startRelEq[0],
      startRelEq[1] * cosE + startRelEq[2] * sinE,
      -startRelEq[1] * sinE + startRelEq[2] * cosE,
    ];
    const endEcl: Vec3 = [
      endRelEq[0],
      endRelEq[1] * cosE + endRelEq[2] * sinE,
      -endRelEq[1] * sinE + endRelEq[2] * cosE,
    ];
    const rStartLy = Math.hypot(startEcl[0], startEcl[1]) || r1 / LY_IN_KM;
    const rEndLy = Math.hypot(endEcl[0], endEcl[1]) || r2 / LY_IN_KM;
    const startAngle = Math.atan2(startEcl[1], startEcl[0]);
    const endAngle = Math.atan2(endEcl[1], endEcl[0]);
    let dTheta = ((endAngle - startAngle) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    if (dTheta < 0.52 * Math.PI || dTheta > 1.05 * Math.PI) dTheta = targetSweep;

    const outward = rEndLy >= rStartLy;
    const cosD = Math.cos(dTheta);
    // Exact analytical conic eccentricity so r(0) = rStart, dr/dν(0) = 0 (tangent at Pe!), and r(dTheta) = rEnd!
    const eConic = outward
      ? (rEndLy - rStartLy) / Math.max(1e-12, rStartLy - rEndLy * cosD)
      : (rStartLy - rEndLy) / Math.max(1e-12, rEndLy - rStartLy * cosD);
    const pConic = outward ? rStartLy * (1 + eConic) : rEndLy * (1 + eConic);

    const pts: Vec3[] = [];
    const relPtsEq: Vec3[] = [];
    const rList: number[] = [];
    for (let i = 0; i <= 48; i++) {
      const f = i / 48;
      const nu = outward ? f * dTheta : (1 - f) * dTheta;
      const r = pConic / Math.max(1e-6, 1 + eConic * Math.cos(nu));
      rList.push(r);
      const theta = startAngle + f * dTheta;
      const zEcl = startEcl[2] * (1 - f) + endEcl[2] * f;
      const relEq = eclipticToEquatorial([r * Math.cos(theta), r * Math.sin(theta), zEcl]);
      relPtsEq.push(relEq);
    }

    // Exact Kepler's Second Law (dA/dt = const => dt ∝ r² dθ) so ship speed & position follow real orbital timing (no teleporting near Ap!)
    const cumArea: number[] = [0];
    for (let i = 1; i < rList.length; i++) {
      const rPrev = rList[i - 1]!;
      const rCurr = rList[i]!;
      cumArea.push(cumArea[i - 1]! + 0.5 * (rPrev * rPrev + rCurr * rCurr));
    }
    const totalArea = cumArea[cumArea.length - 1] || 1;
    const pointTimesSec: number[] = [];
    for (let i = 0; i < relPtsEq.length; i++) {
      const tSec = (cumArea[i]! / totalArea) * tTransfer;
      pointTimesSec.push(tSec);
      const relEq = relPtsEq[i]!;
      const parentAtT = getSolarBodyPosAtMs(sharedPlanet.id, launchMs + tSec * 1000);
      pts.push([parentAtT[0] + relEq[0], parentAtT[1] + relEq[1], parentAtT[2] + relEq[2]]);
    }

    const isFlyby = options.targetCaptureMode === 'flyby';
    let totalMissionSec = tTransfer;
    let flybyHighlightIdx: number | undefined;
    let flybyHighlightLabel: string | undefined;

    if (isFlyby && relPtsEq.length >= 2) {
      flybyHighlightIdx = pts.length - 1;
      flybyHighlightLabel = `${destination.zh} 飞掠 (v∞=${vInfArr.toFixed(2)} km/s)`;
      const lastRel = relPtsEq[relPtsEq.length - 1]!;
      const prevRel = relPtsEq[relPtsEq.length - 2]!;
      const tan: Vec3 = [lastRel[0] - prevRel[0], lastRel[1] - prevRel[1], lastRel[2] - prevRel[2]];
      const tanLen = Math.hypot(tan[0], tan[1], tan[2]) || 1;
      const vPostSpeed = Math.hypot(vTrans2, 0.85 * vExtra);
      const r0Km: Vec3 = [lastRel[0] * LY_IN_KM, lastRel[1] * LY_IN_KM, lastRel[2] * LY_IN_KM];
      const v0KmS: Vec3 = [
        (tan[0] / tanLen) * vPostSpeed,
        (tan[1] / tanLen) * vPostSpeed,
        (tan[2] / tanLen) * vPostSpeed,
      ];
      const postDurationSec = tTransfer * 0.65;
      const post = propagateTwoBodyPostFlybyKm(r0Km, v0KmS, muParent, postDurationSec, 28);
      for (let k = 0; k < post.positionsKm.length; k++) {
        const pKm = post.positionsKm[k]!;
        const tSec = tTransfer + post.timesOffsetSec[k]!;
        const parentAtT = getSolarBodyPosAtMs(sharedPlanet.id, launchMs + tSec * 1000);
        pts.push([
          parentAtT[0] + pKm[0] / LY_IN_KM,
          parentAtT[1] + pKm[1] / LY_IN_KM,
          parentAtT[2] + pKm[2] / LY_IN_KM,
        ]);
        pointTimesSec.push(tSec);
      }
      totalMissionSec = tTransfer + postDurationSec;
    }

    const pathDistLy = directDistLy * (1 + 0.18 / speedFactor);
    const isEM = sharedPlanet.id === 'earth';
    notes.push(
      isFlyby
        ? `${sharedPlanet.zh}系飞掠轨道：在 ${(tTransfer / 86400).toFixed(1)} 天飞掠 ${destination.zh}（无捕获制动），随后沿母星引力场继续惯性滑行 ${((totalMissionSec - tTransfer) / 86400).toFixed(1)} 天。`
        : isFastTransfer
          ? `${sharedPlanet.zh}系快速高能转移（${speedFactor.toFixed(1)}× 提速）：将航程从 ${(tHoh / 86400).toFixed(1)} 天压缩至 ${(tTransfer / 86400).toFixed(1)} 天。`
          : isEM
            ? '地月霍曼转移（含近地轨道 TLI 注入与近月轨道 LOI 捕获），与阿波罗计划地月转移轨道一致。'
            : `${sharedPlanet.zh}局部卫星系霍曼转移（以 ${sharedPlanet.zh} 引力常数 μ 精确计算停泊离轨与卫星捕获 Δv）。`,
    );

    return {
      id: `hohmann-${origin.id}-${destination.id}`,
      title: isFlyby
        ? `飞掠轨道 · ${sharedPlanet.zh}系${isFastTransfer ? ` ${speedFactor.toFixed(1)}×` : ''}`
        : isFastTransfer
          ? `快速高能转移 · ${sharedPlanet.zh}系 ${speedFactor.toFixed(1)}×`
          : `霍曼转移轨道 · ${sharedPlanet.zh}局部系`,
      subtitle: isFlyby
        ? `到达飞掠 ${(tTransfer / 86400).toFixed(1)} 天 · 已绘出后续滑行轨迹`
        : isFastTransfer
          ? `高能双曲线直飞 · 省时 ${((tHoh - tTransfer) / 86400).toFixed(1)} 天`
          : '最小能量椭圆转移 (离轨注入 + 近轨捕获)',
      mode: 'hohmann',
      origin,
      destination,
      ship,
      directDistanceLy: directDistLy,
      pathDistanceLy: pathDistLy,
      requiredDeltaVKmS: totalDv,
      shipDeltaVKmS: shipDv,
      deltaVUtilization: totalDv / Math.max(0.01, shipDv),
      feasible,
      feasibilityNote: feasible
        ? `Δv 充裕（余量 ${(shipDv - totalDv).toFixed(2)} km/s）`
        : `Δv 不足，尚缺 ${(totalDv - shipDv).toFixed(2)} km/s`,
      propellantNeededTons: propNeeded,
      coordTimeSec: totalMissionSec,
      properTimeSec: totalMissionSec,
      peakVelKmS: Math.hypot(Math.max(vTrans1, vTrans2), 0.72 * vExtra),
      peakBeta: Math.hypot(Math.max(vTrans1, vTrans2), 0.72 * vExtra) / C_KM_S,
      peakGamma: 1,
      hohmannInfo: {
        departureBurnKmS: dvDep,
        arrivalBurnKmS: dvArr,
        planeChangeKmS: 0.05,
        semiMajorAxisAU: aT / AU_IN_KM,
        phaseAngleDeg: 115,
        synodicPeriodDays: 29.53,
      },
      pointsLy: pts,
      pointTimesSec,
      ...(flybyHighlightIdx !== undefined ? { highlightIndex: flybyHighlightIdx } : {}),
      ...(flybyHighlightLabel ? { highlightLabel: flybyHighlightLabel } : {}),
      patchedConics: {
        ...(depConic ? { departure: depConic } : {}),
        ...(arrConic ? { arrival: arrConic } : {}),
      },
      steps: [
        {
          label: `${origin.zh} 停泊轨道转移注入点火`,
          detail: `加速 Δv = ${dvDep.toFixed(2)} km/s 进入${isFastTransfer ? '高能快速' : '局部'}转移轨道`,
          distanceLy: 0,
          distanceKm: 0,
          deltaVKmS: dvDep,
          coordTimeSec: 360,
          properTimeSec: 360,
          kind: 'burn',
        },
        {
          label: isFastTransfer ? `${sharedPlanet.zh}系高能快速滑行` : `${sharedPlanet.zh}系无动力椭圆滑行`,
          detail: `沿 ${Math.round(r1).toLocaleString()} km → ${Math.round(r2).toLocaleString()} km 局部轨道滑行`,
          distanceLy: pathDistLy,
          distanceKm: pathDistLy * LY_IN_KM,
          deltaVKmS: 0,
          coordTimeSec: Math.max(60, tTransfer - 660),
          properTimeSec: Math.max(60, tTransfer - 660),
          kind: 'coast',
        },
        ...(isFlyby
          ? [
              {
                label: `高速飞掠 ${destination.zh} (无制动)`,
                detail: `飞掠相对速度 v∞ = ${vInfArr.toFixed(2)} km/s，不消耗捕获燃料，继续沿惯性轨道滑行`,
                distanceLy: 0,
                distanceKm: 0,
                deltaVKmS: 0,
                coordTimeSec: Math.max(60, totalMissionSec - tTransfer),
                properTimeSec: Math.max(60, totalMissionSec - tTransfer),
                kind: 'coast' as const,
              },
            ]
          : [
              {
                label: `${destination.zh} 近轨捕获制动`,
                detail: `逆向制动 Δv = ${dvArr.toFixed(2)} km/s 切入目标停泊圆轨`,
                distanceLy: 0,
                distanceKm: 0,
                deltaVKmS: dvArr,
                coordTimeSec: 300,
                properTimeSec: 300,
                kind: 'burn' as const,
              },
            ]),
      ],
      color: isFlyby ? '#a855f7' : isFastTransfer ? '#f59e0b' : '#38bdf8',
      notes,
    };
  }

  // Case B: Interplanetary Heliocentric Hohmann / Fast High-Energy Transfer (supports planets, dwarf planets, AND their moons!)
  if (isSolarBody(origin) && isSolarBody(destination) && origin.id !== 'sol' && destination.id !== 'sol') {
    const origHost = resolveSolarHostPlanet(origin, allBodies);
    const destHost = resolveSolarHostPlanet(destination, allBodies);
    const r1AU = origHost.orbit?.aAU ?? 1.0;
    const r2AU = destHost.orbit?.aAU ?? 1.0;
    const r1Km = r1AU * AU_IN_KM;
    const r2Km = r2AU * AU_IN_KM;
    const aTransferKm = (r1Km + r2Km) / 2;
    const aTransferAU = aTransferKm / AU_IN_KM;

    const tHohSec = Math.PI * Math.sqrt(Math.pow(aTransferKm, 3) / MU_SUN_KM3_S2);
    const tTransferSec = tHohSec / speedFactor;
    const vExtra = isFastTransfer
      ? (Math.abs(r2Km - r1Km) / tTransferSec) * Math.sqrt(1 - 1 / (speedFactor * speedFactor))
      : 0;

    const v1Circ = Math.sqrt(MU_SUN_KM3_S2 / r1Km);
    const v2Circ = Math.sqrt(MU_SUN_KM3_S2 / r2Km);
    const vTrans1 = Math.sqrt(MU_SUN_KM3_S2 * (2 / r1Km - 1 / aTransferKm));
    const vTrans2 = Math.sqrt(MU_SUN_KM3_S2 * (2 / r2Km - 1 / aTransferKm));

    // Inclination change combined vectorally into arrival/departure excess velocity (realistic combined burn, not double-counted!)
    const deltaIncRad =
      (Math.abs((origHost.orbit?.iDeg ?? 0) - (destHost.orbit?.iDeg ?? 0)) * Math.PI) / 180;
    const vPlaneRaw = 2 * Math.min(vTrans1, vTrans2) * Math.sin(deltaIncRad / 2);

    const vInf1Hoh = Math.abs(vTrans1 - v1Circ);
    const vInf2Hoh = Math.abs(v2Circ - vTrans2);
    const vInf1 = isFastTransfer ? Math.hypot(vInf1Hoh, 0.72 * vExtra) : vInf1Hoh;
    const vInf2Base = isFastTransfer ? Math.hypot(vInf2Hoh, 0.85 * vExtra) : vInf2Hoh;
    const vInf2 = Math.hypot(vInf2Base, 0.55 * vPlaneRaw);
    const dvPlane = Math.max(0, vInf2 - vInf2Base);

    // Include Oberth effect departure from host parking orbit & target capture orbit settings
    const dv1 = includeWells ? computeOberthDepartureBurnKmS(origHost, vInf1, options) : vInf1;
    let dv2 = includeWells
      ? computeOberthCaptureBurnKmS(destHost, vInf2, options)
      : options.targetCaptureMode === 'flyby'
        ? 0
        : vInf2;
    // If destination is a moon of another planet (e.g. Earth -> Europa / Titan), add realistic moon rendezvous & insertion Δv
    if (
      destination.id !== destHost.id &&
      options.targetCaptureMode !== 'flyby' &&
      includeWells &&
      destination.orbit &&
      destination.orbit.muKm3S2 > 0
    ) {
      dv2 += computeOberthCaptureBurnKmS(destination, 1.15, options);
    }

    const totalDv = dv1 + dv2;
    const captureSummary = describeCaptureMode(destination, options);
    notes.push(`目标轨道设定：${captureSummary}（到达制动 Δv = ${dv2.toFixed(2)} km/s）。`);

    // If Automatic Gravity Assist is enabled (and user didn't request a fast direct sprint), check slingshot chains!
    if (!isFastTransfer && options.enableGravityAssist && allBodies.length > 0) {
      const assistPlan = computeBestGravityAssistRoute(
        origin,
        destination,
        ship,
        allBodies,
        totalDv,
        options,
      );
      if (assistPlan) return assistPlan;
    }

    // Synodic period & required launch phase angle
    const T1 = origin.orbit?.periodYears ?? 1;
    const T2 = destination.orbit?.periodYears ?? 1.88;
    const synodicDays =
      Math.abs(1 / T1 - 1 / T2) > 1e-6 ? 365.25 / Math.abs(1 / T1 - 1 / T2) : 0;
    const phaseAngleDeg = 180 * (1 - Math.pow((r1AU + r2AU) / (2 * r2AU), 1.5));

    // Build 3D Heliocentric Keplerian transfer ellipse directly from the true departure burn position -> true arrival Pe position!
    const cosE = Math.cos(OBLIQUITY_J2000_RAD);
    const sinE = Math.sin(OBLIQUITY_J2000_RAD);
    const launchMs = options.launchEpochMs ?? Date.now();
    const rawStartIcrs = getSolarBodyPosAtMs(origin.id, launchMs);
    const rawArriveIcrs = getSolarBodyPosAtMs(destination.id, launchMs + tTransferSec * 1000);

    const rawStartAngle = Math.atan2(
      rawStartIcrs[1] * cosE + rawStartIcrs[2] * sinE,
      rawStartIcrs[0],
    );
    const rawEndAngle = Math.atan2(
      rawArriveIcrs[1] * cosE + rawArriveIcrs[2] * sinE,
      rawArriveIcrs[0],
    );
    const depConicB = buildLocalConicSpec(origHost, vInf1, dv1, true, options, rawStartAngle + Math.PI * 0.5);
    const arrConicB = buildLocalConicSpec(destHost, vInf2, dv2, false, options, rawEndAngle - Math.PI * 0.4);
    const depOffsetB: Vec3 = depConicB
      ? getConicPointOffsetIcrsLy(depConicB, ((depConicB.burnAnomalyDeg ?? 0) * Math.PI) / 180)
      : [0, 0, 0];
    const arrOffsetB: Vec3 = arrConicB ? getConicPointOffsetIcrsLy(arrConicB, 0) : [0, 0, 0];

    const startIcrs: Vec3 = [
      rawStartIcrs[0] + depOffsetB[0],
      rawStartIcrs[1] + depOffsetB[1],
      rawStartIcrs[2] + depOffsetB[2],
    ];
    const arriveIcrs: Vec3 = [
      rawArriveIcrs[0] + arrOffsetB[0],
      rawArriveIcrs[1] + arrOffsetB[1],
      rawArriveIcrs[2] + arrOffsetB[2],
    ];

    const oxEcl = startIcrs[0] / AU_IN_LY;
    const oyEcl = (startIcrs[1] * cosE + startIcrs[2] * sinE) / AU_IN_LY;
    const ozEcl = (-startIcrs[1] * sinE + startIcrs[2] * cosE) / AU_IN_LY;

    const dxEcl = arriveIcrs[0] / AU_IN_LY;
    const dyEcl = (arriveIcrs[1] * cosE + arriveIcrs[2] * sinE) / AU_IN_LY;
    const dzEcl = (-arriveIcrs[1] * sinE + arriveIcrs[2] * cosE) / AU_IN_LY;

    const rStart = Math.hypot(oxEcl, oyEcl) || r1AU;
    const rEnd = Math.hypot(dxEcl, dyEcl) || r2AU;
    const startAngle = Math.atan2(oyEcl, oxEcl);
    const endAngle = Math.atan2(dyEcl, dxEcl);
    // Fast transfers sweep a tighter direct chord; standard Hohmann sweeps ~180°
    const minSweep = Math.max(0.18 * Math.PI, (0.45 * Math.PI) / speedFactor);
    let dTheta = ((endAngle - startAngle) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    if (dTheta < minSweep) dTheta += 2 * Math.PI;

    const eTrans = Math.abs(rEnd - rStart) / (rStart + rEnd);
    const aPlot = (rStart + rEnd) / 2;
    const pTrans = aPlot * (1 - eTrans * eTrans);
    const outward = rEnd >= rStart;

    const pts: Vec3[] = [];
    const eclPtsAU: Vec3[] = [];
    const rListB: number[] = [];
    const stepsN = 80;
    for (let i = 0; i <= stepsN; i++) {
      const f = i / stepsN;
      const nu = outward ? f * Math.PI : Math.PI + f * Math.PI;
      const rHoh = pTrans / (1 + eTrans * Math.cos(nu));
      // Fast high-energy transfers cut a straighter radial chord between rStart and rEnd
      const rLin = rStart * (1 - f) + rEnd * f;
      const fastBlend = isFastTransfer ? Math.min(0.65, (speedFactor - 1) * 0.25) : 0;
      const r = rHoh * (1 - fastBlend) + rLin * fastBlend;
      rListB.push(r);
      const theta = startAngle + f * dTheta;
      const zEcl = ozEcl * (1 - f) + dzEcl * f;
      const eclAU: Vec3 = [r * Math.cos(theta), r * Math.sin(theta), zEcl];
      eclPtsAU.push(eclAU);
      const eqAU = eclipticToEquatorial(eclAU);
      pts.push([eqAU[0] * AU_IN_LY, eqAU[1] * AU_IN_LY, eqAU[2] * AU_IN_LY]);
    }
    // Exact Kepler's Second Law swept-area timestamps (dt ∝ r² dθ)
    const cumAreaB: number[] = [0];
    for (let i = 1; i < rListB.length; i++) {
      const rPrev = rListB[i - 1]!;
      const rCurr = rListB[i]!;
      cumAreaB.push(cumAreaB[i - 1]! + 0.5 * (rPrev * rPrev + rCurr * rCurr));
    }
    const totalAreaB = cumAreaB[cumAreaB.length - 1] || 1;
    const pointTimesSec: number[] = cumAreaB.map((a) => (a / totalAreaB) * tTransferSec);

    const isFlyby = options.targetCaptureMode === 'flyby';
    let totalMissionSec = tTransferSec;
    let flybyHighlightIdx: number | undefined;
    let flybyHighlightLabel: string | undefined;

    if (isFlyby && eclPtsAU.length >= 2) {
      flybyHighlightIdx = pts.length - 1;
      flybyHighlightLabel = `${destination.zh} 飞掠 (v∞=${vInf2.toFixed(1)} km/s)`;

      const lastEcl = eclPtsAU[eclPtsAU.length - 1]!;
      const prevEcl = eclPtsAU[eclPtsAU.length - 2]!;
      const tan: Vec3 = [lastEcl[0] - prevEcl[0], lastEcl[1] - prevEcl[1], lastEcl[2] - prevEcl[2]];
      const tanLen = Math.hypot(tan[0], tan[1], tan[2]) || 1;
      let ux = tan[0] / tanLen;
      let uy = tan[1] / tanLen;
      const uz = tan[2] / tanLen;

      // Apply realistic hyperbolic gravity-assist bending angle from destination planet's gravity well
      if (destHost.orbit && destHost.orbit.muKm3S2 > 0) {
        const rp = destHost.orbit.radiusKm + Math.max(destHost.orbit.parkingAltKm * 3, destHost.orbit.radiusKm * 0.6);
        const eHyp = 1 + (rp * vInf2 * vInf2) / Math.max(1, destHost.orbit.muKm3S2);
        const deflectRad = Math.min(0.45, 2 * Math.asin(Math.min(0.95, 1 / eHyp)) * 0.45);
        const cD = Math.cos(deflectRad);
        const sD = Math.sin(deflectRad);
        const rx = ux * cD - uy * sD;
        const ry = ux * sD + uy * cD;
        ux = rx;
        uy = ry;
      }

      const vHelioPost = Math.hypot(vTrans2, 0.85 * vExtra);
      const r0Km: Vec3 = [lastEcl[0] * AU_IN_KM, lastEcl[1] * AU_IN_KM, lastEcl[2] * AU_IN_KM];
      const v0KmS: Vec3 = [ux * vHelioPost, uy * vHelioPost, uz * vHelioPost];
      const postDurationSec = tTransferSec * 0.65;
      const post = propagateTwoBodyPostFlybyKm(r0Km, v0KmS, MU_SUN_KM3_S2, postDurationSec, 40);

      for (let k = 0; k < post.positionsKm.length; k++) {
        const pKm = post.positionsKm[k]!;
        const eqAU = eclipticToEquatorial([pKm[0] / AU_IN_KM, pKm[1] / AU_IN_KM, pKm[2] / AU_IN_KM]);
        pts.push([eqAU[0] * AU_IN_LY, eqAU[1] * AU_IN_LY, eqAU[2] * AU_IN_LY]);
        pointTimesSec.push(tTransferSec + post.timesOffsetSec[k]!);
      }
      totalMissionSec = tTransferSec + postDurationSec;
    }

    // Approximate semi-ellipse arc length (Ramanujan)
    const bAU = aTransferAU * Math.sqrt(1 - eTrans * eTrans);
    const h = Math.pow(aTransferAU - bAU, 2) / Math.pow(aTransferAU + bAU, 2);
    const semiPerimeterAU =
      0.5 * Math.PI * (aTransferAU + bAU) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
    const pathDistLy = semiPerimeterAU * AU_IN_LY * (1 - Math.min(0.28, (speedFactor - 1) * 0.09));

    const propNeeded = computePropellantNeededTons(ship, totalDv);
    const feasible = shipDv >= totalDv;
    const peakVel = Math.hypot(Math.max(vTrans1, vTrans2), 0.72 * vExtra);

    if (isFlyby) {
      notes.push(
        `日心飞掠模式：经 ${(tTransferSec / 86400).toFixed(0)} 天高速飞掠 ${destination.zh}（无捕获制动），随后受太阳与目标行星引力偏转，继续沿日心惯性/逃逸轨道滑行 ${((totalMissionSec - tTransferSec) / 86400).toFixed(0)} 天！`,
      );
    } else if (isFastTransfer) {
      notes.push(
        `快速高能转移（${speedFactor.toFixed(1)}× 提速）：以额外燃料 Δv 换取航程大幅缩短，将标准霍曼 ${(tHohSec / 86400).toFixed(0)} 天压缩至 ${(tTransferSec / 86400).toFixed(0)} 天（省时 ${((tHohSec - tTransferSec) / 86400).toFixed(0)} 天），适合星舰三级或核动力飞船！`,
      );
    } else {
      notes.push(
        `日心霍曼转移半长轴 a = ${aTransferAU.toFixed(3)} AU，发射窗口会合周期约 ${synodicDays.toFixed(0)} 天，目标相位角 ${phaseAngleDeg.toFixed(1)}°。`,
      );
    }
    if (includeWells) {
      notes.push('已计入奥伯特效应（Oberth Effect）从停泊轨道出发及目标轨道捕获制动 Δv。');
    }

    return {
      id: `hohmann-${origin.id}-${destination.id}`,
      title: isFlyby
        ? `日心飞掠轨道 · ${destination.zh}${isFastTransfer ? ` (${speedFactor.toFixed(1)}×)` : ''}`
        : isFastTransfer
          ? `快速高能转移 · ${speedFactor.toFixed(1)}× 提速`
          : '霍曼转移轨道 · 最小能量',
      subtitle: isFlyby
        ? `到达飞掠 ${(tTransferSec / 86400).toFixed(0)} 天 · 已绘出飞掠后日心滑行轨迹`
        : isFastTransfer
          ? `较标准霍曼省 ${((tHohSec - tTransferSec) / 86400).toFixed(0)} 天 · 高能 Lambert 直飞`
          : `半长轴 ${aTransferAU.toFixed(2)} AU · 会合周期 ${synodicDays.toFixed(0)} 天`,
      mode: 'hohmann',
      origin,
      destination,
      ship,
      directDistanceLy: directDistLy,
      pathDistanceLy: pathDistLy,
      requiredDeltaVKmS: totalDv,
      shipDeltaVKmS: shipDv,
      deltaVUtilization: totalDv / Math.max(0.01, shipDv),
      feasible,
      feasibilityNote: feasible
        ? `Δv 充裕（余量 ${(shipDv - totalDv).toFixed(2)} km/s）`
        : `Δv 不足，尚缺 ${(totalDv - shipDv).toFixed(2)} km/s（可调低提速倍率或换装核动力/三级星舰）`,
      propellantNeededTons: propNeeded,
      coordTimeSec: totalMissionSec,
      properTimeSec: totalMissionSec,
      peakVelKmS: peakVel,
      peakBeta: peakVel / C_KM_S,
      peakGamma: 1,
      hohmannInfo: {
        departureBurnKmS: dv1,
        arrivalBurnKmS: dv2,
        planeChangeKmS: dvPlane,
        semiMajorAxisAU: aTransferAU,
        phaseAngleDeg,
        synodicPeriodDays: synodicDays,
      },
      pointsLy: pts,
      pointTimesSec,
      ...(flybyHighlightIdx !== undefined ? { highlightIndex: flybyHighlightIdx } : {}),
      ...(flybyHighlightLabel ? { highlightLabel: flybyHighlightLabel } : {}),
      patchedConics: {
        ...(depConicB ? { departure: depConicB } : {}),
        ...(arrConicB ? { arrival: arrConicB } : {}),
      },
      steps: [
        {
          label: `${origin.zh} 停泊轨道${isFastTransfer ? '高能快速' : ''}切入点火`,
          detail: `双曲线超额速度 v∞ = ${vInf1.toFixed(2)} km/s，实需注入 Δv = ${dv1.toFixed(2)} km/s`,
          distanceLy: 0,
          distanceKm: 0,
          deltaVKmS: dv1,
          coordTimeSec: 900,
          properTimeSec: 900,
          kind: 'burn',
        },
        ...(dvPlane > 0.05
          ? [
              {
                label: '轨道倾角修正点火',
                detail: `修正 Δi = ${Math.abs((origin.orbit?.iDeg ?? 0) - (destination.orbit?.iDeg ?? 0)).toFixed(2)}°，消耗 Δv = ${dvPlane.toFixed(2)} km/s`,
                distanceLy: pathDistLy * 0.5,
                distanceKm: pathDistLy * 0.5 * LY_IN_KM,
                deltaVKmS: dvPlane,
                coordTimeSec: tTransferSec * 0.5,
                properTimeSec: tTransferSec * 0.5,
                kind: 'burn' as const,
              },
            ]
          : []),
        {
          label: '日心转移无动力滑行',
          detail: `沿半长轴 ${aTransferAU.toFixed(3)} AU 转移轨道巡航至 ${destination.zh} 交会点`,
          distanceLy: pathDistLy,
          distanceKm: pathDistLy * LY_IN_KM,
          deltaVKmS: 0,
          coordTimeSec: dvPlane > 0.05 ? tTransferSec * 0.5 - 1800 : tTransferSec - 1800,
          properTimeSec: dvPlane > 0.05 ? tTransferSec * 0.5 - 1800 : tTransferSec - 1800,
          kind: 'coast',
        },
        ...(isFlyby
          ? [
              {
                label: `高速飞掠 ${destination.zh} (无制动)`,
                detail: `飞掠超额速度 v∞ = ${vInf2.toFixed(2)} km/s，受行星引力偏转后继续沿日心轨道滑行 ${((totalMissionSec - tTransferSec) / 86400).toFixed(0)} 天`,
                distanceLy: 0,
                distanceKm: 0,
                deltaVKmS: 0,
                coordTimeSec: Math.max(900, totalMissionSec - tTransferSec),
                properTimeSec: Math.max(900, totalMissionSec - tTransferSec),
                kind: 'coast' as const,
              },
            ]
          : [
              {
                label: `${destination.zh} 捕获制动入轨`,
                detail: `交会超额速度 v∞ = ${vInf2.toFixed(2)} km/s，轨道捕获制动 Δv = ${dv2.toFixed(2)} km/s`,
                distanceLy: 0,
                distanceKm: 0,
                deltaVKmS: dv2,
                coordTimeSec: 900,
                properTimeSec: 900,
                kind: 'burn' as const,
              },
            ]),
      ],
      color: isFlyby ? '#a855f7' : isFastTransfer ? '#f59e0b' : '#38bdf8',
      notes,
    };
  }

  // Interstellar ballistic / hyperbolic escape fallback for Hohmann tab
  const cruiseVelKmS = Math.min(Math.max(shipDv * 0.45, 17), 0.25 * C_KM_S);
  const distKm = directDistLy * LY_IN_KM;
  const tSec = distKm / cruiseVelKmS;
  const reqDv = cruiseVelKmS * 2; // accelerate + decelerate
  const feasible = shipDv >= reqDv;
  notes.push(
    '霍曼转移适用于同一中心引力场（如太阳系行星间）。跨恒星际尺度已自动切换为双曲线逃逸—滑行—捕获弹道估算；建议使用「恒加速度航天」或「曲速/虫洞」模式。',
  );

  return {
    id: `hohmann-interstellar-${origin.id}-${destination.id}`,
    title: '星际惯性滑行弹道（非霍曼尺度）',
    subtitle: `以 ${cruiseVelKmS.toFixed(1)} km/s 滑行巡航`,
    mode: 'hohmann',
    origin,
    destination,
    ship,
    directDistanceLy: directDistLy,
    pathDistanceLy: directDistLy,
    requiredDeltaVKmS: reqDv,
    shipDeltaVKmS: shipDv,
    deltaVUtilization: reqDv / Math.max(0.01, shipDv),
    feasible,
    feasibilityNote: feasible
      ? '可完成加速与减速滑行，但耗时极长'
      : '星际距离超出化学/常规霍曼推进包线，建议切换恒加速度或超光速模式',
    propellantNeededTons: computePropellantNeededTons(ship, reqDv),
    coordTimeSec: tSec,
    properTimeSec: tSec,
    peakVelKmS: cruiseVelKmS,
    peakBeta: cruiseVelKmS / C_KM_S,
    peakGamma: 1,
    pointsLy: sampleLine(origin.posLy, destination.posLy, 40),
    pointTimesSec: sampleLinearTimes(41, tSec),
    steps: [
      {
        label: '恒星系逃逸加速点火',
        detail: `加速至 ${cruiseVelKmS.toFixed(1)} km/s 脱离引力井`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: cruiseVelKmS,
        coordTimeSec: 3600,
        properTimeSec: 3600,
        kind: 'burn',
      },
      {
        label: '星际空间惯性滑行',
        detail: `直飞 ${directDistLy.toFixed(3)} 光年`,
        distanceLy: directDistLy,
        distanceKm: distKm,
        deltaVKmS: 0,
        coordTimeSec: tSec,
        properTimeSec: tSec,
        kind: 'coast',
      },
      {
        label: '目标星系减速捕获',
        detail: `逆向制动 Δv = ${cruiseVelKmS.toFixed(1)} km/s`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: cruiseVelKmS,
        coordTimeSec: 3600,
        properTimeSec: 3600,
        kind: 'burn',
      },
    ],
    color: '#94a3b8',
    notes,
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
  const lengthScaleKm = (C_KM_S * C_KM_S) / aKmS2;
  const timeScaleSec = C_KM_S / aKmS2;

  let destArrivalPosLy: Vec3 = [...destStartPosLy];
  let interceptDistLy = Math.max(1e-12, distanceLy(startPosLy, destArrivalPosLy));
  let coordTimeSec = 0;
  let properTimeSec = 0;
  let gammaMax = 1;
  let etaMax = 0;
  let hitSpeedCap = false;
  let tCoastSec = 0;
  let tauCoastSec = 0;
  let dCoastKm = 0;
  let interceptConverged = false;

  const solveFlightTime = (distance: number) => {
    const distKmIter = Math.max(1, distance * LY_IN_KM);
    // In automatic mode reserve at least half the distance for coasting.
    const burnDistanceLimitKm = distKmIter / (automaticCoast ? 4 : 2);
    const distanceEta = 2 * Math.asinh(Math.sqrt(burnDistanceLimitKm / (2 * lengthScaleKm)));
    etaMax = Math.min(maxEta, distanceEta);
    gammaMax = Math.cosh(etaMax);
    const halfSinh = Math.sinh(etaMax / 2);
    dCoastKm = Math.max(0, distKmIter - 4 * lengthScaleKm * halfSinh * halfSinh);
    hitSpeedCap = dCoastKm > distKmIter * 1e-12;
    if (!hitSpeedCap) dCoastKm = 0;
    tCoastSec = dCoastKm / (C_KM_S * Math.tanh(etaMax));
    tauCoastSec = tCoastSec / gammaMax;
    coordTimeSec = 2 * timeScaleSec * Math.sinh(etaMax) + tCoastSec;
    properTimeSec = 2 * timeScaleSec * etaMax + tauCoastSec;
    return coordTimeSec;
  };

  if (threePhase) {
    // Bracket the time at which the flight can reach the moving target. A fixed-point
    // iteration can oscillate for a low cruise speed and a fast-orbiting destination.
    const initialTimeSec = solveFlightTime(interceptDistLy);
    let lowSec = 0;
    let highSec = initialTimeSec / 8;
    for (let attempt = 0; attempt < 120; attempt++) {
      const position = getTargetPosAtOffsetSec(highSec);
      const range = distanceLy(startPosLy, position);
      if (!Number.isFinite(range) || highSec > (8.64e15 - launchMs) / 1000) break;
      if (solveFlightTime(range) <= highSec) {
        for (let refinement = 0; refinement < 48; refinement++) {
          const middleSec = (lowSec + highSec) / 2;
          const middleRange = distanceLy(startPosLy, getTargetPosAtOffsetSec(middleSec));
          if (solveFlightTime(middleRange) > middleSec) lowSec = middleSec;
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
    solveFlightTime(interceptDistLy);
  } else {
    for (let iter = 0; iter < 8; iter++) {
      solveFlightTime(interceptDistLy);
      const nextArrival = getTargetPosAtOffsetSec(coordTimeSec);
      const nextDistLy = Math.max(1e-12, distanceLy(startPosLy, nextArrival));
      if (!Number.isFinite(nextDistLy)) break;
      destArrivalPosLy = nextArrival;
      if (Math.abs(nextDistLy - interceptDistLy) / interceptDistLy < 1e-6) {
        interceptDistLy = nextDistLy;
        break;
      }
      interceptDistLy = nextDistLy;
    }
    solveFlightTime(interceptDistLy);
  }

  const distKm = Math.max(1, interceptDistLy * LY_IN_KM);
  const tAccCapSec = timeScaleSec * Math.sinh(etaMax);
  const tauAccCapSec = timeScaleSec * etaMax;
  const dAccCapKm = (distKm - dCoastKm) / 2;
  const peakBeta = Math.tanh(etaMax);
  const peakVelKmS = peakBeta * C_KM_S;
  // Relativistic Δv is ONLY spent during acceleration + deceleration (zero propellant spent during coast!)
  const requiredDeltaVKmS = 2 * C_KM_S * etaMax;

  // Compute how far the moving target traveled during the flight (lead distance!)
  const targetLeadDistLy = distanceLy(destStartPosLy, destArrivalPosLy);

  const propNeeded = computePropellantNeededTons(ship, requiredDeltaVKmS);
  const feasible = shipDv >= requiredDeltaVKmS && (!threePhase || interceptConverged);

  const notes: string[] = [];
  if (threePhase && !interceptConverged) {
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
    const capStr = peakBeta >= 0.01 ? `${(peakBeta * 100).toFixed(2)}% c` : `${peakVelKmS.toFixed(2)} km/s`;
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

  if (!threePhase && ship.id === 'hail-mary' && destination.name.toLowerCase().includes('tau ceti')) {
    notes.push(
      '《挽救计划》经典航线验证：圣母玛利亚号以 1.5g 噬星体光子自旋推进前往 11.9 光年外的天仓五，船上耗时 ~4.0 年，地球已过去 ~13.0 年！',
    );
  }

  const pts: Vec3[] = [];
  const speeds: number[] = [];
  const brakeStartSec = tAccCapSec + tCoastSec;
  const subdivisions = 32;
  const times = Array.from({ length: subdivisions + 1 }, (_, index) => (index / subdivisions) * tAccCapSec);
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
      const scaledTime = Math.max(0, accelerating ? t : coordTimeSec - t) / timeScaleSec;
      const gamma = Math.hypot(1, scaledTime);
      const burnDistanceKm = Math.min(dAccCapKm, (lengthScaleKm * scaledTime ** 2) / (1 + gamma));
      distanceKm = accelerating ? burnDistanceKm : distKm - burnDistanceKm;
      speedKmS = (C_KM_S * scaledTime) / gamma;
    }
    pts.push(lerpVec3(startPosLy, destArrivalPosLy, distanceKm / distKm));
    speeds.push(speedKmS);
  }

  return {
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
    feasibilityNote: threePhase && !interceptConverged
      ? '当前巡航速度下未能求得目标交会点'
      : feasible
      ? `推进剂充足（消耗 ${propNeeded.toFixed(1)} t / 携带 ${ship.propellantMassTons} t）`
      : `Δv 超出飞船携带燃料上限（需 ${requiredDeltaVKmS.toFixed(0)} km/s，可用 ${shipDv.toFixed(0)} km/s）`,
    propellantNeededTons: propNeeded,
    coordTimeSec,
    properTimeSec,
    peakVelKmS,
    peakBeta,
    peakGamma: gammaMax,
    accelUsedG: accelG,
    pointsLy: pts,
    pointTimesSec: times,
    pointSpeedsKmS: speeds,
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
            detail: `持续逆向制动直至与运动中的 ${destination.zh} 相对速度归零并交会捕获`,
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
  const speedC = warpFactorToSpeedC(warp);
  const speedKmS = speedC * C_KM_S;

  const tSec = (directDistLy / speedC) * SEC_PER_YEAR;
  // Sublight impulse Δv required to clear departure/arrival gravity wells
  const impulseDvKmS = 45.0;
  const propNeeded = computePropellantNeededTons(ship, impulseDvKmS);

  const notes: string[] = [
    `采用《星际迷航》TNG 曲速标度：Warp ${warp.toFixed(1)} ≈ ${speedC.toFixed(1)} 倍光速。`,
    '阿库别瑞度规（Alcubierre Metric）曲速泡内飞船处于局域静止惯性系，无相对论时间膨胀（船上时间 = 地球时间）。',
  ];
  if (!hasWarp) {
    notes.unshift(`当前飞船「${ship.zh}」未装配曲速核心，以下为假想加装 Warp ${warp.toFixed(1)} 引擎的仿真推演。`);
  }

  return {
    id: `warp-${origin.id}-${destination.id}`,
    title: `曲速航线 · Warp ${warp.toFixed(1)}`,
    subtitle: `表观速度 ${speedC.toFixed(0)} c · 零时间膨胀`,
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
      ? `曲速核心就绪（冲量离轨 Δv = ${impulseDvKmS.toFixed(0)} km/s）`
      : `当前舰船无曲速引擎（建议切换企业号-D / 企业号）`,
    propellantNeededTons: propNeeded,
    coordTimeSec: tSec,
    properTimeSec: tSec,
    peakVelKmS: speedKmS,
    peakBeta: speedC,
    peakGamma: 1,
    warpFactorUsed: warp,
    pointsLy: sampleLine(origin.posLy, destination.posLy, 48),
    pointTimesSec: sampleLinearTimes(49, tSec),
    steps: [
      {
        label: '脉冲引擎离轨至安全曲速界限',
        detail: `脱离 ${origin.zh} 引力井，冲量消耗 Δv = ${(impulseDvKmS / 2).toFixed(1)} km/s`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: impulseDvKmS / 2,
        coordTimeSec: 600,
        properTimeSec: 600,
        kind: 'burn',
      },
      {
        label: `展开曲速泡 · Warp ${warp.toFixed(1)} 巡航`,
        detail: `时空压缩表观航速 ${speedC.toFixed(1)} c，跨越 ${directDistLy.toFixed(3)} 光年`,
        distanceLy: directDistLy,
        distanceKm: directDistLy * LY_IN_KM,
        deltaVKmS: 0,
        coordTimeSec: tSec,
        properTimeSec: tSec,
        kind: 'warp',
      },
      {
        label: '脱离曲速并切入目标标准轨道',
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
  const speedC = (effectiveLyPerHour * 8766); // ly/year = multiples of c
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
    notes.unshift(`当前飞船「${ship.zh}」未装配超空间引擎，以下为 Class ${hClass.toFixed(1)} 超空间推演。`);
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
  const chain: Array<{ from: CelestialBody; to: CelestialBody; wormhole?: WormholeLink | undefined }> = [];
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
    notes.unshift(`当前舰船「${ship.zh}」未配备潮汐力护盾，无法安全穿越虫洞（建议切换永恒号 / 罗西南特号 / 企业号）。`);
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
    peakVelKmS: directDistLy * LY_IN_KM / Math.max(1, totalTime),
    peakBeta: (directDistLy / Math.max(1e-6, totalTime / SEC_PER_YEAR)),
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
          { id: 'node-1', label: '离轨加速', tDays: 0, progradeKmS: 3.12, normalKmS: 0, radialKmS: 0 },
        ],
        horizonDays: options.nbodyParams?.horizonDays ?? 30,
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

/**
 * Sample exact spacecraft position, timestamp, and physical instantaneous speed along a RoutePlan
 * using elapsed coordinate time `tNow = progress * coordTimeSec` against `pointTimesSec[]` (Kepler's 2nd Law!).
 */
export function sampleRouteAtProgress(
  route: RoutePlan,
  progress: number,
  launchEpochMs: number,
): {
  posLy: Vec3;
  tSec: number;
  epochMs: number;
  segIndex: number;
  segFrac: number;
  p0: Vec3;
  p1: Vec3;
  t0Ms: number;
  t1Ms: number;
  speedKmS: number;
  speedBeta: number;
} {
  const pts = route.pointsLy;
  const nPts = pts.length;
  const pClamped = Math.max(0, Math.min(1, progress));
  const totalSec = Math.max(1e-6, route.coordTimeSec);
  const tNow = pClamped * totalSec;
  const times = route.pointTimesSec;

  if (nPts < 2) {
    const p = pts[0] ?? route.origin.posLy;
    return {
      posLy: p,
      tSec: tNow,
      epochMs: launchEpochMs + tNow * 1000,
      segIndex: 0,
      segFrac: 0,
      p0: p,
      p1: p,
      t0Ms: launchEpochMs,
      t1Ms: launchEpochMs,
      speedKmS: route.peakVelKmS,
      speedBeta: route.peakBeta,
    };
  }

  // Binary search pointTimesSec so motion obeys Kepler's 2nd Law (fast near Pe, slow near Ap!)
  let i0: number;
  let frac: number;
  if (times && times.length === nPts) {
    let lo = 0;
    let hi = nPts - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (times[mid]! <= tNow) lo = mid;
      else hi = mid - 1;
    }
    i0 = lo;
    const tA = times[i0]!;
    const tB = times[i0 + 1]!;
    frac = tB > tA + 1e-9 ? Math.max(0, Math.min(1, (tNow - tA) / (tB - tA))) : 0;
  } else {
    const fIdx = pClamped * (nPts - 1);
    i0 = Math.min(nPts - 2, Math.floor(fIdx));
    frac = fIdx - i0;
  }

  const p0 = pts[i0]!;
  const p1 = pts[i0 + 1]!;
  const posLy: Vec3 = [
    p0[0] + (p1[0] - p0[0]) * frac,
    p0[1] + (p1[1] - p0[1]) * frac,
    p0[2] + (p1[2] - p0[2]) * frac,
  ];
  const t0Sec = times && times.length === nPts ? times[i0]! : (i0 / (nPts - 1)) * totalSec;
  const t1Sec = times && times.length === nPts ? times[i0 + 1]! : ((i0 + 1) / (nPts - 1)) * totalSec;
  const t0Ms = launchEpochMs + t0Sec * 1000;
  const t1Ms = launchEpochMs + t1Sec * 1000;
  const epochMs = launchEpochMs + tNow * 1000;

  // Compute physical instantaneous speed: prefer exact precomputed per-point vis-viva / RK4 speed (strict energy conservation!)
  let speedKmS = route.peakVelKmS;
  let speedBeta = route.peakBeta;
  const dtSeg = Math.abs(t1Sec - t0Sec);

  if (route.pointSpeedsKmS && route.pointSpeedsKmS.length === nPts) {
    const v0 = route.pointSpeedsKmS[i0]!;
    const v1 = route.pointSpeedsKmS[i0 + 1]!;
    speedKmS = v0 + (v1 - v0) * frac;
    speedBeta = speedKmS / C_KM_S;
  } else if (route.mode === 'constant_accel') {
    const tri = 1 - Math.abs(pClamped - 0.5) * 2;
    speedBeta = route.peakBeta * Math.max(0.02, tri);
    speedKmS = speedBeta * C_KM_S;
  } else if (route.mode === 'hohmann' && route.hohmannInfo) {
    const orig = route.origin;
    const dest = route.destination;
    const sharedParentId =
      dest.orbit?.parentId === orig.id
        ? orig.id
        : orig.orbit?.parentId === dest.id
          ? dest.id
          : orig.orbit?.parentId &&
              orig.orbit.parentId !== 'sol' &&
              orig.orbit.parentId === dest.orbit?.parentId
            ? orig.orbit.parentId
            : null;
    const aKm = route.hohmannInfo.semiMajorAxisAU * AU_IN_KM;

    if (sharedParentId && isSolarSystemEphemerisBody(sharedParentId)) {
      const parentOrb = orig.id === sharedParentId ? orig.orbit : dest.id === sharedParentId ? dest.orbit : undefined;
      const muParent = parentOrb?.muKm3S2 ?? (sharedParentId === 'earth' ? 398600.4418 : 0);
      const rMinKm = (parentOrb?.radiusKm ?? 6371) + 100;
      const parentAtT = getSolarBodyPosAtMs(sharedParentId, epochMs);
      const rParentKm = Math.max(
        rMinKm,
        Math.hypot(posLy[0] - parentAtT[0], posLy[1] - parentAtT[1], posLy[2] - parentAtT[2]) * LY_IN_KM,
      );
      const val = muParent > 0 ? muParent * (2 / rParentKm - 1 / Math.max(1, aKm)) : 0;
      if (val > 0) {
        speedKmS = Math.sqrt(val);
        speedBeta = speedKmS / C_KM_S;
      } else if (dtSeg > 1e-3) {
        const p0P = getSolarBodyPosAtMs(sharedParentId, t0Ms);
        const p1P = getSolarBodyPosAtMs(sharedParentId, t1Ms);
        speedKmS =
          (Math.hypot(
            p1[0] - p1P[0] - (p0[0] - p0P[0]),
            p1[1] - p1P[1] - (p0[1] - p0P[1]),
            p1[2] - p1P[2] - (p0[2] - p0P[2]),
          ) *
            LY_IN_KM) /
          dtSeg;
        speedBeta = speedKmS / C_KM_S;
      }
    } else {
      const rSunKm = Math.max(1000, Math.hypot(posLy[0], posLy[1], posLy[2]) * LY_IN_KM);
      const val = MU_SUN_KM3_S2 * (2 / rSunKm - 1 / Math.max(1, aKm));
      if (val > 0 && !route.patchedConics?.arrival?.isFlyby) {
        speedKmS = Math.sqrt(val);
        speedBeta = speedKmS / C_KM_S;
      } else if (dtSeg > 1e-3) {
        speedKmS = (Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) * LY_IN_KM) / dtSeg;
        speedBeta = speedKmS / C_KM_S;
      }
    }
  } else if (route.mode === 'nbody_maneuver' && dtSeg > 1e-3) {
    speedKmS = (Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) * LY_IN_KM) / dtSeg;
    speedBeta = speedKmS / C_KM_S;
  }

  return {
    posLy,
    tSec: tNow,
    epochMs,
    segIndex: i0,
    segFrac: frac,
    p0,
    p1,
    t0Ms,
    t1Ms,
    speedKmS,
    speedBeta,
  };
}
