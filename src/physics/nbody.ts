import type {
  CelestialBody,
  ManeuverMarker3D,
  ManeuverNodeSpec,
  RoutePlan,
  RouteSegment,
  ShipSpec,
  Vec3,
} from '@/types/astronomy';
import {
  AU_IN_KM,
  computeOrbitPositionLy,
  eclipticToEquatorial,
  getSolarBodyPosAtMs,
  LY_IN_KM,
  MU_SUN_KM3_S2,
} from '@/data/solarSystem';
import { C_KM_S, computeShipDeltaVKmS } from '@/data/ships';

export interface NBodyManeuverParams {
  /** Parking orbit altitude above origin body surface (km) */
  parkingAltKm: number;
  /** True anomaly / burn phase angle around origin body (0..360 deg) */
  burnPhaseDeg: number;
  /** Ordered list of KSP Maneuver Nodes along the flight plan */
  nodes: ManeuverNodeSpec[];
  /** Total N-body propagation horizon (days) */
  horizonDays: number;
  /** Launch epoch timestamp (ms) */
  launchEpochMs: number;
  /** Optional ship available Δv override */
  shipDeltaVOverrideKmS?: number;
}

interface GravityBodyDef {
  id: string;
  muKm3S2: number;
  radiusKm: number;
  soiKm: number;
}

const GRAVITY_BODIES: GravityBodyDef[] = [
  { id: 'sol', muKm3S2: MU_SUN_KM3_S2, radiusKm: 696_340, soiKm: Infinity },
  { id: 'mercury', muKm3S2: 22032, radiusKm: 2439.7, soiKm: 112_000 },
  { id: 'venus', muKm3S2: 324859, radiusKm: 6051.8, soiKm: 616_000 },
  { id: 'earth', muKm3S2: 398600.4418, radiusKm: 6371.0, soiKm: 925_000 },
  { id: 'moon', muKm3S2: 4902.8, radiusKm: 1737.4, soiKm: 66_100 },
  { id: 'mars', muKm3S2: 42828.37, radiusKm: 3389.5, soiKm: 577_000 },
  { id: 'jupiter', muKm3S2: 126686534, radiusKm: 69911, soiKm: 48_200_000 },
  { id: 'saturn', muKm3S2: 37931187, radiusKm: 58232, soiKm: 54_800_000 },
  { id: 'uranus', muKm3S2: 5793939, radiusKm: 25362, soiKm: 51_800_000 },
  { id: 'neptune', muKm3S2: 6836529, radiusKm: 24622, soiKm: 86_600_000 },
];

function getBodyPosKm(id: string, timeMs: number): Vec3 {
  const ly = getSolarBodyPosAtMs(id, timeMs);
  return [ly[0] * LY_IN_KM, ly[1] * LY_IN_KM, ly[2] * LY_IN_KM];
}

function getBodyVelKmSById(id: string, timeMs: number): Vec3 {
  if (id === 'sol') return [0, 0, 0];
  const dt = 60;
  const p1 = getBodyPosKm(id, timeMs - dt * 1000);
  const p2 = getBodyPosKm(id, timeMs + dt * 1000);
  return [(p2[0] - p1[0]) / (2 * dt), (p2[1] - p1[1]) / (2 * dt), (p2[2] - p1[2]) / (2 * dt)];
}

/**
 * Compute simultaneous 10-body gravitational acceleration (km/s^2) at heliocentric ICRS position rKm & timeMs.
 */
function computeNBodyAccel(
  rx: number,
  ry: number,
  rz: number,
  timeMs: number,
): { ax: number; ay: number; az: number; minLocalDistKm: number; dominantId: string } {
  let ax = 0;
  let ay = 0;
  let az = 0;
  let minLocalDistKm = Infinity;
  let dominantId = 'sol';
  let maxAccelMag = 0;

  for (let i = 0; i < GRAVITY_BODIES.length; i++) {
    const gb = GRAVITY_BODIES[i]!;
    const bPos = getBodyPosKm(gb.id, timeMs);
    const dx = bPos[0] - rx;
    const dy = bPos[1] - ry;
    const dz = bPos[2] - rz;
    const r2 = dx * dx + dy * dy + dz * dz;
    const soft2 = gb.radiusKm * gb.radiusKm * 0.65;
    const dist = Math.sqrt(r2 + soft2);
    const invR3 = gb.muKm3S2 / (dist * dist * dist);

    ax += dx * invR3;
    ay += dy * invR3;
    az += dz * invR3;

    const aMag = gb.muKm3S2 / (dist * dist);
    if (aMag > maxAccelMag) {
      maxAccelMag = aMag;
      dominantId = gb.id;
    }

    if (gb.id !== 'sol') {
      const trueDist = Math.sqrt(r2);
      if (trueDist < minLocalDistKm) {
        minLocalDistKm = trueDist;
      }
    }
  }

  return { ax, ay, az, minLocalDistKm, dominantId };
}

function getBodyVelKmS(body: CelestialBody, timeMs: number): Vec3 {
  if (body.id === 'sol') return [0, 0, 0];
  if (body.orbit && body.orbit.parentId === 'sol') {
    return computeOrbitPositionLy(body.orbit, new Date(timeMs)).velKmS;
  }
  return getBodyVelKmSById(body.id, timeMs);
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
): [number, number, number] {
  const bPos = getBodyPosKm(dominantId, timeMs);
  const bVel = getBodyVelKmSById(dominantId, timeMs);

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
    .map((n, idx) => ({ ...n, origIdx: idx, tSec: Math.max(0, n.tDays * 86400) }))
    .sort((a, b) => a.tSec - b.tSec);

  // 1. Parked spacecraft initial position & circular velocity around `origin`
  const originPosKm = getBodyPosKm(origin.id, t0Ms);
  const originVelKmS = getBodyVelKmS(origin, t0Ms);

  const originMu = origin.orbit?.muKm3S2 ?? (origin.id === 'sol' ? MU_SUN_KM3_S2 : 398600.4418);
  const originRadiusKm = origin.orbit?.radiusKm ?? (origin.id === 'sol' ? 696_340 : 6371);
  const rParkKm = originRadiusKm + Math.max(100, params.parkingAltKm);
  const vParkCircKmS = Math.sqrt(originMu / rParkKm);

  const phi = (params.burnPhaseDeg * Math.PI) / 180;
  const relPosEq = eclipticToEquatorial([rParkKm * Math.cos(phi), rParkKm * Math.sin(phi), 0]);
  const relVelEq = eclipticToEquatorial([
    -vParkCircKmS * Math.sin(phi),
    vParkCircKmS * Math.cos(phi),
    0,
  ]);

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
      detail: `初始圆轨速度 ${vParkCircKmS.toFixed(2)} km/s · 相位角 ${params.burnPhaseDeg.toFixed(0)}°`,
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

  const firePendingNodesAt = (currentTSec: number, dominantId: string) => {
    while (nextNodePtr < sortedNodes.length && sortedNodes[nextNodePtr]!.tSec <= currentTSec + 1e-3) {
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
      );
      totalDv += nodeDv;
      maneuverMarkers.push({
        id: node.id,
        index: nextNodePtr + 1,
        label: node.label || `节点 #${nextNodePtr + 1}`,
        deltaVKmS: nodeDv,
        tSec: currentTSec,
        posLy: [rx / LY_IN_KM, ry / LY_IN_KM, rz / LY_IN_KM],
      });
      steps.push({
        label: `机动 #${nextNodePtr + 1} (${node.label}) · T+${node.tDays.toFixed(1)} 天`,
        detail: `Δv = ${nodeDv.toFixed(2)} km/s（顺行 ${node.progradeKmS >= 0 ? '+' : ''}${node.progradeKmS.toFixed(2)} · 法向 ${node.normalKmS >= 0 ? '+' : ''}${node.normalKmS.toFixed(2)} · 径向 ${node.radialKmS >= 0 ? '+' : ''}${node.radialKmS.toFixed(2)}）`,
        distanceLy: 0,
        distanceKm: 0,
        deltaVKmS: nodeDv,
        coordTimeSec: currentTSec,
        properTimeSec: currentTSec,
        kind: 'burn',
      });
      nextNodePtr++;
    }
  };

  // Fire any t=0 departure node(s) immediately
  firePendingNodesAt(0, origin.id);

  // 2. Adaptive RK4 Integration over horizonSec, snapping exactly to each maneuver node's timestamp!
  const maxSteps = 480;
  const maxDt = horizonSec / 160;
  const minDt = Math.min(30, horizonSec / 2500);

  const ptsLy: Vec3[] = [[rx / LY_IN_KM, ry / LY_IN_KM, rz / LY_IN_KM]];
  const timesSec: number[] = [0];

  let tSec = 0;
  let peakVelKmS = Math.hypot(vx, vy, vz);
  let minDestDistKm = Infinity;
  let bestCaIdx = 0;
  let bestCaTimeSec = 0;
  const visitedSois = new Set<string>([origin.id]);

  const destDef = GRAVITY_BODIES.find((g) => g.id === destination.id);
  const destSoiKm = destDef?.soiKm ?? 600_000;

  for (let step = 0; step < maxSteps && tSec < horizonSec; step++) {
    const tMs = t0Ms + tSec * 1000;
    const k1a = computeNBodyAccel(rx, ry, rz, tMs);
    visitedSois.add(k1a.dominantId);

    let dt = Math.min(maxDt, Math.max(minDt, k1a.minLocalDistKm * 0.08));
    if (tSec + dt > horizonSec) dt = horizonSec - tSec;

    // Snap step size to hit the next maneuver node's exact timestamp!
    if (nextNodePtr < sortedNodes.length) {
      const nextNodeT = sortedNodes[nextNodePtr]!.tSec;
      if (nextNodeT > tSec && tSec + dt > nextNodeT) {
        dt = nextNodeT - tSec;
      }
    }

    // RK4 Stage 2
    const rx2 = rx + 0.5 * dt * vx;
    const ry2 = ry + 0.5 * dt * vy;
    const rz2 = rz + 0.5 * dt * vz;
    const vx2 = vx + 0.5 * dt * k1a.ax;
    const vy2 = vy + 0.5 * dt * k1a.ay;
    const vz2 = vz + 0.5 * dt * k1a.az;
    const k2a = computeNBodyAccel(rx2, ry2, rz2, tMs + 0.5 * dt * 1000);

    // RK4 Stage 3
    const rx3 = rx + 0.5 * dt * vx2;
    const ry3 = ry + 0.5 * dt * vy2;
    const rz3 = rz + 0.5 * dt * vz2;
    const vx3 = vx + 0.5 * dt * k2a.ax;
    const vy3 = vy + 0.5 * dt * k2a.ay;
    const vz3 = vz + 0.5 * dt * k2a.az;
    const k3a = computeNBodyAccel(rx3, ry3, rz3, tMs + 0.5 * dt * 1000);

    // RK4 Stage 4
    const rx4 = rx + dt * vx3;
    const ry4 = ry + dt * vy3;
    const rz4 = rz + dt * vz3;
    const vx4 = vx + dt * k3a.ax;
    const vy4 = vy + dt * k3a.ay;
    const vz4 = vz + dt * k3a.az;
    const k4a = computeNBodyAccel(rx4, ry4, rz4, tMs + dt * 1000);

    // Advance state
    rx += (dt / 6) * (vx + 2 * vx2 + 2 * vx3 + vx4);
    ry += (dt / 6) * (vy + 2 * vy2 + 2 * vy3 + vy4);
    rz += (dt / 6) * (vz + 2 * vz2 + 2 * vz3 + vz4);
    vx += (dt / 6) * (k1a.ax + 2 * k2a.ax + 2 * k3a.ax + k4a.ax);
    vy += (dt / 6) * (k1a.ay + 2 * k2a.ay + 2 * k3a.ay + k4a.ay);
    vz += (dt / 6) * (k1a.az + 2 * k2a.az + 2 * k3a.az + k4a.az);
    tSec += dt;

    // Fire any maneuver node(s) scheduled at tSec
    if (nextNodePtr < sortedNodes.length && sortedNodes[nextNodePtr]!.tSec <= tSec + 1e-3) {
      const dom = computeNBodyAccel(rx, ry, rz, t0Ms + tSec * 1000).dominantId;
      firePendingNodesAt(tSec, dom);
    }

    const vNow = Math.hypot(vx, vy, vz);
    if (vNow > peakVelKmS) peakVelKmS = vNow;

    ptsLy.push([rx / LY_IN_KM, ry / LY_IN_KM, rz / LY_IN_KM]);
    timesSec.push(tSec);

    if (destination.orbit) {
      const dPos = getBodyPosKm(destination.id, t0Ms + tSec * 1000);
      const dKm = Math.hypot(rx - dPos[0], ry - dPos[1], rz - dPos[2]);
      if (dKm < minDestDistKm) {
        minDestDistKm = dKm;
        bestCaIdx = ptsLy.length - 1;
        bestCaTimeSec = tSec;
      }
    }
  }

  const enteredSoi = minDestDistKm <= destSoiKm;
  const caStr =
    minDestDistKm >= AU_IN_KM * 0.1
      ? `${(minDestDistKm / AU_IN_KM).toFixed(3)} AU`
      : `${Math.round(minDestDistKm).toLocaleString()} km`;

  const feasible = shipDv >= totalDv;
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
    label: `10 体引力自由滑行推演 (${params.horizonDays} 天)`,
    detail: `途经主导引力场：${Array.from(visitedSois).join(' → ')}；与 ${destination.zh} 最近交会 ${caStr}`,
    distanceLy: directDistLy,
    distanceKm: directDistLy * LY_IN_KM,
    deltaVKmS: 0,
    coordTimeSec: tSec,
    properTimeSec: tSec,
    kind: 'coast',
  });

  const notes: string[] = [
    `多节点 10 体引力 RK4 飞行计划（共 ${maneuverMarkers.length} 个机动节点，总需 Δv = ${totalDv.toFixed(2)} km/s）。在 3D 轨道曲线上直接左键单击即可在该时刻插入新机动节点！`,
    destination.orbit
      ? enteredSoi
        ? `命中目标！飞船于 T+${(bestCaTimeSec / 86400).toFixed(1)} 天进入 ${destination.zh} 引力影响球 (SOI)，最近交会距离 ${caStr}！`
        : `推演 ${params.horizonDays} 天内与 ${destination.zh} 最近距离为 ${caStr}（SOI 半径 ${Math.round(destSoiKm).toLocaleString()} km）。`
      : '多体引力积分适用于太阳系内引力场推演。',
  ];

  const highlightIdx = destination.orbit && bestCaIdx > 0 ? bestCaIdx : undefined;
  const highlightLbl =
    highlightIdx !== undefined
      ? enteredSoi
        ? `${destination.zh} SOI 捕获 (${caStr})`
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
    pathDistanceLy: directDistLy,
    requiredDeltaVKmS: totalDv,
    shipDeltaVKmS: shipDv,
    deltaVUtilization: totalDv / Math.max(0.01, shipDv),
    feasible,
    feasibilityNote: feasible
      ? `总变轨燃料充裕（余量 ${(shipDv - totalDv).toFixed(2)} km/s）`
      : `总变轨 Δv 超出飞船燃料上限（缺 ${(totalDv - shipDv).toFixed(2)} km/s）`,
    propellantNeededTons: propNeeded,
    coordTimeSec: tSec,
    properTimeSec: tSec,
    peakVelKmS,
    peakBeta: peakVelKmS / C_KM_S,
    peakGamma: 1,
    pointsLy: ptsLy,
    pointTimesSec: timesSec,
    maneuverMarkers,
    ...(highlightIdx !== undefined ? { highlightIndex: highlightIdx } : {}),
    ...(highlightLbl !== undefined ? { highlightLabel: highlightLbl } : {}),
    steps,
    color: enteredSoi ? '#10b981' : '#f59e0b',
    notes,
  };
}
