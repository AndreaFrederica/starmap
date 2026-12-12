import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
let lines = fs.readFileSync(p, 'utf8').split('\n');
const typeStart = lines.findIndex((l) => l.startsWith('type HygTuple'));
const typeEnd = lines.findIndex((l, i) => i > typeStart && l.trim() === '];');
if (typeStart >= 0 && typeEnd > typeStart) lines.splice(typeStart, typeEnd - typeStart + 1);
let text = lines.join('\n');
const start = text.indexOf('    const json = JSON.parse(rawText) as');
const end = text.indexOf('    // Merge 51,800+', start);
if (start < 0 || end < 0) throw new Error(`markers ${start} ${end}`);
text = text.slice(0, start) + `    const realHyg = parseHygCatalog(JSON.parse(rawText) as HygCatalogFile);\n\n` + text.slice(end);
text = text.replace("import { MULTIPLE_STAR_NAMES } from '@/data/multipleStars';\n", '');
text = text.replace('  bvToHexColor,\n', '');
text = text.replace("import type { computeNBodyManeuverRoute } from '@/planning/nbody';", "import type { computeNBodyManeuverRoute } from '@/planning/nbody';\nimport { parseHygCatalog, type HygCatalogFile } from '@/data/hygCatalog';");
fs.writeFileSync(p, text);
console.log('moved hyg block', start, end);

