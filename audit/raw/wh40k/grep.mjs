import fs from 'node:fs';
const clean = (t) => t.replace(/\{\{Quote[\s\S]*?\}\}/g,'').replace(/\[\[File:[^\]]*\]\]/g,'')
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/<ref[^>]*>[\s\S]*?<\/ref>/g,'').replace(/'''?/g,'').replace(/\s+/g,' ');
const [file, pat] = process.argv.slice(2);
const re = new RegExp(pat, 'i');
const t = clean(fs.readFileSync('audit/raw/wh40k/' + file, 'utf8'));
const sents = t.split(/(?<=[.!?])\s+/).filter(s => re.test(s));
console.log('##### ' + file + ' /' + pat + '/ = ' + sents.length);
for (const s of sents.slice(0, 40)) console.log('- ' + s.slice(0, 380));
