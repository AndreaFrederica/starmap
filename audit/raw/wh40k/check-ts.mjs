const mod = await import('file:///D:/Projects/toys/starmap/audit/tmp/wh40k-check.mjs');
const works = mod.OUT;
console.log('works', works.length, works.map(w => w.title + '/' + w.systems.length).join(', '));
const work = works[0];
let bad = 0;
for (const [id, name, zh, desc, worlds, sky, host] of work.systems) {
  const wIds = new Set(worlds.map(w => w[0]));
  for (const t of worlds) {
    if (t.length < 4 || t.length > 7) { console.log('BAD tuple len', t); bad++; }
    if (t[5] && !wIds.has(t[5])) { console.log('BAD parent', t[0], t[5]); bad++; }
  }
  console.log(` ${id} | worlds=${worlds.length} | sky=${sky ? sky.join(',') : '-'} | host=${host ? host.id : '-'}`);
}
console.log('bad', bad);
const lens = {};
for (const s of work.systems) for (const t of s[4]) lens[t.length] = (lens[t.length] || 0) + 1;
console.log('tuple lengths', JSON.stringify(lens));
