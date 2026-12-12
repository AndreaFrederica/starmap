import fs from 'node:fs';
import path from 'node:path';

const a = JSON.parse(fs.readFileSync('audit/generated/analysis.json', 'utf8'));
const inv = JSON.parse(fs.readFileSync('audit/generated/inventory.json', 'utf8'));
const known = new Set([
  ...a.bodies.map((b) => b.id),
  ...inv.landmarks.map((l) => l.id),
  ...inv.solarBodies.map((b) => b.id),
  ...inv.deepSpaceIds,
]);
const data = JSON.parse(fs.readFileSync('audit/findings/complete-avatar.json', 'utf8'));
const adds = data.additions.map((x) => ({ work: data.work, ...x }));
const seen = new Set(adds.map((x) => x.suggested_id));
const fallback = [];
for (const f of fs.readdirSync('audit/findings').filter((f) => f.endsWith('.json') && !f.startsWith('complete-'))) {
  let dat;
  try { dat = JSON.parse(fs.readFileSync(path.join('audit/findings', f), 'utf8')); } catch { continue; }
  for (const w of dat.works ?? []) {
    for (const m of w.missing ?? []) {
      const id = m.suggested_id ?? m.id;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      fallback.push([w.work, id]);
    }
  }
}
console.log('fallback leftovers for 阿凡达:', JSON.stringify(fallback.filter((x) => x[0] === '阿凡达')));
console.log('known-id collisions:', adds.filter((x) => known.has(x.suggested_id)).map((x) => x.suggested_id));

const txt = fs.readFileSync('audit/output/fiction-audit.csv', 'utf8').replace(/^\uFEFF/, '');
const rows = [];
let row = [], fld = '', quoted = false;
for (let i = 0; i < txt.length; i++) {
  const c = txt[i];
  if (quoted) {
    if (c === '"') { if (txt[i + 1] === '"') { fld += '"'; i++; } else quoted = false; } else fld += c;
  } else if (c === '"') quoted = true;
  else if (c === ',') { row.push(fld); fld = ''; } else if (c === '\n') { row.push(fld); rows.push(row); row = []; fld = ''; } else if (c !== '\r') fld += c;
}
const hdr = rows[0];
const idx = Object.fromEntries(hdr.map((h, i) => [h, i]));
const unres = rows.slice(1)
  .filter((r) => r[idx.work] === '阿凡达' && r[idx.status] === 'unresolved')
  .map((r) => `${r[idx.body_id]}|${r[idx.field]}`);
console.log('unresolved avatar rows:', unres);
const resKeys = new Set(data.resolutions.map((r) => `${r.body_id}|${r.field}`));
console.log('uncovered unresolved:', unres.filter((k) => !resKeys.has(k)));
console.log('resolutions:', data.resolutions.map((r) => `${r.body_id}|${r.field}|${r.status}`));
