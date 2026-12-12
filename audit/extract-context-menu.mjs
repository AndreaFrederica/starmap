import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
let text = fs.readFileSync(p, 'utf8');
const start = text.indexOf('// KSP-style right-click context menu state');
const end = text.indexOf('const { isFavorite, toggleFavorite } = useFavorites();');
if (start < 0 || end < 0) throw new Error(`markers ${start} ${end}`);
const replacement = `const {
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

function setAsCustomFrameOrigin(body: CelestialBody) {
  customFrameOriginId.value = body.id;
  referenceFrame.value = 'body_inertial';
  selectedBody.value = body;
  mapRef.value?.flyToBody(body);
}

`;
text = text.slice(0, start) + replacement + text.slice(end);
const toggleStart = text.indexOf('function ctxToggleFavorite() {');
if (toggleStart >= 0) {
  const toggleEnd = text.indexOf('\n}\n', toggleStart) + 3;
  text = text.slice(0, toggleStart) + text.slice(toggleEnd);
}
fs.writeFileSync(p, text);
console.log('context menu moved');
