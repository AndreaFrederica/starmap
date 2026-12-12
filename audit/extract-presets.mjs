import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
const lines = fs.readFileSync(p, 'utf8').split('\n');
const start = lines.findIndex((l) => l.startsWith('interface RoutePreset'));
const end = lines.findIndex((l, i) => i > start && l.trim() === '];');
if (start < 0 || end < 0) throw new Error(`markers ${start} ${end}`);
const block = lines.slice(start, end + 1);
const ts = `import type { PropulsionMode, ReferenceFrameId } from '@/types/astronomy';

export ${block[0]}` + block.slice(1).join('\n').replace('const routePresets: RoutePreset[] = [', 'export const ROUTE_PRESETS: RoutePreset[] = [');
fs.writeFileSync('src/data/routePresets.ts', ts);
const out = [...lines.slice(0, start), ...lines.slice(end + 1)];
let text = out.join('\n');
text = text.replace("import MapToolbar from '@/components/MapToolbar.vue';", "import MapToolbar from '@/components/MapToolbar.vue';\nimport { ROUTE_PRESETS, type RoutePreset } from '@/data/routePresets';");
text = text.replace('const routePresets: RoutePreset[] =', 'const routePresets: RoutePreset[] = ROUTE_PRESETS; //');
fs.writeFileSync(p, text);
console.log('moved presets', start, end);
