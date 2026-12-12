import fs from 'node:fs';
const text = fs.readFileSync('audit/output/fiction-audit.csv', 'utf8').replace(/^\uFEFF/, '');
const rows = []; let row = [], f = '', q = false;
for (let i = 0; i < text.length; i++) {
  const c = text[i];
  if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
  else if (c === '"') q = true;
  else if (c === ',') { row.push(f); f = ''; }
  else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
  else if (c !== '\r') f += c;
}
const h = rows[0];
const idx = Object.fromEntries(h.map((x, i) => [x, i]));
const want = ['l-dessanu-prime', 'l-dessanu-secunda', 'l-drake-cradle', 'l-gray-world', 'l-forge-molten', 'l-forge-frozen', 'cybrex-ring-a'];
for (const r of rows.slice(1)) {
  if (r[idx.work] === '群星' && r[idx.field] === 'identity' && want.includes(r[idx.body_id])) {
    console.log([r[idx.system_id], r[idx.body_id], r[idx.status], '|', r[idx.current_value]].join(' '));
  }
}
