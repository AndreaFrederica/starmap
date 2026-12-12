import fs from 'node:fs';
const clean = (t) => t.replace(/\{\{Quote[\s\S]*?\}\}/g,'').replace(/\[\[File:[^\]]*\]\]/g,'')
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/<ref[^>]*>[\s\S]*?<\/ref>/g,'').replace(/'''?/g,'').replace(/\s+/g,' ');
const files = process.argv.slice(2);
const kw = /(moon|satellite|planet|world of the|orbit|star|sun|AU|spectral|class [ABFGKM]|light year|light-year)/i;
for (const f of files) {
  const t = clean(fs.readFileSync('audit/raw/wh40k/' + f, 'utf8'));
  const sents = t.split(/(?<=[.!?])\s+/).filter(s => kw.test(s));
  console.log('\n##### ' + f + '  (' + sents.length + ' matched sents)');
  for (const s of sents.slice(0, 60)) console.log('- ' + s.slice(0, 400));
}
