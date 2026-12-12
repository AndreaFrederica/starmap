import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
const lines = fs.readFileSync(p, 'utf8').split('\n');
const start = lines.findIndex((l) => l.startsWith('// KSP-style right-click'));
const end = lines.findIndex((l, i) => i > start && l.startsWith('const { isFavorite, toggleFavorite } = useFavorites();'));
if (start < 0 || end < 0) throw new Error(`markers ${start} ${end}`);
const block = `function setAsCustomFrameOrigin(body: CelestialBody) {
  customFrameOriginId.value = body.id;
  referenceFrame.value = 'body_inertial';
  selectedBody.value = body;
  mapRef.value?.flyToBody(body);
}

const {
  contextMenu, contextMenuElement, contextFrameShortcut,
  onContextBody, onContextSpacecraft, closeMapOverlays,
  ctxFocusSpacecraft, ctxCockpitView, ctxShowRoute, ctxFocus, ctxSetDest, ctxSetOrigin,
  ctxInspectOrbit, ctxSwitchFrame, ctxSetFrameOrigin, ctxToggleFavorite,
} = useMapContextMenu({
  activeRoute, isNavigating, historicalRoute, selectedBody, referenceFrame, cockpitView,
  followShipNav, mobilePlannerOpen, searchOpen, frameMenuOpen, mobileToolsOpen, displayPopoverOpen,
  focusSpacecraft: () => mapRef.value?.focusSpacecraft(),
  focusRoute: () => mapRef.value?.focusCameraOnRoute(),
  flyToBody: (body) => mapRef.value?.flyToBody(body),
  toggleCockpitView,
  setAsDest,
  setAsOrigin,
  setFrameOrigin: (body) => setAsCustomFrameOrigin(body),
  toggleFavorite: (id) => toggleFavorite(id),
  blurSearch: () => searchInput.value?.input?.blur(),
});
`;
const out = [...lines.slice(0, start), ...block.split('\n'), ...lines.slice(end)];
let text = out.join('\n');
text = text.replace(/function ctxToggleFavorite\(\) \{[\s\S]*?\n\}\n/, '');
fs.writeFileSync(p, text);
console.log('context replaced', start, end);
