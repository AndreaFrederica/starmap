import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
let t = fs.readFileSync(p, 'utf8');
const start = t.indexOf('          <!-- Route Summary Card -->');
const end = t.indexOf('        </template>', start);
if (start < 0 || end < 0) throw new Error(`markers ${start} ${end}`);
const comp = `          <RouteSummaryPanel
            :route="activeRoute"
            :orbit-previews="orbitPreviews"
            :speed-reference-name="speedReferenceName"
            :sublight-burn-mass="sublightBurnMass"
            :nbody-pending="nbodyPending"
            :share-copied="shareCopied"
            :format-duration-sec="formatDurationSec"
            :format-distance-ly="formatDistanceLy"
            :format-delta-v="formatDeltaV"
            :format-speed="formatSpeed"
            :format-mass-tons="formatMassTons"
            @focus-orbit="mapRef?.focusEncounterOrbit"
            @start-navigation="startNavigation"
            @copy-share="copyShareLink"
          />

`;
t = t.slice(0, start) + comp + t.slice(end);
fs.writeFileSync(p, t);
console.log('replaced route summary', start, end);
