import fs from 'node:fs';
const files = fs.readdirSync('audit/raw/wh40k').filter(f => f.endsWith('.wt'));
for (const f of files) {
  const wt = fs.readFileSync('audit/raw/wh40k/' + f, 'utf8');
  const ib = wt.match(/\{\{Planet[\s\S]*?\n\}\}/);
  console.log('\n===== ' + f + ' (' + wt.length + ') =====');
  if (ib) {
    const keep = /^(orbital_radius|gravity|type|system|moons|satellites|satellite|temperature|population|class|spectral|star|suns|distance|radius|diameter|day|year|affiliation|segmentum)/i;
    for (const line of ib[0].split('\n')) {
      const m = line.match(/^\s*\|([^=]+)=(.*)$/);
      if (m && keep.test(m[1].trim())) console.log('  ' + m[1].trim() + ' = ' + m[2].replace(/\[\[|\]\]/g, '').slice(0, 180));
    }
  }
  const plain = wt.replace(/\{\{Quote[\s\S]*?\}\}/g, '').replace(/\{\{Planet[\s\S]*?\n\}\}/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''?/g, '').replace(/\n+/g, ' ').trim();
  console.log('  LEAD: ' + plain.slice(0, 700));
}
