import fs from 'node:fs';
const pages = ['Sol','Sol System','Terra','Luna','Mars','Jupiter','Saturn','Titan',
 'Cadia','Cadian System','Klaisus',
 'Fenris','Fenris System','Valdrmani',
 'Baal','Baal Prime','Baal Secundus','Baal System',
 'Macragge','Ultramar','Talasa Prime',
 'Armageddon','Armageddon Prime','Armageddon Secundus','Armageddon System',
 'Prospero','Prospero System',
 'Nostramo','Nostramo System','Night Lords'];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const out = {};
for (const p of pages) {
  const u = `https://warhammer40k.fandom.com/api.php?action=parse&page=${encodeURIComponent(p)}&format=json&prop=wikitext&section=0`;
  try {
    const r = await fetch(u, { headers: { 'User-Agent': UA } });
    const j = await r.json();
    if (j.error) { out[p] = { status: r.status, error: j.error.code }; console.log('ERR', p, j.error.code); continue; }
    const wt = j.parse.wikitext['*'];
    fs.writeFileSync(`audit/raw/wh40k/${p.replaceAll(' ', '_')}.wt`, wt, 'utf8');
    out[p] = { status: r.status, title: j.parse.title, len: wt.length };
    console.log('OK', p, wt.length);
  } catch (e) { out[p] = { status: 0, error: e.message }; console.log('FAIL', p, e.message); }
  await new Promise(r => setTimeout(r, 350));
}
fs.writeFileSync('audit/raw/wh40k/index.json', JSON.stringify(out, null, 2), 'utf8');
