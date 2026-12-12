import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
let text = fs.readFileSync(p, 'utf8');
const start = text.indexOf('    <!-- Map context menu shared by celestial bodies and spacecraft -->');
const end = text.indexOf('    <q-dialog v-model="layersOpen">');
if (start < 0 || end < 0) throw new Error(`markers ${start} ${end}`);
const component = `    <MapContextMenu
      v-if="contextMenu"
      ref="contextMenuElement"
      :menu="contextMenu"
      :spacecraft-title="contextMenu.body?.zh ?? (activeRoute?.historical ? activeRoute.title : activeRoute?.ship.zh ?? '航天器')"
      :is-navigating="isNavigating"
      :can-add-waypoint="canAddWaypoint"
      :is-last-route-stop="isLastRouteStop"
      :is-favorite="isFavorite"
      :category-label="categoryLabel"
      :format-distance-ly="formatDistanceLy"
      :frame-shortcut="contextFrameShortcut"
      @close="contextMenu = null"
      @focus-spacecraft="ctxFocusSpacecraft"
      @cockpit="ctxCockpitView"
      @route="ctxShowRoute"
      @focus="ctxFocus"
      @set-dest="ctxSetDest"
      @set-origin="ctxSetOrigin"
      @waypoint="(body) => pickSearchEndpoint('waypoint', body)"
      @inspect="ctxInspectOrbit"
      @frame-origin="ctxSetFrameOrigin"
      @toggle-favorite="ctxToggleFavorite"
      @switch-frame="ctxSwitchFrame"
    />

`;
text = text.slice(0, start) + component + text.slice(end);
fs.writeFileSync(p, text);
console.log('replaced context menu', start, end);
