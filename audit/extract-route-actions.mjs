import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
const lines = fs.readFileSync(p, 'utf8').split('\n');
const start = lines.findIndex((l) => l.startsWith('function setAsOrigin'));
const end = lines.findIndex((l, i) => i > start && l.startsWith('function resetSavedSettings'));
if (start < 0 || end < 0) throw new Error(`markers ${start} ${end}`);
const block = `const { findBodyByKey, setAsOrigin, setAsDest, swapOD, onSelectShip, applyPreset } = useRouteActions({
  bodiesById, bodyCatalog, originBody, destBody, waypoints, selectedShip,
  customAccelG, customWarp, customHyperClass, starshipPayloadTons, depotRefuelMode,
  propulsionMode, referenceFrame, simEpochMs, planEpochMs, coastSpeedKmS, showWormholes,
  focusRoute: () => mapRef.value?.focusCameraOnRoute(),
});

`.split('\n');
const out = [...lines.slice(0, start), ...block, ...lines.slice(end)];
let text = out.join('\n');
text = text.replace("import { loadCloudCatalogEntry } from '@/data/cloudLoader';", "import { loadCloudCatalogEntry } from '@/data/cloudLoader';\nimport { useRouteActions } from '@/composables/useRouteActions';");
fs.writeFileSync(p, text);
console.log('route actions replaced', start, end);
