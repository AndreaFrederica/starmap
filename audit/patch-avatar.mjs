import fs from 'node:fs';
const p = 'audit/findings/halo-dune-avatar.json';
const d = JSON.parse(fs.readFileSync(p, 'utf8'));
const ws = Array.isArray(d) ? d : (d.works ?? [d]);
for (const w of ws) {
  for (const f of w.findings ?? []) {
    if (f.body_id === 'polyphemus-avatar' && f.field === 'aAU') {
      f.status = 'estimated';
      f.proposed = '1.12 AU（保留；1.2 AU 之说本轮无法复核）';
      f.reasoning = '代码用 1.12 AU，官方文本只说“与地球轨道相当”；1.2 AU / 179.5M km 的说法在抓取页面中不存在，降为 estimate，保留 1.12 AU。';
    }
  }
}
fs.writeFileSync(p, JSON.stringify(Array.isArray(d) ? ws : { works: ws }, null, 2));
console.log('patched');
