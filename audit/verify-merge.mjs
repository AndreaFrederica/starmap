import fs from 'node:fs';
const before = JSON.parse(fs.readFileSync('audit/generated/inventory-before.json', 'utf8'));
const after = JSON.parse(fs.readFileSync('audit/generated/inventory.json', 'utf8'));
const B = new Map(before.built.map((b) => [b.id, b]));
const A = new Map(after.built.map((b) => [b.id, b]));
const missing = [...B.keys()].filter((id) => !A.has(id));
const added = [...A.keys()].filter((id) => !B.has(id));
let changed = 0;
let reparented = 0;
for (const [id, b] of B) {
  const a = A.get(id);
  if (!a) continue;
  if ((b.host ?? '') !== (a.host ?? '')) { reparented++; continue; }
  if (['aAU', 'radiusKm', 'mu', 'e', 'iDeg', 'periodYears'].some((k) => Number.isFinite(b[k]) && Number.isFinite(a[k]) && Math.abs((b[k] - a[k]) / (Math.abs(b[k]) || 1)) > 1e-6)) changed++;
}
const files = fs.readdirSync('src/data/fiction').filter((f) => f.endsWith('.json'));
const out = {
  generatedAt: new Date().toISOString(),
  worksBefore: before.works.length, worksAfter: after.works.length,
  bodiesBefore: B.size, bodiesAfter: A.size, added: added.length, missing: missing.length, changed, reparented,
  landmarksBefore: before.landmarks.length, landmarksAfter: after.landmarks.length,
  jsonFiles: files.length,
  kinds: Object.fromEntries([...new Set(after.built.map((b) => b.kind ?? '(none)'))].map((k) => [k, after.built.filter((b) => (b.kind ?? '(none)') === k).length])),
  addedIds: added,
};
fs.writeFileSync('audit/generated/merge-stats.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, addedIds: undefined }, null, 1));


