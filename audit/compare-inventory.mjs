import fs from 'node:fs';
const before = JSON.parse(fs.readFileSync('audit/generated/inventory-before.json', 'utf8'));
const after = JSON.parse(fs.readFileSync('audit/generated/inventory.json', 'utf8'));
const B = new Map(before.built.map((b) => [b.id, b]));
const A = new Map(after.built.map((b) => [b.id, b]));
const missing = [...B.keys()].filter((id) => !A.has(id));
const added = [...A.keys()].filter((id) => !B.has(id));
const changed = [];
for (const [id, b] of B) {
  const a = A.get(id);
  if (!a) continue;
  const diffs = [];
  if ((b.host ?? '') !== (a.host ?? '')) diffs.push(`host ${b.host} -> ${a.host}`);
  for (const k of ['aAU', 'radiusKm', 'mu', 'e', 'iDeg', 'periodYears']) {
    if (Number.isFinite(b[k]) && Number.isFinite(a[k]) && Math.abs((b[k] - a[k]) / (Math.abs(b[k]) || 1)) > 1e-6) diffs.push(`${k} ${b[k]} -> ${a[k]}`);
  }
  if (diffs.length) changed.push(`${id}: ${diffs.slice(0, 4).join('; ')}`);
}
console.log('works', before.works.length, '->', after.works.length);
console.log('built', B.size, '->', A.size, 'added', added.length, 'missing', missing.length);
console.log('landmarks', before.landmarks.length, '->', after.landmarks.length);
console.log('missing ids', missing.slice(0, 20));
console.log('added ids', added.slice(0, 20));
console.log('changed', changed.length);
for (const c of changed.slice(0, 30)) console.log('-', c);
