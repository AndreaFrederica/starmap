import fs from 'node:fs';
const p = 'src/data/exoplanets.ts';
const lines = fs.readFileSync(p, 'utf8').split('\n');
// keep everything before the sci-fi section, and the code after the seed array
const start = lines.findIndex((l) => l.includes('SCI-FI FILM & NOVEL PLANETS'));
const end = lines.findIndex((l, i) => i > start && l.trim() === '];' && lines[i - 1].includes('...SCIFI_PLANET_SEEDS'));
if (start < 0 || end < 0) throw new Error(`markers not found ${start} ${end}`);
const kept = [...lines.slice(0, start), '];', '', ...lines.slice(end + 1)];
let text = kept.join('\n');
text = text.replace(
  `// Fiction bodies now come from src/data/fiction/*.json (via SCIFI_PLANET_SEEDS);
// the inline array keeps the real exoplanets only.
export const EXOPLANET_SEEDS: ExoplanetSeed[] = [
  ...INLINE_SEEDS.filter((seed) => !FICTION_BODY_IDS.has(seed.id)),
  ...SCIFI_PLANET_SEEDS,
];`,
  `// Fiction bodies come from src/data/fiction/*.json (via SCIFI_PLANET_SEEDS);
// this array keeps the real exoplanets only.
export const EXOPLANET_SEEDS: ExoplanetSeed[] = [...INLINE_SEEDS, ...SCIFI_PLANET_SEEDS];`,
);
text = text.replace("import { FICTION_BODY_IDS } from '@/data/fictionData';\n", '');
fs.writeFileSync(p, text);
console.log('removed lines', end - start + 1, 'new lines', text.split('\n').length);
