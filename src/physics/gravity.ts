import { getSolarBodyPosAtMs, LY_IN_KM, MU_SUN_KM3_S2 } from '@/data/solarSystem';
import type { Vec3 } from '@/types/astronomy';

export interface GravityBodyDef {
  id: string;
  muKm3S2: number;
  radiusKm: number;
  soiKm: number;
}

export const GRAVITY_BODIES: GravityBodyDef[] = [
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

export function getBodyPosKm(id: string, timeMs: number): Vec3 {
  const ly = getSolarBodyPosAtMs(id, timeMs);
  return [ly[0] * LY_IN_KM, ly[1] * LY_IN_KM, ly[2] * LY_IN_KM];
}

export function getBodyVelKmSById(id: string, timeMs: number): Vec3 {
  if (id === 'sol') return [0, 0, 0];
  const dt = 60;
  const p1 = getBodyPosKm(id, timeMs - dt * 1000);
  const p2 = getBodyPosKm(id, timeMs + dt * 1000);
  return [(p2[0] - p1[0]) / (2 * dt), (p2[1] - p1[1]) / (2 * dt), (p2[2] - p1[2]) / (2 * dt)];
}

export interface GravityField {
  bodies: GravityBodyDef[];
  rootId: string;
  position: typeof getBodyPosKm;
}
const defaultField: GravityField = { bodies: GRAVITY_BODIES, rootId: 'sol', position: getBodyPosKm };
export function computeNBodyAccel(
  rx: number,
  ry: number,
  rz: number,
  timeMs: number,
  field: GravityField = defaultField,
): {
  ax: number;
  ay: number;
  az: number;
  minLocalDistKm: number;
  dominantId: string;
  stepLimitSec: number;
} {
  let ax = 0;
  let ay = 0;
  let az = 0;
  let minLocalDistKm = Infinity;
  let dominantId = field.rootId;
  let maxAccelMag = 0;
  let stepLimitSec = Infinity;

  for (let i = 0; i < field.bodies.length; i++) {
    const gb = field.bodies[i]!;
    const bPos = field.position(gb.id, timeMs);
    const dx = bPos[0] - rx;
    const dy = bPos[1] - ry;
    const dz = bPos[2] - rz;
    const r2 = dx * dx + dy * dy + dz * dz;
    const dist = Math.max(gb.radiusKm, Math.sqrt(r2));
    stepLimitSec = Math.min(stepLimitSec, 0.04 * Math.sqrt(dist ** 3 / gb.muKm3S2));
    const invR3 = gb.muKm3S2 / (dist * dist * dist);

    ax += dx * invR3;
    ay += dy * invR3;
    az += dz * invR3;

    const aMag = gb.muKm3S2 / (dist * dist);
    if (aMag > maxAccelMag) {
      maxAccelMag = aMag;
      dominantId = gb.id;
    }

    if (gb.id !== field.rootId) {
      const trueDist = Math.sqrt(r2);
      if (trueDist < minLocalDistKm) {
        minLocalDistKm = trueDist;
      }
    }
  }

  return { ax, ay, az, minLocalDistKm, dominantId, stepLimitSec };
}

/** Advance a heliocentric position and velocity through the prescribed moving gravity sources. */
export function propagateGravityStep(
  rx: number,
  ry: number,
  rz: number,
  vx: number,
  vy: number,
  vz: number,
  tMs: number,
  dt: number,
  k1a: ReturnType<typeof computeNBodyAccel>,
  field?: GravityField,
) {
  // RK4 Stage 2
  const rx2 = rx + 0.5 * dt * vx;
  const ry2 = ry + 0.5 * dt * vy;
  const rz2 = rz + 0.5 * dt * vz;
  const vx2 = vx + 0.5 * dt * k1a.ax;
  const vy2 = vy + 0.5 * dt * k1a.ay;
  const vz2 = vz + 0.5 * dt * k1a.az;
  const k2a = computeNBodyAccel(rx2, ry2, rz2, tMs + 0.5 * dt * 1000, field);

  // RK4 Stage 3
  const rx3 = rx + 0.5 * dt * vx2;
  const ry3 = ry + 0.5 * dt * vy2;
  const rz3 = rz + 0.5 * dt * vz2;
  const vx3 = vx + 0.5 * dt * k2a.ax;
  const vy3 = vy + 0.5 * dt * k2a.ay;
  const vz3 = vz + 0.5 * dt * k2a.az;
  const k3a = computeNBodyAccel(rx3, ry3, rz3, tMs + 0.5 * dt * 1000, field);

  // RK4 Stage 4
  const rx4 = rx + dt * vx3;
  const ry4 = ry + dt * vy3;
  const rz4 = rz + dt * vz3;
  const vx4 = vx + dt * k3a.ax;
  const vy4 = vy + dt * k3a.ay;
  const vz4 = vz + dt * k3a.az;
  const k4a = computeNBodyAccel(rx4, ry4, rz4, tMs + dt * 1000, field);

  // Advance state
  rx += (dt / 6) * (vx + 2 * vx2 + 2 * vx3 + vx4);
  ry += (dt / 6) * (vy + 2 * vy2 + 2 * vy3 + vy4);
  rz += (dt / 6) * (vz + 2 * vz2 + 2 * vz3 + vz4);
  vx += (dt / 6) * (k1a.ax + 2 * k2a.ax + 2 * k3a.ax + k4a.ax);
  vy += (dt / 6) * (k1a.ay + 2 * k2a.ay + 2 * k3a.ay + k4a.ay);
  vz += (dt / 6) * (k1a.az + 2 * k2a.az + 2 * k3a.az + k4a.az);
  return { rx, ry, rz, vx, vy, vz };
}

/** Estimate RK4 local truncation error by comparing a full step with two half steps. */
export function estimateGravityStep(
  state: ReturnType<typeof propagateGravityStep>,
  epochMs: number,
  stepSec: number,
  acceleration: ReturnType<typeof computeNBodyAccel>,
  positionToleranceKm: number,
  field?: GravityField,
) {
  const { rx, ry, rz, vx, vy, vz } = state;
  const full = propagateGravityStep(rx, ry, rz, vx, vy, vz, epochMs, stepSec, acceleration, field);
  const halfSec = stepSec / 2;
  const half = propagateGravityStep(rx, ry, rz, vx, vy, vz, epochMs, halfSec, acceleration, field);
  const halfEpochMs = epochMs + halfSec * 1000;
  const end = propagateGravityStep(
    half.rx, half.ry, half.rz, half.vx, half.vy, half.vz,
    halfEpochMs, halfSec, computeNBodyAccel(half.rx, half.ry, half.rz, halfEpochMs, field), field,
  );
  const positionErrorKm = Math.hypot(end.rx - full.rx, end.ry - full.ry, end.rz - full.rz) / 15;
  const velocityErrorKmS = Math.hypot(end.vx - full.vx, end.vy - full.vy, end.vz - full.vz) / 15;
  const errorRatio = Math.max(positionErrorKm, velocityErrorKmS * 1000) / positionToleranceKm;
  return { end, errorRatio };
}
