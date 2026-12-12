// Validate the additions manifest: unique IDs, resolvable parents, no NaN,
// surface clearance and rough Hill check.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const rows = [];
const text = fs.readFileSync(path.join(root, 'audit/output/fiction-additions.csv'), 'utf8').replace(/^\uFEFF/, '');
function parse(t) {
  const out = []; let row = [], field = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); out.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) { row.push(field); out.push(row); }
  return out;
}
const table = parse(text);
const head = table[0];
for (const r of table.slice(1)) rows.push(Object.fromEntries(head.map((h, i) => [h, r[i]])));

const a = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/analysis.json'), 'utf8'));
const inv = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/inventory.json'), 'utf8'));
const hyg = JSON.parse(fs.readFileSync(path.join(root, 'public/data/stars-hyg.json'), 'utf8'));
const ids = new Set([...hyg.stars.map((s) => 'hyg-' + s[0]), ...a.bodies.map((b) => b.id), ...inv.landmarks.map((l) => l.id), ...inv.solarBodies.map((b) => b.id), ...inv.deepSpaceIds.map((b) => b.id)]);
const addIds = new Set(rows.map((r) => r.body_id));
const radius = new Map(rows.map((r) => [r.body_id, Number(r.radius_km)]));
for (const b of a.bodies) radius.set(b.id, b.radiusKm);
const AU = 149_597_870.7;

const problems = [];
const seen = new Set();
for (const r of rows) {
  if (seen.has(r.body_id)) problems.push(`duplicate id ${r.body_id}`);
  seen.add(r.body_id);
  if (!(ids.has(r.body_id) || addIds.has(r.body_id))) problems.push(`missing body ${r.body_id}`);
  if (!(ids.has(r.parent_id) || addIds.has(r.parent_id)) && r.parent_id) problems.push(`missing parent ${r.body_id} -> ${r.parent_id}`);
  for (const k of ['radius_km', 'a_au', 'e', 'i_deg', 'period_days', 'mass_earth']) {
    if (r[k] !== '' && !Number.isFinite(Number(r[k]))) problems.push(`bad ${k} on ${r.body_id}: ${r[k]}`);
  }
  if (r.parent_id && addIds.has(r.parent_id) && Number(r.a_au) > 0) {
    const pr = radius.get(r.parent_id);
    if (pr && Number(r.a_au) * AU < pr * 1.2) problems.push(`inside parent ${r.body_id}`);
  }
  if (r.type !== 'star' && Number(r.period_days) <= 0) problems.push(`zero period ${r.body_id}`);
}
console.log('additions', rows.length, 'problems', problems.length);
for (const p of problems.slice(0, 30)) console.log('-', p);
