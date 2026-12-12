import fs from 'node:fs';

const d = JSON.parse(fs.readFileSync('audit/findings/complete-star-trek.json', 'utf8'));
const raw = fs.readFileSync('audit/output/fiction-audit.csv', 'utf8').replace(/^\uFEFF/, '');

function parse(t) {
  const rows = [];
  let row = [];
  let f = '';
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') {
        if (t[i + 1] === '"') { f += '"'; i++; } else q = false;
      } else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows;
}

const t = parse(raw);
const h = t[0];
const ix = Object.fromEntries(h.map((x, i) => [x, i]));
const un = t.slice(1).filter((r) => r[ix.work] === '星际迷航' && r[ix.status] === 'unresolved');
const keys = un.map((r) => `${r[ix.body_id]}/${r[ix.field]}`);
const res = d.resolutions.map((r) => `${r.body_id}/${r.field}`);
console.log('csv unresolved rows:', keys);
console.log('resolutions:', res);
console.log('all covered:', keys.every((k) => res.includes(k)), 'extras:', res.filter((k) => !keys.includes(k)));

const missCsv = fs.readFileSync('audit/output/fiction-missing-bodies.csv', 'utf8').replace(/^\uFEFF/, '');
const mt = parse(missCsv);
const mh = mt[0];
const mi = Object.fromEntries(mh.map((x, i) => [x, i]));
const miss = mt.slice(1).filter((r) => r[mi.work] === '星际迷航').map((r) => r[mi.suggested_id]);
const ids = d.additions.map((a) => a.suggested_id);
console.log('missing-bodies rows:', miss.length);
console.log('covered by additions:', miss.filter((m) => ids.includes(m)));
console.log('not covered:', miss.filter((m) => !ids.includes(m)));
console.log('extra additions:', ids.filter((m) => !miss.includes(m)));
