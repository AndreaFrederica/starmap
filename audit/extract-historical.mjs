import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
let lines = fs.readFileSync(p, 'utf8').split('\n');
const stateStart = lines.findIndex((l) => l.startsWith('const historicalMission = shallowRef'));
const clockLine = lines.findIndex((l) => l.startsWith('let simClockRaf'));
const call = `const {
  mission: historicalMission, route: historicalRoute, centers: missionCenters,
  pending: historicalPending, error: historicalError, isCloudMission,
  progress: historicalProgress, select: selectHistoricalMission, clear: clearHistoricalMission,
  showOverview: showMissionOverview, showSaturnTour,
  jumpToEvent: jumpToMissionEvent, seek: seekHistoricalMission,
} = useHistoricalMission({
  solarBodies, simEpochMs, referenceFrame, customFrameOriginId,
  applyCalendarEpoch: (epochMs) => applyCalendarEpoch(epochMs),
  setSimulationEpoch: (epochMs) => setSimulationEpoch(epochMs),
  focusRoute: () => mapRef.value?.focusCameraOnRoute(),
  focusHistorical: (posLy, distanceLy, bodyId) => mapRef.value?.focusHistoricalPosition(posLy, distanceLy, bodyId),
});`.split('\n');
lines = [...lines.slice(0, stateStart), ...call, ...lines.slice(clockLine)];
const fnStart = lines.findIndex((l) => l.startsWith('async function selectHistoricalMission'));
const fnEnd = lines.findIndex((l, i) => i > fnStart && l.startsWith('// Search State'));
if (fnStart < 0 || fnEnd < 0) throw new Error(`fn markers ${fnStart} ${fnEnd}`);
lines = [...lines.slice(0, fnStart), ...lines.slice(fnEnd)];
let text = lines.join('\n');
text = text.replace("import { useMapContextMenu } from '@/composables/useMapContextMenu';", "import { useMapContextMenu } from '@/composables/useMapContextMenu';\nimport { useHistoricalMission } from '@/composables/useHistoricalMission';");
fs.writeFileSync(p, text);
console.log('historical moved', stateStart, clockLine, fnStart, fnEnd);
