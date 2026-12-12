import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
const lines = fs.readFileSync(p, 'utf8').split('\n');
const start = lines.findIndex((l) => l.startsWith('async function loadCloudEntry'));
const end = lines.findIndex((l, i) => i > start && l.startsWith('const selectedFictionReferences'));
if (start < 0 || end < 0) throw new Error(`markers ${start} ${end}`);
const block = `async function loadCloudEntry(entry: CloudEntry) {
  await loadCloudCatalogEntry(entry, {
    entries: cloudEntries, bodies: cloudBodies, error: cloudLoadError, editorOpen: cloudEditorOpen,
    version: cloudLoadVersion, bodiesById, selectedBody, historicalMission, clearHistoricalMission,
    isNavigating, stopNavigation, waypoints, showWormholes, setAsOrigin, setAsDest,
    propulsionMode, referenceFrame, simEpochMs, applyCalendarEpoch, applyRouteFromUrl,
    nbodyParkingAltKm, nbodyBurnPhaseDeg, nbodyHorizonDays, nbodyToleranceLog, nbodyStepLog,
    maneuverNodes, activeManeuverNodeId, nextNodeUid: () => nextNodeUid++,
    openSearchPlace,
    loadEphemeris: (cloudEntry, draft) => {
      const origin = bodiesById.value.get(draft.fromId)!;
      const destination = bodiesById.value.get(draft.toId)!;
      const mission = {
        id: cloudEntry.id, name: draft.title, summary: draft.note, destination: destination.id,
        shipId: selectedShip.value.id, events: [],
      };
      historicalMission.value = mission;
      historicalRoute.value = buildEphemerisRoute(mission, origin, destination, selectedShip.value, draft);
    },
    nextTick,
    focusRoute: () => mapRef.value?.focusCameraOnRoute(),
  });
}

async function previewCloudEntry(draft: CatalogDraft) {
  await loadCloudEntry({ id: 'preview-cloud', author: communityAccount.value?.username ?? '', mine: false, updatedAt: Date.now(), draft });
}

`.split('\n');
const out = [...lines.slice(0, start), ...block, ...lines.slice(end)];
let text = out.join('\n');
text = text.replace('let cloudLoadVersion = 0;', 'const cloudLoadVersion = { value: 0 };');
text = text.replace("import { fetchCloudEntry } from '@/services/communityApi';", "import { loadCloudCatalogEntry } from '@/data/cloudLoader';");
fs.writeFileSync(p, text);
console.log('cloud loader replaced', start, end);
