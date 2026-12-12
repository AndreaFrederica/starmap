import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
let t = fs.readFileSync(p, 'utf8');
const start = t.indexOf('    <!-- Right-Edge Vertical Map Toolbar');
const end = t.indexOf('    <!-- Bottom Dynamic Continuous Scale Bar');
if (start < 0 || end < 0) throw new Error(`markers ${start} ${end}`);
const comp = `    <MapToolbar
      :compact-layout="compactLayout"
      :mobile-tools-open="mobileToolsOpen"
      :community-account="communityAccount"
      @toggle-mobile-tools="toggleMobileTools"
      @open="openTool"
      @toggle-view="toggleMapView"
      @zoom="(factor) => mapRef?.zoomByFactor(factor)"
      @center-route="mapRef?.focusCameraOnRoute()"
      @reset-settings="resetSavedSettings"
      @reset-display="resetDisplaySliders"
    />

`;
t = t.slice(0, start) + comp + t.slice(end);
fs.writeFileSync(p, t);
console.log('replaced toolbar', start, end);
