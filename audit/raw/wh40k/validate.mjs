import fs from 'node:fs';

const doc = JSON.parse(fs.readFileSync('audit/findings/warhammer-40k.json', 'utf8'));
const problems = [];
const ids = new Set();
const reqWorld = ['id', 'name', 'zh', 'type', 'parent_id', 'order', 'radius_km', 'a_au', 'e', 'i_deg', 'period_days', 'moons', 'source_url', 'source_locator', 'basis', 'estimated_fields', 'note'];
const reqStar = ['name', 'spect', 'mass_solar', 'radius_km', 'companions', 'source_url', 'source_locator', 'basis', 'note'];
const hasNull = (o, path) => {
  for (const [k, v] of Object.entries(o)) {
    if (v === null) problems.push(`null at ${path}.${k}`);
    else if (typeof v === 'object' && !Array.isArray(v)) hasNull(v, `${path}.${k}`);
  }
};

if (doc.work !== '战锤 40K') problems.push('work mismatch');
if (doc.continuity !== 'Canon (40k)') problems.push('continuity mismatch');
for (const s of doc.systems) {
  for (const k of reqStar) if (!(k in s.star)) problems.push(`${s.id} star missing ${k}`);
  hasNull(s.star, `${s.id}.star`);
  if (!Array.isArray(s.star.companions)) problems.push(`${s.id} companions not array`);
  for (const w of s.worlds) {
    for (const k of reqWorld) if (!(k in w)) problems.push(`${s.id}/${w.id} missing ${k}`);
    hasNull(w, `${s.id}/${w.id}`);
    if (ids.has(w.id)) problems.push(`duplicate id ${w.id}`);
    ids.add(w.id);
    for (const k of ['radius_km', 'a_au', 'e', 'i_deg', 'period_days', 'order']) {
      if (typeof w[k] !== 'number' || !Number.isFinite(w[k])) problems.push(`${w.id} ${k} not finite number: ${w[k]}`);
    }
    if (w.radius_km <= 0 || w.a_au <= 0 || w.period_days <= 0) problems.push(`${w.id} non-positive value`);
    if (w.e < 0 || w.e >= 1) problems.push(`${w.id} bad e ${w.e}`);
    if (!w.source_url.startsWith('https://')) problems.push(`${w.id} bad url`);
    if (!['community', 'estimate', 'official', 'game'].includes(w.basis)) problems.push(`${w.id} bad basis`);
    if (!Array.isArray(w.estimated_fields)) problems.push(`${w.id} estimated_fields not array`);
    if (w.moons.count < w.moons.named.length) problems.push(`${w.id} moon count < named`);
  }
  for (const w of s.worlds) {
    if (w.parent_id && !s.worlds.some((p) => p.id === w.parent_id)) problems.push(`${w.id} parent ${w.parent_id} missing`);
  }
}

// Kepler check (planets only, non-Sol)
const kep = (a, M) => 365.25 * Math.sqrt((a ** 3) / M);
for (const s of doc.systems) {
  if (s.id === 'sol-system-40k') continue;
  for (const w of s.worlds.filter((x) => !x.parent_id)) {
    const p = kep(w.a_au, s.star.mass_solar);
    const diff = Math.abs(p - w.period_days) / p;
    if (diff > 0.03) problems.push(`${w.id} kepler mismatch: given ${w.period_days}, computed ${p.toFixed(1)}`);
  }
}

// TS syntax + tuple shape check
const ts = fs.readFileSync('audit/findings/warhammer-40k.proposed.ts', 'utf8');
const prelude = 'const FICTION_WORKS = [];\n';
fs.writeFileSync('audit/tmp/wh40k-check.mjs', prelude + ts + '\nexport const OUT = FICTION_WORKS;\n', 'utf8');

const counts = { systems: doc.systems.length, worlds: 0, planets: 0, moons: 0, objects: 0 };
for (const s of doc.systems) {
  counts.objects += (s.objects ?? []).length;
  for (const w of s.worlds) {
    counts.worlds++;
    if (w.parent_id) counts.moons++; else counts.planets++;
  }
}
console.log(JSON.stringify(counts));
console.log('problems:', problems.length);
for (const p of problems) console.log(' -', p);
