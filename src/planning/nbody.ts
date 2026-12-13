import type {
  CelestialBody,
  LocalOrbitConic,
  ManeuverMarker3D,
  ManeuverNodeSpec,
  ParkingOrientation,
  RoutePlan,
  RouteSegment,
  ShipSpec,
  Vec3,
} from '@/types/astronomy';
import {
  AU_IN_KM,

  LY_IN_KM,
  createSolarSystemBodies,
} from '@/data/solarSystem';
import {
  computeNBodyAccel,
  estimateGravityStep,
  type GravityField,
} from '@/physics/gravity';
import { C_KM_S, computeShipDeltaVKmS } from '@/data/ships';
import { cross, dot, norm, scale, subtract, type OrbitalState } from '@/physics/orbits';
import { parkingBasis, parkingStateOnBasis } from '@/physics/localEncounter';

import { bodyGravity, gravitySystemBodies, influenceRadiusKm } from './system';
import { createEphemeris, type EphemerisOptions } from '@/physics/ephemeris';

export interface NBodyManeuverParams {
  systemBodies?: CelestialBody[];
  ephemeris?: EphemerisOptions;
  /** Parking orbit altitude above origin body surface (km) */
  parkingAltKm: number;
  /** True anomaly / burn phase angle around origin body (0..360 deg) */
  burnPhaseDeg: number;
  parkingEcc?: number;
  departureOrientation?: ParkingOrientation;
  /** Ordered list of KSP Maneuver Nodes along the flight plan */
  nodes: ManeuverNodeSpec[];
  /** Total N-body propagation horizon (days) */
  horizonDays: number;
  /** Launch epoch timestamp (ms) */
  launchEpochMs: number;
  /** Optional ship available Δv override */
  shipDeltaVOverrideKmS?: number;
  positionToleranceM?: number;
  maxStepSec?: number;
}


/**
 * Apply an instantaneous maneuver node burn in the spacecraft's local RTN orbital basis
 * relative to the current dominant gravity body (`dominantId`).
 */
function applyLocalRTNBurn(
  rx: number,
  ry: number,
  rz: number,
  vx: number,
  vy: number,
  vz: number,
  dominantId: string,
  timeMs: number,
  node: ManeuverNodeSpec,
  stateAt: (id: string, ms: number) => OrbitalState,
): [number, number, number] {
  const { positionKm: bPos, velocityKmS: bVel } = stateAt(dominantId, timeMs);

  const relRx = rx - bPos[0];
  const relRy = ry - bPos[1];
  const relRz = rz - bPos[2];
  const relVx = vx - bVel[0];
  const relVy = vy - bVel[1];
  const relVz = vz - bVel[2];

  // T (Prograde) = unit(relVel)
  const vLen = Math.hypot(relVx, relVy, relVz) || 1;
  const Tx = relVx / vLen;
  const Ty = relVy / vLen;
  const Tz = relVz / vLen;

  // H (Normal) = unit(relR x relV)
  let Hx = relRy * relVz - relRz * relVy;
  let Hy = relRz * relVx - relRx * relVz;
  let Hz = relRx * relVy - relRy * relVx;
  const hLen = Math.hypot(Hx, Hy, Hz);
  if (hLen > 1e-6) {
    Hx /= hLen;
    Hy /= hLen;
    Hz /= hLen;
  } else {
    Hx = 0;
    Hy = 0;
    Hz = 1;
  }

  // R (Radial Out in orbit plane) = T x H
  const Rx = Ty * Hz - Tz * Hy;
  const Ry = Tz * Hx - Tx * Hz;
  const Rz = Tx * Hy - Ty * Hx;

  return [
    vx + Tx * node.progradeKmS + Hx * node.normalKmS + Rx * node.radialKmS,
    vy + Ty * node.progradeKmS + Hy * node.normalKmS + Ry * node.radialKmS,
    vz + Tz * node.progradeKmS + Hz * node.normalKmS + Rz * node.radialKmS,
  ];
}

/**
 * Multi-Node 10-Body RK4 Maneuver Integrator (KSP Principia Flight Plan!).
 */
export function computeNBodyManeuverRoute(
  origin: CelestialBody,
  destination: CelestialBody,
  ship: ShipSpec,
  params: NBodyManeuverParams,
): RoutePlan {
  const shipDv = params.shipDeltaVOverrideKmS ?? computeShipDeltaVKmS(ship);
  const t0Ms = params.launchEpochMs;
  const horizonSec = Math.max(3600, params.horizonDays * 86400);

  // Sort maneuver nodes chronologically
  const sortedNodes = [...params.nodes]
    .map((n) => ({ ...n, tSec: Math.max(0, n.tDays * 86400) }))
    .sort((a, b) => a.tSec - b.tSec);

  // 1. Parked spacecraft initial position & circular velocity around `origin`
  const { root, lookup, members } = gravitySystemBodies(origin, destination,
    params.systemBodies ?? createSolarSystemBodies(new Date(t0Ms)));
  const ephemeris = createEphemeris(lookup, t0Ms, params.ephemeris);
  const stateAt = (id: string, ms: number) => ephemeris.requireState(lookup.get(id)!, ms, root);
  const getBodyPosKm = (id: string, ms: number) => stateAt(id, ms).positionKm;
  const sources = members.filter(body => !body.isBarycenter && bodyGravity(body).muKm3S2 > 0)
    .map(body => ({ id: body.id, ...bodyGravity(body), soiKm: influenceRadiusKm(body, lookup) }));
  const field: GravityField = { bodies: sources, rootId: root.id, position: getBodyPosKm };
  const { positionKm: originPosKm, velocityKmS: originVelKmS } = stateAt(origin.id, t0Ms);
  const { muKm3S2: originMu, radiusKm: originRadiusKm } = bodyGravity(origin);
  if (!(originMu > 0 && originRadiusKm > 0) || origin.isBarycenter ||
      (!root.isBarycenter && !(bodyGravity(root).muKm3S2 > 0))) throw new Error('缺少起点质量、半径或系统中心质量。');
  const worldPoint = (seconds: number): Vec3 => {
    const [x, y, z] = ephemeris.requireState(root, t0Ms + seconds * 1000).positionKm;
    return [(rx + x) / LY_IN_KM, (ry + y) / LY_IN_KM, (rz + z) / LY_IN_KM];
  };
  const orientation = params.departureOrientation ?? [0, 0, 0, params.burnPhaseDeg];
  const departure: LocalOrbitConic = {
    bodyId: origin.id, bodyZh: origin.zh, bodyRadiusKm: originRadiusKm, muKm3S2: originMu,
    periAltKm: Math.max(100, params.parkingAltKm), ecc: params.parkingEcc ?? 0,
    isDeparture: true, isFlyby: false, vInfKmS: 0, burnDvKmS: 0, periAngleRad: 0,
    basis: parkingBasis(orientation), burnAnomalyDeg: orientation[3], osculating: true,
  };
  const { positionKm: relPosEq, velocityKmS: relVelEq } = parkingStateOnBasis(departure);

  let rx = originPosKm[0] + relPosEq[0];
  let ry = originPosKm[1] + relPosEq[1];
  let rz = originPosKm[2] + relPosEq[2];
  let vx = originVelKmS[0] + relVelEq[0];
  let vy = originVelKmS[1] + relVelEq[1];
  let vz = originVelKmS[2] + relVelEq[2];

  const maneuverMarkers: ManeuverMarker3D[] = [];
  const steps: RouteSegment[] = [
    {
      label: `停泊于 ${origin.zh} ${Math.round(params.parkingAltKm).toLocaleString()} km 圆轨`,
      detail: `初始轨道速度 ${norm(relVelEq).toFixed(2)} km/s · 真近点角 ${orientation[3].toFixed(0)}°`,
      distanceLy: 0,
      distanceKm: 0,
      deltaVKmS: 0,
      coordTimeSec: 0,
      properTimeSec: 0,
      kind: 'coast',
    },
  ];

  let totalDv = 0;
  let nextNodePtr = 0;
  const burnSampleIndices = new Set<number>();

  const firePendingNodesAt = (currentTSec: number, dominantId: string) => {
    while (
      nextNodePtr < sortedNodes.length &&
      sortedNodes[nextNodePtr]!.tSec <= currentTSec + 1e-8
    ) {
      const node = sortedNodes[nextNodePtr]!;
      const nodeDv = Math.hypot(node.progradeKmS, node.normalKmS, node.radialKmS);
      [vx, vy, vz] = applyLocalRTNBurn(
        rx,
        ry,
        rz,
        vx,
        vy,
        vz,
        currentTSec === 0 ? origin.id : dominantId,
        t0Ms + currentTSec * 1000,
        node,
        stateAt,
      );
      totalDv += nodeDv;
      maneuverMarkers.push({
        id: node.id,
        index: nextNodePtr + 1,
        label: node.label || `节点 #${nextNodePtr + 1}`,
        deltaVKmS: nodeDv,
        tSec: currentTSec,
        posLy: worldPoint(currentTSec),
      });
      steps.push({
        label: `机动 #${nextNodePtr + 1} (${node.label}) · T+${node.tDays.toFixed(1)} 天`,
        detail: `Δv = ${nodeDv.toFixed(2)} km/s（顺行 ${node.progradeKmS >= 0 ? '+' : ''}${node.progradeKmS.toFixed(2)} · 法向 ${node.normalKmS >= 0 ? '+' : ''}${node.normalKmS.toFixed(2)} · 径向 ${node.radialKmS >= 0 ? '+' : ''}${node.radialKmS.toFixed(2)}）`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: nodeDv,
        coordTimeSec: 0,
        properTimeSec: 0,
        kind: 'burn',
      });
      nextNodePtr++;
    }
  };

  // Fire any t=0 departure node(s) immediately
  firePendingNodesAt(0, origin.id);

  // 2. Adaptive RK4 Integration over horizonSec, snapping exactly to each maneuver node's timestamp!
  const maxSteps = 120_000;
  const maxDt = Math.min(604_800, Math.max(1, params.maxStepSec ?? 3600));
  const toleranceKm = Math.min(1000, Math.max(0.001, params.positionToleranceM ?? 1)) / 1000;
  let nextDt = maxDt;
  let acceptedSteps = 0;
  let precisionLimit = false;

  const ptsLy: Vec3[] = [worldPoint(0)];
  const timesSec: number[] = [0];
  const speedsKmS: number[] = [Math.hypot(vx, vy, vz)];

  let tSec = 0;
  let peakVelKmS = Math.hypot(vx, vy, vz);
  let minDestDistKm = Infinity;
  let bestCaIdx = 0;
  let bestCaTimeSec = 0;
  let collision: string | undefined;
  const visitedSois = new Set<string>([origin.id]);

  const destDef = sources.find((g) => g.id === destination.id);
  const destSoiKm = destDef?.soiKm ?? 0;

  for (let step = 0; step < maxSteps && tSec < horizonSec; step++) {
    const tMs = t0Ms + tSec * 1000;
    const k1a = computeNBodyAccel(rx, ry, rz, tMs, field);
    visitedSois.add(k1a.dominantId);

    let dt = Math.min(maxDt, nextDt, k1a.stepLimitSec, horizonSec - tSec);
    if (tSec + dt > horizonSec) dt = horizonSec - tSec;

    // Snap step size to hit the next maneuver node's exact timestamp!
    if (nextNodePtr < sortedNodes.length) {
      const nextNodeT = sortedNodes[nextNodePtr]!.tSec;
      if (nextNodeT > tSec && tSec + dt > nextNodeT) {
        dt = nextNodeT - tSec;
      }
    }

    const attempt = estimateGravityStep({ rx, ry, rz, vx, vy, vz }, tMs, dt, k1a, toleranceKm, field);
    const error = attempt.errorRatio;
    if (!Number.isFinite(error) || (error > 1 && dt <= 0.01) || tSec + dt === tSec) {
      precisionLimit = true;
      break;
    }
    nextDt = dt * Math.min(4, Math.max(0.2, 0.9 * error ** -0.2));
    if (error > 1) continue;
    ({ rx, ry, rz, vx, vy, vz } = attempt.end);
    tSec += dt;
    acceptedSteps++;
    collision = sources.find((body) => {
      const [x, y, z] = getBodyPosKm(body.id, t0Ms + tSec * 1000);
      return Math.hypot(rx - x, ry - y, rz - z) <= body.radiusKm;
    })?.id;

    // Fire any maneuver node(s) scheduled at tSec
    if (
      !collision &&
      nextNodePtr < sortedNodes.length &&
      sortedNodes[nextNodePtr]!.tSec <= tSec + 1e-8
    ) {
      const dom = computeNBodyAccel(rx, ry, rz, t0Ms + tSec * 1000, field).dominantId;
      firePendingNodesAt(tSec, dom);
      burnSampleIndices.add(ptsLy.length);
    }

    const vNow = Math.hypot(vx, vy, vz);
    if (vNow > peakVelKmS) peakVelKmS = vNow;

    ptsLy.push(worldPoint(tSec));
    timesSec.push(tSec);
    speedsKmS.push(vNow);

    if (destination.orbit) {
      const dPos = getBodyPosKm(destination.id, t0Ms + tSec * 1000);
      const dKm = Math.hypot(rx - dPos[0], ry - dPos[1], rz - dPos[2]);
      if (dKm < minDestDistKm) {
        minDestDistKm = dKm;
        bestCaIdx = ptsLy.length - 1;
        bestCaTimeSec = tSec;
      }
    }
    if (collision) break;
  }

  const enteredSoi = minDestDistKm <= destSoiKm;
  const caStr =
    minDestDistKm >= AU_IN_KM * 0.1
      ? `${(minDestDistKm / AU_IN_KM).toFixed(3)} AU`
      : `${Math.round(minDestDistKm).toLocaleString()} km`;

  const completed = !collision && !precisionLimit && tSec + 1e-6 >= horizonSec;
  let arrival: LocalOrbitConic | undefined;
  const destinationOrbit = destination.orbit;
  if (completed && destinationOrbit && destinationOrbit.muKm3S2 > 0) {
    const endMs = t0Ms + tSec * 1000;
    const r = subtract([rx, ry, rz], getBodyPosKm(destination.id, endMs));
    const v = subtract([vx, vy, vz], stateAt(destination.id, endMs).velocityKmS);
    const distance = norm(r);
    const h = cross(r, v);
    const hNorm = norm(h);
    const mu = destinationOrbit.muKm3S2;
    if (distance > destinationOrbit.radiusKm && distance <= destSoiKm && hNorm > 0 && dot(v, v) < 2 * mu / distance) {
      const eccentricity = subtract(scale(cross(v, h), 1 / mu), scale(r, 1 / distance));
      const ecc = norm(eccentricity);
      const periAltKm = hNorm ** 2 / (mu * (1 + ecc)) - destinationOrbit.radiusKm;
      if (ecc < 1 && periAltKm > 0) {
        const radial = ecc > 1e-8 ? scale(eccentricity, 1 / ecc) : scale(r, 1 / distance);
        arrival = {
          bodyId: destination.id, bodyZh: destination.zh, bodyRadiusKm: destinationOrbit.radiusKm, muKm3S2: mu,
          periAltKm, ecc, vInfKmS: 0, burnDvKmS: 0, isFlyby: false, isDeparture: false, periAngleRad: 0,
          basis: [radial, cross(scale(h, 1 / hNorm), radial)],
          osculating: true,
        };
      }
    }
  }
  const feasible = completed && Boolean(arrival) && shipDv >= totalDv;
  const propNeeded =
    totalDv / Math.max(0.1, ship.exhaustVelKmS) > 50
      ? Infinity
      : ship.dryMassTons * (Math.exp(totalDv / Math.max(0.1, ship.exhaustVelKmS)) - 1);

  const directDistLy = Math.hypot(
    destination.posLy[0] - origin.posLy[0],
    destination.posLy[1] - origin.posLy[1],
    destination.posLy[2] - origin.posLy[2],
  );

  steps.push({
    label: `${sources.length} 体引力自由滑行推演 (${params.horizonDays} 天)`,
    detail: `途经主导引力场：${Array.from(visitedSois).join(' → ')}；与 ${destination.zh} 最近交会 ${caStr}`,
    distanceLy: directDistLy,
    distanceKm: directDistLy * LY_IN_KM,
    deltaVKmS: 0,
    coordTimeSec: tSec,
    properTimeSec: tSec,
    kind: 'coast',
  });

  const notes: string[] = [
    `多节点 ${sources.length} 体引力 RK4 飞行计划（共 ${maneuverMarkers.length} 个机动节点，总需 Δv = ${totalDv.toFixed(2)} km/s）。在 3D 轨道曲线上直接左键单击即可在该时刻插入新机动节点！`,
    destination.orbit
      ? enteredSoi
        ? `命中目标！飞船于 T+${(bestCaTimeSec / 86400).toFixed(1)} 天进入 ${destination.zh} 引力影响球 (SOI)，最近交会距离 ${caStr}！`
        : `推演 ${params.horizonDays} 天内与 ${destination.zh} 最近距离为 ${caStr}（SOI 半径 ${Math.round(destSoiKm).toLocaleString()} km）。`
      : '多体引力积分适用于同一轨道系统内的引力场推演。',
  ];

  notes.push(`步长上限 ${maxDt.toLocaleString()} 秒，位置局部误差容差 ${(toleranceKm * 1000).toLocaleString()} 米，接受 ${acceptedSteps.toLocaleString()} 步。`);
  if (precisionLimit) notes.push('已达到积分器可分辨的最小步长，航迹在此停止。');
  else if (!collision && tSec + 1e-6 < horizonSec) notes.push('已达到积分步数预算，航迹仅覆盖已推演的时间。');
  const unreached = sortedNodes.filter((node) => !maneuverMarkers.some((marker) => marker.id === node.id));
  if (unreached.length) notes.push(`${unreached.length} 个节点超出有效推演范围，尚未点火。`);
  const displayStride = Math.max(1, Math.ceil(ptsLy.length / 4096));
  const displayIndices = timesSec.flatMap((_, index) =>
    index % displayStride === 0 || index === timesSec.length - 1 || index === bestCaIdx ||
    burnSampleIndices.has(index) || burnSampleIndices.has(index + 1) ? [index] : [],
  );
  const highlightIdx = destination.orbit && bestCaIdx > 0 ? displayIndices.indexOf(bestCaIdx) : undefined;
  const highlightLbl =
    highlightIdx !== undefined
      ? enteredSoi
        ? `${destination.zh} 进入 SOI (${caStr})`
        : `最近交会 ${destination.zh} (${caStr})`
      : undefined;

  return {
    id: `nbody-${origin.id}-${destination.id}`,
    title: enteredSoi
      ? `多体飞行计划 · 命中 ${destination.zh} SOI`
      : `多体飞行计划 · ${maneuverMarkers.length} 个机动节点`,
    subtitle: `最近交会 ${caStr} · 推演 ${params.horizonDays} 天`,
    mode: 'nbody_maneuver',
    origin,
    destination,
    ship,
    directDistanceLy: directDistLy,
    pathDistanceLy: ptsLy.slice(1).reduce((length, point, index) => {
      const previous = ptsLy[index]!;
      return (
        length + Math.hypot(point[0] - previous[0], point[1] - previous[1], point[2] - previous[2])
      );
    }, 0),
    requiredDeltaVKmS: totalDv,
    shipDeltaVKmS: shipDv,
    deltaVUtilization: totalDv / Math.max(0.01, shipDv),
    feasible,
    feasibilityNote: collision
      ? `轨迹撞击 ${collision}，推演在撞击处终止`
      : !completed
        ? '推演只完成了部分时间范围，剩余节点的燃料需求尚未计入'
        : !arrival
          ? `${destination.zh}尚未捕获，请检查终态或增加捕获机动节点`
      : feasible
        ? `总变轨燃料充裕（余量 ${(shipDv - totalDv).toFixed(2)} km/s）`
        : `总变轨 Δv 超出飞船燃料上限（缺 ${(totalDv - shipDv).toFixed(2)} km/s）`,
    propellantNeededTons: propNeeded,
    coordTimeSec: tSec,
    properTimeSec: tSec,
    peakVelKmS,
    peakBeta: peakVelKmS / C_KM_S,
    peakGamma: 1,
    pointsLy: displayIndices.map((index) => ptsLy[index]!),
    pointTimesSec: displayIndices.map((index) => timesSec[index]!),
    pointSpeedsKmS: displayIndices.map((index) => speedsKmS[index]!),
    maneuverMarkers,
    patchedConics: { departure, ...(arrival && { arrival }) },
    ...(highlightIdx !== undefined ? { highlightIndex: highlightIdx } : {}),
    ...(highlightLbl !== undefined ? { highlightLabel: highlightLbl } : {}),
    steps,
    color: enteredSoi ? '#10b981' : '#f59e0b',
    notes,
  };
}
