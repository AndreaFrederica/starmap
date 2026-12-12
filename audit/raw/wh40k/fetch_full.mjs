import fs from 'node:fs';
const pages = ['Sol System','Terra','Luna','Mars','Jupiter','Saturn (planet)','Titan (moon)','Cadia','Fenris','Fenris System','Baal','Macragge','Armageddon','Prospero','Nostramo','Talasa Prime','Eye of Terror','Cadian Gate'];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
for (const p of pages) {
  const u = `https://warhammer40k.fandom.com/api.php?action=parse&page=${encodeURIComponent(p)}&format=json&prop=wikitext&redirects=1`;
  try {
    const r = await fetch(u, { headers: { 'User-Agent': UA } });
    const j = await r.json();
    if (j.error) { console.log('ERR', p, j.error.code); continue; }
    const wt = j.parse.wikitext['*'];
    const name = p.replaceAll(' ', '_').replace('(','').replace(')','');
    fs.writeFileSync(`audit/raw/wh40k/full_${name}.wt`, wt, 'utf8');
    console.log('OK', p, '->', j.parse.title, wt.length);
  } catch (e) { console.log('FAIL', p, e.message); }
  await new Promise(r => setTimeout(r, 350));
}
