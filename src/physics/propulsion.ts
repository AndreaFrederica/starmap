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

export interface PlanOptions {
  /** Override acceleration in g for constant_accel mode */
  accelG?: number;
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
): { pts: Vec3[]; times: number[] } {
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

  const pts: Vec3[] = [];
  const times: number[] = [];
  for (let i = 0; i <= stepsN; i++) {
    const f = i / stepsN;
    const nu = outward ? f * Math.PI : Math.PI + f * Math.PI;
    const r = pTrans / (1 + eTrans * Math.cos(nu));
    const theta = startAngle + f * dTheta;
    const zEcl = ozEcl * (1 - f) + dzEcl * f;
    const eqAU = eclipticToEquatorial([r * Math.cos(theta), r * Math.sin(theta), zEcl]);
    pts.push([eqAU[0] * AU_IN_LY, eqAU[1] * AU_IN_LY, eqAU[2] * AU_IN_LY]);
    times.push(f * durationSec);
  }
  return { pts, times };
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

    // Departure burn from origin parking orbit (Oberth effect)
    const vInfDep = legVinfOut[0]!;
    let dvDep = vInfDep;
    if (includeWells && origin.orbit.muKm3S2 > 0) {
      const rPark = origin.orbit.radiusKm + origin.orbit.parkingAltKm;
      const vPark = Math.sqrt(origin.orbit.muKm3S2 / rPark);
      dvDep = Math.abs(Math.sqrt(vInfDep * vInfDep + (2 * origin.orbit.muKm3S2) / rPark) - vPark);
    }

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

    // Arrival capture burn at destination
    const vInfArr = legVinfIn[legVinfIn.length - 1]!;
    let dvArr = vInfArr;
    if (includeWells && destination.orbit.muKm3S2 > 0) {
      const rPark = destination.orbit.radiusKm + destination.orbit.parkingAltKm;
      const vPark = Math.sqrt(destination.orbit.muKm3S2 / rPark);
      dvArr = Math.abs(Math.sqrt(vInfArr * vInfArr + (2 * destination.orbit.muKm3S2) / rPark) - vPark);
    }

    const totalDv = dvDep + dvFlybyTotal + dvArr;
    if (totalDv >= bestTotalDv) continue;
    bestTotalDv = totalDv;

    // Build stitched multi-leg 3D trajectory with exact timestamps
    const allPts: Vec3[] = [];
    const allTimes: number[] = [];
    let cumTimeSec = 0;
    let firstFlybyPtIdx = 0;

    for (let i = 0; i < seq.length - 1; i++) {
      const { pts, times } = buildHeliocentricArc(
        seq[i]!.id,
        seq[i + 1]!.id,
        launchMs + cumTimeSec * 1000,
        legT[i]!,
        44,
      );
      if (i > 0) {
        pts.shift();
        times.shift();
      }
      if (i === 0) firstFlybyPtIdx = pts.length - 1;
      for (let k = 0; k < pts.length; k++) {
        allPts.push(pts[k]!);
        allTimes.push(cumTimeSec + times[k]!);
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
      highlightIndex: firstFlybyPtIdx,
      highlightLabel: `${flybyBodies[0]!.zh}引力弹弓 (+${flybyDetails[0]!.freeDvKmS.toFixed(1)} km/s)`,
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
  const notes: string[] = [];

  // Special case: Earth <-> Moon transfer (geocentric Hohmann)
  const isEarthMoon =
    (origin.id === 'earth' && destination.id === 'moon') ||
    (origin.id === 'moon' && destination.id === 'earth');

  if (isEarthMoon) {
    const muEarth = 398600.4418;
    const r1 = 6371 + 200; // LEO 200 km
    const r2 = 384400; // Lunar orbit
    const aT = (r1 + r2) / 2;
    const v1Circ = Math.sqrt(muEarth / r1);
    const vTransPeri = Math.sqrt(muEarth * (2 / r1 - 1 / aT));
    const dvTLI = Math.abs(vTransPeri - v1Circ); // ~3.13 km/s

    const vTransApo = Math.sqrt(muEarth * (2 / r2 - 1 / aT));
    const vMoonOrb = Math.sqrt(muEarth / r2);
    const vInfMoon = Math.abs(vMoonOrb - vTransApo);
    const rLlo = 1737.4 + 100;
    const muMoon = 4902.8;
    const vHypPeri = Math.sqrt(vInfMoon * vInfMoon + (2 * muMoon) / rLlo);
    const vLloCirc = Math.sqrt(muMoon / rLlo);
    const dvLOI = Math.abs(vHypPeri - vLloCirc); // ~0.82 km/s

    const totalDv = dvTLI + dvLOI;
    const tTransfer = Math.PI * Math.sqrt(Math.pow(aT, 3) / muEarth); // ~4.98 days
    const propNeeded = computePropellantNeededTons(ship, totalDv);
    const feasible = shipDv >= totalDv;

    // Sample curved transfer arc between Earth and Moon
    const pts: Vec3[] = [];
    const mid = lerpVec3(origin.posLy, destination.posLy, 0.5);
    const dir: Vec3 = [
      destination.posLy[0] - origin.posLy[0],
      destination.posLy[1] - origin.posLy[1],
      destination.posLy[2] - origin.posLy[2],
    ];
    const perp: Vec3 = [-dir[1] * 0.35, dir[0] * 0.35, dir[2] * 0.1];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      const arc = Math.sin(Math.PI * t);
      pts.push([
        origin.posLy[0] + dir[0] * t + perp[0] * arc,
        origin.posLy[1] + dir[1] * t + perp[1] * arc,
        origin.posLy[2] + dir[2] * t + perp[2] * arc,
      ]);
    }
    void mid;

    const pathDistLy = directDistLy * 1.18;
    notes.push('地月霍曼转移（含近地轨道 TLI 注入与近月轨道 LOI 捕获），与阿波罗计划地月转移轨道一致。');

    return {
      id: `hohmann-${origin.id}-${destination.id}`,
      title: '霍曼转移轨道 · 地月经典',
      subtitle: '最小能量椭圆转移 (TLI + LOI)',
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
      coordTimeSec: tTransfer,
      properTimeSec: tTransfer,
      peakVelKmS: vTransPeri,
      peakBeta: vTransPeri / C_KM_S,
      peakGamma: 1,
      hohmannInfo: {
        departureBurnKmS: dvTLI,
        arrivalBurnKmS: dvLOI,
        planeChangeKmS: 0.05,
        semiMajorAxisAU: aT / AU_IN_KM,
        phaseAngleDeg: 115,
        synodicPeriodDays: 29.53,
      },
      pointsLy: pts,
      pointTimesSec: sampleLinearTimes(pts.length, tTransfer),
      steps: [
        {
          label: `${origin.zh} 近地停泊轨道 TLI 点火`,
          detail: `切向加速 Δv = ${dvTLI.toFixed(2)} km/s 进入地月转移椭圆`,
          distanceLy: 0,
          distanceKm: 0,
          deltaVKmS: dvTLI,
          coordTimeSec: 360,
          properTimeSec: 360,
          kind: 'burn',
        },
        {
          label: '地月无动力椭圆滑行',
          detail: '沿近地点 200km → 远地点 384,400km 椭圆轨道滑行',
          distanceLy: pathDistLy,
          distanceKm: pathDistLy * LY_IN_KM,
          deltaVKmS: 0,
          coordTimeSec: tTransfer - 660,
          properTimeSec: tTransfer - 660,
          kind: 'coast',
        },
        {
          label: `${destination.zh} 近轨捕获制动 (LOI)`,
          detail: `逆向制动 Δv = ${dvLOI.toFixed(2)} km/s 切入 100km 环月圆轨`,
          distanceLy: 0,
          distanceKm: 0,
          deltaVKmS: dvLOI,
          coordTimeSec: 300,
          properTimeSec: 300,
          kind: 'burn',
        },
      ],
      color: '#38bdf8',
      notes,
    };
  }

  // Interplanetary Heliocentric Hohmann Transfer
  if (isSolarBody(origin) && isSolarBody(destination) && origin.id !== 'sol' && destination.id !== 'sol') {
    const r1AU = origin.orbit?.parentId === 'sol' ? origin.orbit.aAU : 1.0;
    const r2AU = destination.orbit?.parentId === 'sol' ? destination.orbit.aAU : 1.0;
    const r1Km = r1AU * AU_IN_KM;
    const r2Km = r2AU * AU_IN_KM;
    const aTransferKm = (r1Km + r2Km) / 2;
    const aTransferAU = aTransferKm / AU_IN_KM;

    const v1Circ = Math.sqrt(MU_SUN_KM3_S2 / r1Km);
    const v2Circ = Math.sqrt(MU_SUN_KM3_S2 / r2Km);
    const vTrans1 = Math.sqrt(MU_SUN_KM3_S2 * (2 / r1Km - 1 / aTransferKm));
    const vTrans2 = Math.sqrt(MU_SUN_KM3_S2 * (2 / r2Km - 1 / aTransferKm));

    const vInf1 = Math.abs(vTrans1 - v1Circ);
    const vInf2 = Math.abs(v2Circ - vTrans2);

    // Include Oberth effect departure from parking orbit & capture into destination parking orbit
    let dv1 = vInf1;
    let dv2 = vInf2;
    if (includeWells && origin.orbit && origin.orbit.muKm3S2 > 0) {
      const rPark = origin.orbit.radiusKm + origin.orbit.parkingAltKm;
      const vPark = Math.sqrt(origin.orbit.muKm3S2 / rPark);
      const vHyp = Math.sqrt(vInf1 * vInf1 + (2 * origin.orbit.muKm3S2) / rPark);
      dv1 = Math.abs(vHyp - vPark);
    }
    if (includeWells && destination.orbit && destination.orbit.muKm3S2 > 0) {
      const rPark = destination.orbit.radiusKm + destination.orbit.parkingAltKm;
      const vPark = Math.sqrt(destination.orbit.muKm3S2 / rPark);
      const vHyp = Math.sqrt(vInf2 * vInf2 + (2 * destination.orbit.muKm3S2) / rPark);
      dv2 = Math.abs(vHyp - vPark);
    }

    // Inclination change estimate
    const deltaIncRad =
      (Math.abs((origin.orbit?.iDeg ?? 0) - (destination.orbit?.iDeg ?? 0)) * Math.PI) / 180;
    const dvPlane = 2 * Math.min(vTrans1, vTrans2) * Math.sin(deltaIncRad / 2);

    const totalDv = dv1 + dv2 + dvPlane;
    const tTransferSec = Math.PI * Math.sqrt(Math.pow(aTransferKm, 3) / MU_SUN_KM3_S2);

    // If Automatic Gravity Assist is enabled, check if a planetary slingshot chain saves significant Δv!
    if (options.enableGravityAssist && allBodies.length > 0) {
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

    // Build 3D Heliocentric transfer ellipse from origin(t0) -> destination(t0 + tTransferSec)
    // so the spacecraft leaves Earth at t=0 and intercepts Mars at its exact arrival position!
    const cosE = Math.cos(OBLIQUITY_J2000_RAD);
    const sinE = Math.sin(OBLIQUITY_J2000_RAD);
    const launchMs = options.launchEpochMs ?? Date.now();
    const startIcrs = getSolarBodyPosAtMs(origin.id, launchMs);
    const arriveIcrs = getSolarBodyPosAtMs(destination.id, launchMs + tTransferSec * 1000);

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
    // Prograde (counter-clockwise) angular sweep in [0.45*pi, 1.85*pi]
    let dTheta = ((endAngle - startAngle) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    if (dTheta < 0.45 * Math.PI) dTheta += 2 * Math.PI;

    const eTrans = Math.abs(rEnd - rStart) / (rStart + rEnd);
    const aPlot = (rStart + rEnd) / 2;
    const pTrans = aPlot * (1 - eTrans * eTrans);
    const outward = rEnd >= rStart;

    const pts: Vec3[] = [];
    const stepsN = 80;
    for (let i = 0; i <= stepsN; i++) {
      const f = i / stepsN;
      const nu = outward ? f * Math.PI : Math.PI + f * Math.PI;
      const r = pTrans / (1 + eTrans * Math.cos(nu));
      const theta = startAngle + f * dTheta;
      const zEcl = ozEcl * (1 - f) + dzEcl * f;
      const eqAU = eclipticToEquatorial([r * Math.cos(theta), r * Math.sin(theta), zEcl]);
      pts.push([eqAU[0] * AU_IN_LY, eqAU[1] * AU_IN_LY, eqAU[2] * AU_IN_LY]);
    }

    // Approximate semi-ellipse arc length (Ramanujan)
    const bAU = aTransferAU * Math.sqrt(1 - eTrans * eTrans);
    const h = Math.pow(aTransferAU - bAU, 2) / Math.pow(aTransferAU + bAU, 2);
    const semiPerimeterAU =
      0.5 * Math.PI * (aTransferAU + bAU) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
    const pathDistLy = semiPerimeterAU * AU_IN_LY;

    const propNeeded = computePropellantNeededTons(ship, totalDv);
    const feasible = shipDv >= totalDv;

    notes.push(
      `日心霍曼转移半长轴 a = ${aTransferAU.toFixed(3)} AU，发射窗口会合周期约 ${synodicDays.toFixed(0)} 天，目标相位角 ${phaseAngleDeg.toFixed(1)}°。`,
    );
    if (includeWells) {
      notes.push('已计入奥伯特效应（Oberth Effect）从停泊轨道出发及目标轨道捕获制动 Δv。');
    }

    return {
      id: `hohmann-${origin.id}-${destination.id}`,
      title: '霍曼转移轨道 · 最小能量',
      subtitle: `半长轴 ${aTransferAU.toFixed(2)} AU · 会合周期 ${synodicDays.toFixed(0)} 天`,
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
        : `Δv 不足，尚缺 ${(totalDv - shipDv).toFixed(2)} km/s（需多级或引力弹弓）`,
      propellantNeededTons: propNeeded,
      coordTimeSec: tTransferSec,
      properTimeSec: tTransferSec,
      peakVelKmS: Math.max(vTrans1, vTrans2),
      peakBeta: Math.max(vTrans1, vTrans2) / C_KM_S,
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
      pointTimesSec: sampleLinearTimes(pts.length, tTransferSec),
      steps: [
        {
          label: `${origin.zh} 停泊轨道切入点火`,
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
          label: '日心霍曼椭圆无动力滑行',
          detail: `沿半长轴 ${aTransferAU.toFixed(3)} AU 椭圆轨道巡航至 180° 对侧交会点`,
          distanceLy: pathDistLy,
          distanceKm: pathDistLy * LY_IN_KM,
          deltaVKmS: 0,
          coordTimeSec: dvPlane > 0.05 ? tTransferSec * 0.5 - 1800 : tTransferSec - 1800,
          properTimeSec: dvPlane > 0.05 ? tTransferSec * 0.5 - 1800 : tTransferSec - 1800,
          kind: 'coast',
        },
        {
          label: `${destination.zh} 捕获制动入轨`,
          detail: `交会超额速度 v∞ = ${vInf2.toFixed(2)} km/s，轨道捕获制动 Δv = ${dv2.toFixed(2)} km/s`,
          distanceLy: 0,
          distanceKm: 0,
          deltaVKmS: dv2,
          coordTimeSec: 900,
          properTimeSec: 900,
          kind: 'burn',
        },
      ],
      color: '#38bdf8',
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
  const betaCap = Math.max(1e-5, Math.min(0.999, ship.maxSublightBeta || 0.995));
  const etaCap = 0.5 * Math.log((1 + betaCap) / (1 - betaCap)); // atanh(betaCap)
  const gammaCap = 1 / Math.sqrt(1 - betaCap * betaCap);
  const tAccCapSec = (C_KM_S / aKmS2) * Math.sinh(etaCap);
  const tauAccCapSec = (C_KM_S / aKmS2) * etaCap;
  const dAccCapKm = ((C_KM_S * C_KM_S) / aKmS2) * (gammaCap - 1);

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

  for (let iter = 0; iter < 8; iter++) {
    const distKmIter = Math.max(1, interceptDistLy * LY_IN_KM);
    if (distKmIter > 2 * dAccCapKm) {
      // 3-phase: Accelerate to maxSublightBeta -> Coast at maxSublightBeta -> Decelerate
      hitSpeedCap = true;
      dCoastKm = distKmIter - 2 * dAccCapKm;
      tCoastSec = dCoastKm / (betaCap * C_KM_S);
      tauCoastSec = tCoastSec / gammaCap;
      coordTimeSec = 2 * tAccCapSec + tCoastSec;
      properTimeSec = 2 * tauAccCapSec + tauCoastSec;
      gammaMax = gammaCap;
      etaMax = etaCap;
    } else {
      // 2-phase: Continuous flip-and-burn (never reaches speed cap)
      hitSpeedCap = false;
      dCoastKm = 0;
      tCoastSec = 0;
      tauCoastSec = 0;
      const xHalf = (aKmS2 * (distKmIter / 2)) / (C_KM_S * C_KM_S);
      gammaMax = 1 + xHalf;
      etaMax = Math.log(1 + xHalf + Math.sqrt(xHalf * (xHalf + 2)));
      properTimeSec = ((2 * C_KM_S) / aKmS2) * etaMax;
      coordTimeSec = ((2 * C_KM_S) / aKmS2) * Math.sqrt(xHalf * (xHalf + 2));
    }

    const nextArrival = getTargetPosAtOffsetSec(coordTimeSec);
    const nextDistLy = Math.max(1e-12, distanceLy(startPosLy, nextArrival));
    destArrivalPosLy = nextArrival;
    if (Math.abs(nextDistLy - interceptDistLy) / interceptDistLy < 1e-6) {
      interceptDistLy = nextDistLy;
      break;
    }
    interceptDistLy = nextDistLy;
  }

  const distKm = Math.max(1, interceptDistLy * LY_IN_KM);
  const peakBeta = Math.tanh(etaMax);
  const peakVelKmS = peakBeta * C_KM_S;
  // Relativistic Δv is ONLY spent during acceleration + deceleration (zero propellant spent during coast!)
  const requiredDeltaVKmS = 2 * C_KM_S * etaMax;

  // Compute how far the moving target traveled during the flight (lead distance!)
  const targetLeadDistLy = distanceLy(destStartPosLy, destArrivalPosLy);

  const propNeeded = computePropellantNeededTons(ship, requiredDeltaVKmS);
  const feasible = shipDv >= requiredDeltaVKmS;

  const notes: string[] = [];
  if (targetLeadDistLy * LY_IN_KM > 1000) {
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
    const capStr = betaCap >= 0.01 ? `${(betaCap * 100).toFixed(2)}% c` : `${(betaCap * C_KM_S).toFixed(1)} km/s`;
    notes.push(
      `已触及「${ship.zh}」亚光速上限 ${capStr}：自动切换为三段式弹道（加速至上限 → 恒速巡航滑行 → 翻转减速），巡航段零燃料消耗。`,
    );
  }
  if (peakBeta > 0.05) {
    const ratio = coordTimeSec / Math.max(1, properTimeSec);
    notes.push(
      `显著相对论时间膨胀效应：峰值速度 ${(peakBeta * 100).toFixed(2)}% c（洛伦兹因子 γ = ${gammaMax.toFixed(2)}），地球时间流逝为船上时间的 ${ratio.toFixed(2)} 倍！`,
    );
  } else {
    notes.push(
      `采用恒定 ${accelG.toFixed(2)}g 加速度半程翻转制动（Brachistochrone 捷径弹道），船舱内全程获得 ${accelG.toFixed(2)}g 人工重力。`,
    );
  }

  if (ship.id === 'hail-mary' && destination.name.toLowerCase().includes('tau ceti')) {
    notes.push(
      '《挽救计划》经典航线验证：圣母玛利亚号以 1.5g 噬星体光子自旋推进前往 11.9 光年外的天仓五，船上耗时 ~4.0 年，地球已过去 ~13.0 年！',
    );
  }

  // Sample trajectory uniformly in coordinate time using exact 2-phase or 3-phase relativistic displacement s(t)!
  const stepsN = 64;
  const pts: Vec3[] = [];
  const times: number[] = [];
  const halfT = coordTimeSec * 0.5;

  for (let i = 0; i <= stepsN; i++) {
    const t = (i / stepsN) * coordTimeSec;
    times.push(t);
    let sFrac: number;
    if (hitSpeedCap) {
      if (t <= tAccCapSec) {
        const atOverC = (aKmS2 * t) / C_KM_S;
        const xKm = ((C_KM_S * C_KM_S) / aKmS2) * (Math.sqrt(1 + atOverC * atOverC) - 1);
        sFrac = xKm / Math.max(1, distKm);
      } else if (t <= tAccCapSec + tCoastSec) {
        const xKm = dAccCapKm + (t - tAccCapSec) * betaCap * C_KM_S;
        sFrac = xKm / Math.max(1, distKm);
      } else {
        const dtRem = Math.max(0, coordTimeSec - t);
        const atOverC = (aKmS2 * dtRem) / C_KM_S;
        const xRemKm = ((C_KM_S * C_KM_S) / aKmS2) * (Math.sqrt(1 + atOverC * atOverC) - 1);
        sFrac = 1 - xRemKm / Math.max(1, distKm);
      }
    } else if (t <= halfT) {
      const atOverC = (aKmS2 * t) / C_KM_S;
      const xKm = ((C_KM_S * C_KM_S) / aKmS2) * (Math.sqrt(1 + atOverC * atOverC) - 1);
      sFrac = Math.min(0.5, xKm / Math.max(1, distKm));
    } else {
      const dtRem = Math.max(0, coordTimeSec - t);
      const atOverC = (aKmS2 * dtRem) / C_KM_S;
      const xRemKm = ((C_KM_S * C_KM_S) / aKmS2) * (Math.sqrt(1 + atOverC * atOverC) - 1);
      sFrac = Math.max(0.5, 1 - xRemKm / Math.max(1, distKm));
    }
    if (i === stepsN) sFrac = 1;
    pts.push(lerpVec3(startPosLy, destArrivalPosLy, Math.max(0, Math.min(1, sFrac))));
  }

  return {
    id: `brach-${origin.id}-${destination.id}`,
    title: `恒加速度航线 · ${accelG.toFixed(2)}g 半程翻转`,
    subtitle:
      peakBeta > 0.05
        ? `相对论推进 · 峰值 ${(peakBeta * 100).toFixed(1)}% c (γ=${gammaMax.toFixed(2)})`
        : `Brachistochrone 连续推力 · 峰值 ${peakVelKmS.toFixed(0)} km/s`,
    mode: 'constant_accel',
    origin,
    destination,
    ship,
    directDistanceLy: interceptDistLy,
    pathDistanceLy: interceptDistLy,
    requiredDeltaVKmS,
    shipDeltaVKmS: shipDv,
    deltaVUtilization: requiredDeltaVKmS / Math.max(0.01, shipDv),
    feasible,
    feasibilityNote: feasible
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
    highlightIndex: 32,
    highlightLabel: '半程翻转减速点 (Flip & Burn)',
    steps: hitSpeedCap
      ? [
          {
            label: `加速段：${accelG.toFixed(2)}g 加速至上限速度`,
            detail: `加速至载具上限 ${peakBeta >= 0.01 ? `${(peakBeta * 100).toFixed(2)}% c` : `${peakVelKmS.toFixed(1)} km/s`}，消耗 Δv = ${(requiredDeltaVKmS * 0.5).toFixed(1)} km/s`,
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
            detail: `逆向制动至与 ${destination.zh} 相对速度归零并交会捕获`,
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
            coordTimeSec: 120,
            properTimeSec: 120,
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
      return computeConstantAccelRoute(origin, destination, ship, options);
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
