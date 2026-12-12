// Emits per-work slices (system -> bodies with current parent/orbit) for research.
import fs from 'node:fs';
import path from 'node:path';

const a = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'audit/generated/analysis.json'), 'utf8'));
const byWork = new Map();
for (const b of a.bodies) {
  const list = byWork.get(b.work) ?? [];
  list.push(b);
  byWork.set(b.work, list);
}

const outDir = path.join(process.cwd(), 'audit/generated/slices');
fs.mkdirSync(outDir, { recursive: true });

const lines = [];
for (const [work, list] of [...byWork.entries()].sort((x, y) => y[1].length - x[1].length)) {
  const systems = new Map();
  for (const b of list) {
    const s = b.system ?? '(none)';
    const arr = systems.get(s) ?? [];
    arr.push(b);
    systems.set(s, arr);
  }
  const text = [`# ${work} (${list.length} bodies, ${systems.size} systems)`, ''];
  for (const [sys, arr] of systems) {
    const meta = a.systems[sys] ?? {};
    text.push(`## ${sys} — ${meta.name ?? ''} (${arr.length} bodies)${meta.declared ? ` | declared worlds: ${meta.declared}` : ''}`);
    if (meta.note) text.push(`note: ${meta.note}`);
    arr.sort((x, y) => (x.aAU ?? 0) - (y.aAU ?? 0));
    for (const b of arr) {
      const parent = b.host ? `parent=${b.host}` : 'parent=-';
      const orb = b.aAU !== undefined ? `a=${b.aAU.toPrecision(4)}AU` : 'a=-';
      const r = b.radiusKm !== undefined ? `r=${Math.round(b.radiusKm)}km` : 'r=-';
      const p = b.periodYears !== undefined ? `P=${b.periodYears.toPrecision(4)}y` : 'P=-';
      text.push(`- ${b.id} | ${b.name} | ${b.zh} | ${parent} | ${orb} | ${r} | ${p} | ${b.e ?? ''} | ${b.iDeg ?? ''}`);
    }
    text.push('');
  }
  fs.writeFileSync(path.join(outDir, work.replace(/[^\w\u4e00-\u9fa5]+/g, '_') + '.md'), text.join('\n'));
  lines.push(`${work}\t${list.length}\t${systems.size}`);
}
fs.writeFileSync(path.join(outDir, 'index.tsv'), lines.join('\n'));
console.log(lines.join('\n'));
