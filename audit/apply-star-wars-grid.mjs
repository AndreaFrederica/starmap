import fs from 'node:fs';

// Canonical Standard Galactic Grid coordinates from Wookieepedia infoboxes.
// Grid is A-Z (west->east) x 1-20 (north->south); the galaxy is ~100,000 ly across.
const PAGES = {
  'tatoo-sw': 'Tatooine',
  'coruscant-system-sw': 'Coruscant',
  'naboo-system-sw': 'Naboo',
  'alderaan-sw-system': 'Alderaan',
  'bespin-sw-system': 'Bespin',
  'hoth-sw-system': 'Hoth',
  'endor-sw-system': 'Endor',
  'yavin-sw-system': 'Yavin Prime',
  'mustafar-sw-system': 'Mustafar',
  'kamino-sw-system': 'Kamino',
  'geonosis-sw-system': 'Geonosis',
  'kashyyyk-sw-system': 'Kashyyyk',
  'utapau-sw-system': 'Utapau',
  'felucia-sw-system': 'Felucia',
  'dathomir-sw-system': 'Dathomir',
  'mandalore-sw-system': 'Mandalore',
  'jakku-sw-system': 'Jakku',
  'exegol-sw-system': 'Exegol',
  'jedha-sw-system': 'Jedha',
  'scarif-sw-system': 'Scarif',
  'corellia-sw-system': 'Corellia',
  'mon-cala-sw-system': 'Mon Cala',
  'kessel-sw-system': 'Kessel',
  'nal-hutta-sw-system': 'Nal Hutta',
  'rishi-sw-system': 'Rishi',
  'cato-neimoidia-sw-system': 'Cato Neimoidia',
  'malastare-sw-system': 'Malastare',
};

const grids = {};
for (const [id, page] of Object.entries(PAGES)) {
  const url = `https://starwars.fandom.com/api.php?action=parse&page=${encodeURIComponent(page)}&format=json&prop=wikitext&section=0`;
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36' } });
    const json = await res.json();
    const text = json?.parse?.wikitext?.['*'] ?? '';
    const line = text.match(/\|coordinates\s*=\s*([^\n]*)/)?.[1] ?? '';
    const m = line.match(/([A-Z])-(\d{1,2})/);
    if (m) grids[id] = `${m[1]}-${m[2]}`;
    else console.warn('no grid', id, page);
  } catch (err) {
    console.warn('fetch failed', id, page, err.message);
  }
  await new Promise((r) => setTimeout(r, 120));
}
console.log(grids);
// Kamino has no published grid; Wild Space near Rishi (S-15), so use that cell
// with a small offset and keep it inside the galaxy disk.
grids['kamino-sw-system'] = 'S-15';

const path = 'src/data/fiction/star-wars.json';
const data = JSON.parse(fs.readFileSync(path, 'utf8'));
const center = (() => {
  const ra = (290 * Math.PI) / 180;
  const dec = (28 * Math.PI) / 180;
  const d = 4_200_000;
  return [d * Math.cos(dec) * Math.cos(ra), d * Math.cos(dec) * Math.sin(ra), d * Math.sin(dec)];
})();
const len = Math.hypot(...center);
const u = center.map((v) => v / len);
let east = [-u[1], u[0], 0];
const el = Math.hypot(...east); east = east.map((v) => v / el);
const north = [
  u[1] * east[2] - u[2] * east[1],
  u[2] * east[0] - u[0] * east[2],
  u[0] * east[1] - u[1] * east[0],
];
for (const system of data.systems) {
  const grid = grids[system.id];
  if (!grid) continue;
  const [letter, rowText] = grid.split('-');
  const col = letter.charCodeAt(0) - 64;
  const row = Number(rowText);
  const x = (col - 13.5) * 3_800;
  const jitterY = system.id === 'kamino-sw-system' ? 3_500 : 0;
  const y = (10.5 - row) * 5_000 + jitterY;
  system.posLy = center.map((v, i) => Math.round(v + east[i] * x + north[i] * y));
  system.distLy = Math.round(Math.hypot(...system.posLy));
  const ra = ((Math.atan2(system.posLy[1], system.posLy[0]) * 180) / Math.PI + 360) % 360;
  const dec = (Math.asin(system.posLy[2] / system.distLy) * 180) / Math.PI;
  system.sky = [Math.round(ra * 10) / 10, Math.round(dec * 10) / 10, system.distLy];
  console.log(system.id, grid, system.distLy);
}
fs.writeFileSync(path, JSON.stringify(data));


