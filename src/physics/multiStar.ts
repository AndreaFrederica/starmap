// N-body integrator for multi-star systems. Stars AND planets are integrated
// together with velocity Verlet; moons/stations stay on their catalog orbits.
import { FICTION_BODY_RECORDS, FICTION_SYSTEM_RECORDS } from '@/data/fictionData';
import { AU_IN_KM, LY_IN_KM, computeOrbitPositionLy } from '@/data/solarSystem';

const YEAR_SEC = 31_557_600;
const AU_PER_LY = LY_IN_KM / AU_IN_KM;
const SAMPLE_COUNT = 2048;

interface Member {
  id: string;
  mass: number; // AU^3/yr^2
  periodYears: number;
  aAU: number;
  phase: number;
  isStar: boolean;
  orbit?: Parameters<typeof computeOrbitPositionLy>[0];
}

export interface MultiStarStability {
  systemId: string;
  stars: number;
  planets: number;
  periods: number;
  energyDrift: number;
  minSeparationAU: number;
}

const multiSystems = new Set(FICTION_SYSTEM_RECORDS.filter((s) => s.multiStar).map((s) => s.id));
const membersBySystem = new Map<string, Member[]>();
const memberToSystem = new Map<string, string>();
const INTEGRATED_KINDS = new Set(['star', 'planet', 'gas_giant', 'dwarf_planet', 'asteroid']);
const EPOCH = new Date(Date.UTC(2026, 11, 12));

for (const record of FICTION_BODY_RECORDS) {
  if (!multiSystems.has(record.system) || !INTEGRATED_KINDS.has(record.kind ?? '')) continue;
  const periodYears = record.periodYears ?? NaN;
  const aAU = record.aAU ?? NaN;
  if (!Number.isFinite(periodYears) || periodYears <= 0) continue;
  if (!record.isBarycenter && !Number.isFinite(aAU)) continue;
  const isStar = record.kind === 'star';
  const list = membersBySystem.get(record.system) ?? [];
  list.push({
    id: record.id,
    mass: (record.mu ?? 0) / AU_IN_KM ** 3 * YEAR_SEC ** 2,
    periodYears, aAU,
    phase: ((record.meanAnomalyJ2000Deg ?? 0) * Math.PI) / 180,
    isStar,
    ...(isStar ? {} : {
      orbit: {
        parentId: record.parent ?? record.system,
        aAU, e: record.e ?? 0, iDeg: record.iDeg ?? 0,
        omegaNodeDeg: record.omegaNodeDeg ?? 0, argPeriDeg: record.argPeriDeg ?? 0,
        meanAnomalyJ2000Deg: record.meanAnomalyJ2000Deg ?? 0,
        periodYears, radiusKm: record.radiusKm ?? 1, muKm3S2: record.mu ?? 0,
        parkingAltKm: 0,
      },
    }),
  });
  membersBySystem.set(record.system, list);
}
for (const [system, members] of membersBySystem) for (const member of members) memberToSystem.set(member.id, system);

function accelerations(pos: Float64Array, masses: number[]): Float64Array {
  const n = masses.length;
  const acc = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = (pos[j * 3] ?? 0) - (pos[i * 3] ?? 0);
      const dy = (pos[j * 3 + 1] ?? 0) - (pos[i * 3 + 1] ?? 0);
      const dz = (pos[j * 3 + 2] ?? 0) - (pos[i * 3 + 2] ?? 0);
      const r2 = dx * dx + dy * dy + dz * dz;
      const inv = 1 / (Math.max(r2, 1e-18) * Math.sqrt(Math.max(r2, 1e-18)));
      acc[i * 3] = (acc[i * 3] ?? 0) + masses[j]! * dx * inv;
      acc[i * 3 + 1] = (acc[i * 3 + 1] ?? 0) + masses[j]! * dy * inv;
      acc[i * 3 + 2] = (acc[i * 3 + 2] ?? 0) + masses[j]! * dz * inv;
      acc[j * 3] = (acc[j * 3] ?? 0) - masses[i]! * dx * inv;
      acc[j * 3 + 1] = (acc[j * 3 + 1] ?? 0) - masses[i]! * dy * inv;
      acc[j * 3 + 2] = (acc[j * 3 + 2] ?? 0) - masses[i]! * dz * inv;
    }
  }
  return acc;
}

function energy(pos: Float64Array, vel: Float64Array, masses: number[]): number {
  let kinetic = 0, potential = 0;
  for (let i = 0; i < masses.length; i++) {
    kinetic += 0.5 * masses[i]! * ((vel[i * 3] ?? 0) ** 2 + (vel[i * 3 + 1] ?? 0) ** 2 + (vel[i * 3 + 2] ?? 0) ** 2);
    for (let j = i + 1; j < masses.length; j++) {
      const r = Math.hypot((pos[i * 3] ?? 0) - (pos[j * 3] ?? 0), (pos[i * 3 + 1] ?? 0) - (pos[j * 3 + 1] ?? 0), (pos[i * 3 + 2] ?? 0) - (pos[j * 3 + 2] ?? 0));
      potential -= (masses[i]! * masses[j]!) / Math.max(r, 1e-9);
    }
  }
  return kinetic + potential;
}

interface Simulation {
  ids: string[];
  timeYears: number;
  samples: Float64Array[];
  stability: MultiStarStability;
}

function simulate(systemId: string, periods: number, sampleCount: number, dtDivisor: number): Simulation {
  const members = membersBySystem.get(systemId)!;
  const n = members.length;
  const masses = members.map((m) => m.mass);
  const starMass = members.reduce((sum, m) => sum + (m.isStar ? m.mass : 0), 0);
  // Planets orbit the binary's total mass, not the seed's illustrative period.
  for (const m of members) {
    if (!m.isStar && m.orbit && starMass > 0) {
      m.orbit.periodYears = Math.sqrt(m.aAU ** 3 / starMass);
    }
  }
  const pos = new Float64Array(n * 3);
  const vel = new Float64Array(n * 3);

  for (let i = 0; i < n; i++) {
    const m = members[i]!;
    if (m.orbit) {
      const state = computeOrbitPositionLy(m.orbit, EPOCH);
      pos[i * 3] = state.posLy[0] * AU_PER_LY;
      pos[i * 3 + 1] = state.posLy[1] * AU_PER_LY;
      pos[i * 3 + 2] = state.posLy[2] * AU_PER_LY;
      // Finite-difference velocity from the conic (independent of the seed's GM field).
      const half = (m.periodYears * YEAR_SEC) / 400;
      const before = computeOrbitPositionLy(m.orbit, new Date(EPOCH.getTime() - half * 1000));
      const after = computeOrbitPositionLy(m.orbit, new Date(EPOCH.getTime() + half * 1000));
      const scale = (AU_PER_LY * YEAR_SEC) / (2 * half);
      vel[i * 3] = (after.posLy[0] - before.posLy[0]) * scale;
      vel[i * 3 + 1] = (after.posLy[1] - before.posLy[1]) * scale;
      vel[i * 3 + 2] = (after.posLy[2] - before.posLy[2]) * scale;
    } else {
      pos[i * 3] = m.aAU * Math.cos(m.phase);
      pos[i * 3 + 1] = m.aAU * Math.sin(m.phase);
    }
  }
  // Stars: circular speed from the actual force at t0.
  const acc0 = accelerations(pos, masses);
  for (let i = 0; i < n; i++) {
    if (!members[i]!.isStar) continue;
    const ax = acc0[i * 3] ?? 0, ay = acc0[i * 3 + 1] ?? 0;
    const r = Math.max(1e-9, Math.hypot(pos[i * 3] ?? 0, pos[i * 3 + 1] ?? 0));
    const speed = Math.sqrt(Math.hypot(ax, ay) * r);
    vel[i * 3] = (-(pos[i * 3 + 1] ?? 0) / r) * speed;
    vel[i * 3 + 1] = ((pos[i * 3] ?? 0) / r) * speed;
  }
  // Zero the barycenter drift.
  let mt = 0, px = 0, py = 0, pz = 0, vx = 0, vy = 0, vz = 0;
  for (let i = 0; i < n; i++) {
    mt += masses[i]!;
    px += masses[i]! * (pos[i * 3] ?? 0); py += masses[i]! * (pos[i * 3 + 1] ?? 0); pz += masses[i]! * (pos[i * 3 + 2] ?? 0);
    vx += masses[i]! * (vel[i * 3] ?? 0); vy += masses[i]! * (vel[i * 3 + 1] ?? 0); vz += masses[i]! * (vel[i * 3 + 2] ?? 0);
  }
  for (let i = 0; i < n * 3; i++) {
    pos[i] = (pos[i] ?? 0) - (i % 3 === 0 ? px : i % 3 === 1 ? py : pz) / mt;
    vel[i] = (vel[i] ?? 0) - (i % 3 === 0 ? vx : i % 3 === 1 ? vy : vz) / mt;
  }

  const timeYears = Math.max(...members.map((m) => m.periodYears));
  const minPeriod = Math.min(...members.map((m) => m.periodYears));
  const dt = minPeriod / dtDivisor;
  const steps = Math.max(256, Math.ceil((periods * timeYears) / dt));
  const samples = sampleCount > 0
    ? Array.from({ length: n }, () => new Float64Array(sampleCount * 3))
    : [];
  const e0 = energy(pos, vel, masses);
  let eMax = 0;
  let minSep = Infinity;

  for (let step = 0; step <= steps; step++) {
    const t = step * dt;
    if (sampleCount > 0) {
      const idx = Math.min(sampleCount - 1, Math.round((t / (periods * timeYears)) * (sampleCount - 1)));
      for (let i = 0; i < n; i++) {
        samples[i]![idx * 3] = pos[i * 3] ?? 0;
        samples[i]![idx * 3 + 1] = pos[i * 3 + 1] ?? 0;
        samples[i]![idx * 3 + 2] = pos[i * 3 + 2] ?? 0;
      }
    }
    if (step === steps) break;
    const acc = accelerations(pos, masses);
    for (let i = 0; i < n * 3; i++) {
      vel[i] = (vel[i] ?? 0) + 0.5 * (acc[i] ?? 0) * dt;
      pos[i] = (pos[i] ?? 0) + (vel[i] ?? 0) * dt;
    }
    const acc2 = accelerations(pos, masses);
    for (let i = 0; i < n * 3; i++) vel[i] = (vel[i] ?? 0) + 0.5 * (acc2[i] ?? 0) * dt;
    const e = energy(pos, vel, masses);
    eMax = Math.max(eMax, Math.abs((e - e0) / (Math.abs(e0) || 1)));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      minSep = Math.min(minSep, Math.hypot((pos[i * 3] ?? 0) - (pos[j * 3] ?? 0), (pos[i * 3 + 1] ?? 0) - (pos[j * 3 + 1] ?? 0), (pos[i * 3 + 2] ?? 0) - (pos[j * 3 + 2] ?? 0)));
    }
  }
  return {
    ids: members.map((m) => m.id), timeYears, samples,
    stability: {
      systemId, stars: members.filter((m) => m.isStar).length,
      planets: members.filter((m) => !m.isStar).length, periods,
      energyDrift: eMax, minSeparationAU: minSep,
    },
  };
}

const tables = new Map<string, Simulation>();
const longTermCache = new Map<string, MultiStarStability>();

function getTable(systemId: string): Simulation {
  let table = tables.get(systemId);
  if (!table) { table = simulate(systemId, 2, SAMPLE_COUNT, 512); tables.set(systemId, table); }
  return table;
}

export function getMultiStarStability(): MultiStarStability[] {
  return [...membersBySystem.keys()].map((system) => getTable(system).stability);
}

/** Long-term integration (default 128 orbits) used by the audit, not the renderer. */
export function runLongTermStability(periods = 128): MultiStarStability[] {
  return [...membersBySystem.keys()].map((system) => {
    const key = `${system}:${periods}`;
    let result = longTermCache.get(key);
    if (!result) { result = simulate(system, periods, 0, 128).stability; longTermCache.set(key, result); }
    return result;
  });
}

/** Relative position (AU) of an integrated body at a given epoch; null if not in a multi-star system. */
export function multiStarRelativeAU(bodyId: string, dateMs: number): [number, number, number] | null {
  const system = memberToSystem.get(bodyId);
  if (!system) return null;
  const table = getTable(system);
  const index = table.ids.indexOf(bodyId);
  if (index < 0) return null;
  const years = (dateMs - EPOCH.getTime()) / (YEAR_SEC * 1000);
  const phase = ((years % table.timeYears) + table.timeYears) % table.timeYears;
  const frac = (phase / table.timeYears) * (SAMPLE_COUNT - 1);
  const i0 = Math.floor(frac);
  const i1 = Math.min(SAMPLE_COUNT - 1, i0 + 1);
  const w = frac - i0;
  const s = table.samples[index]!;
  return [
    s[i0 * 3]! * (1 - w) + s[i1 * 3]! * w,
    s[i0 * 3 + 1]! * (1 - w) + s[i1 * 3 + 1]! * w,
    s[i0 * 3 + 2]! * (1 - w) + s[i1 * 3 + 2]! * w,
  ];
}
