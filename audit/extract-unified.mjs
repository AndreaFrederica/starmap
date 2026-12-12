import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
const lines = fs.readFileSync(p, 'utf8').split('\n');
const start = lines.findIndex((l) => l.startsWith('onMounted(async () => {'));
const end = lines.findIndex((l, i) => i > start && l.trim() === '});');
if (start < 0 || end < 0) throw new Error(`markers ${start} ${end}`);
const block = `onMounted(async () => {
  try {
    updateBootSplash(22, '正在加载 54,000+ 真实 HYG 星表数据...');
    const catalog = await loadUnifiedCatalog({
      solarBodies: solarBodies.value,
      deepSpaceBodies: deepSpaceBodies.value,
      epoch: new Date(simEpochMs.value),
      onProgress: (pct, message) => updateBootSplash(pct, message),
    });
    updateBootSplash(92, '正在初始化 3D 场景与太阳系历表...');
    hygStars.value = catalog.hygStars;
    exoplanetBodies.value = catalog.exoplanetBodies;
    galaxies.value = catalog.galaxies;
    exoHostLookup = new Map(catalog.hostPool.map((body) => [body.id, body]));
    applyRouteFromUrl();
    setTimeout(() => {
      mapRef.value?.focusCameraOnRoute();
      dismissBootSplash();
    }, 140);
  } catch (err) {
    console.error('Failed to load star catalog:', err);
    dismissBootSplash();
  } finally {
    loadingStars.value = false;
  }
});`.split('\n');
const out = [...lines.slice(0, start), ...block, ...lines.slice(end + 1)];
let text = out.join('\n');
for (const line of [
  "import { parseHygCatalog, type HygCatalogFile } from '@/data/hygCatalog';\n",
  "import { FAMOUS_GALACTIC_STARS, generateMilkyWaySectorStars } from '@/data/galacticStars';\n",
  "import { loadGalaxyCatalog } from '@/data/galaxies';\n",
]) text = text.replace(line, '');
text = text.replace("import { buildExoplanetBodies, updateExoplanetBodiesAtMs } from '@/data/exoplanets';", "import { updateExoplanetBodiesAtMs } from '@/data/exoplanets';\nimport { loadUnifiedCatalog } from '@/data/unifiedCatalog';");
fs.writeFileSync(p, text);
console.log('onMounted replaced', start, end);

