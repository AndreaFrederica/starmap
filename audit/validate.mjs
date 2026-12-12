// Structural validator for the fiction catalog: parent existence, surface
// clearance, Hill-sphere stability, Kepler consistency, duplicate names.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const a = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/analysis.json'), 'utf8'));
const inv = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/inventory.json'), 'utf8'));
const AU = 149_597_870.7;
const MU_SUN = 1.32712440018e11;
const YEAR = 31_557_600;

const bodies = a.bodies;
const byId = new Map(bodies.map((b) => [b.id, b]));
const hyg = JSON.parse(fs.readFileSync(path.join(root, 'public/data/stars-hyg.json'), 'utf8'));
const starIds = new Set([
  ...inv.landmarks.map((l) => l.id),
  ...inv.solarBodies.map((b) => b.id),
  ...inv.deepSpaceIds.map((b) => b.id),
  ...hyg.stars.map((t) => 'hyg-' + t[0]),
]);
const issues = [];
const add = (level, code, id, message, detail = {}) => issues.push({ level, code, body_id: id, message, ...detail });

function gmOf(b) {
  if (!b) return undefined;
  if (b.mu) return b.mu;
  const cal = inv.starCalibrations[b.id];
  if (cal?.massSolar) return cal.massSolar * MU_SUN;
  const lm = inv.landmarks.find((l) => l.id === b.id);
  if (lm?.massSolar) return lm.massSolar * MU_SUN;
  if (b.id === 'kerbol') return 1.1723328e9;
  return undefined;
}

for (const b of bodies) {
  if (b.host && !byId.has(b.host) && !starIds.has(b.host)) add('error', 'missing-parent', b.id, `母体 ${b.host} 不存在`);
  if (!b.aAU || b.fixed) continue;
  if (b.parentBody) {
    const p = b.parentBody;
    const surface = (p.radiusKm + (b.radiusKm ?? 0)) / AU;
    if (b.aAU < surface) add('error', 'below-surface', b.id, `轨道 ${b.aAU.toExponential(3)} AU 低于母体+卫星半径 ${surface.toExponential(3)} AU`);
    if (b.aAU < (p.radiusKm / AU) * 1.2) add('warn', 'grazing', b.id, `半长轴仅为母体半径的 ${(b.aAU * AU / p.radiusKm).toFixed(2)} 倍`);
    // Hill stability around the grandparent
    const gp = p.host ? (byId.get(p.host) ?? { id: p.host }) : undefined;
    const gpGM = gmOf(gp) ?? (p.massSolar ? p.massSolar * MU_SUN : undefined);
    const pGM = p.mu ?? 0;
    if (gpGM && pGM && p.aAU) {
      const hill = p.aAU * (1 - (p.e ?? 0)) * Math.cbrt(pGM / (3 * gpGM));
      const ratio = b.aAU / hill;
      if (ratio > 1) add('error', 'outside-hill', b.id, `轨道为母体 Hill 半径的 ${ratio.toFixed(2)} 倍，长期不稳定`);
      else if (ratio > 0.5) add('warn', 'near-hill', b.id, `轨道为母体 Hill 半径的 ${ratio.toFixed(2)} 倍，边缘稳定`);
    }
  }
  // Kepler consistency
  let gm;
  if (b.parentBody) gm = b.parentBody.isBarycenter ? undefined : b.parentBody.mu;
  else gm = gmOf({ id: b.host, mu: undefined });
  if (gm && b.periodYears) {
    const expected = 2 * Math.PI * Math.sqrt((b.aAU * AU) ** 3 / gm) / YEAR;
    const ratio = b.periodYears / expected;
    if (ratio > 1.05 || ratio < 0.95) add('warn', 'kepler', b.id, `周期偏差 ${((ratio - 1) * 100).toFixed(1)}%（存 ${b.periodYears.toFixed(4)} y / 算 ${expected.toFixed(4)} y）`);
  }
}

// duplicate display names inside one system
const names = new Map();
for (const b of bodies) {
  const key = `${b.system}|${(b.name ?? '').toLowerCase().trim()}`;
  const arr = names.get(key) ?? [];
  arr.push(b.id);
  names.set(key, arr);
}
for (const [key, ids] of names) if (ids.length > 1) add('warn', 'duplicate-name', ids.join(','), `同一系统内重名：${key}`);

const byLevel = {};
for (const i of issues) byLevel[i.level] = (byLevel[i.level] ?? 0) + 1;
const byCode = {};
for (const i of issues) byCode[i.code] = (byCode[i.code] ?? 0) + 1;
fs.writeFileSync(path.join(root, 'audit/generated/validation.json'), JSON.stringify({ byLevel, byCode, issues }, null, 1));
console.log(JSON.stringify({ byLevel, byCode }, null, 1));
for (const i of issues.filter((x) => x.level === 'error').slice(0, 30)) console.log('ERROR', i.code, i.body_id, i.message);
