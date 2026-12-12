import fs from 'node:fs';
const p = 'src/pages/index/(index).vue';
let text = fs.readFileSync(p, 'utf8');
const start = text.indexOf('    <div v-if="selectedBody && (!compactLayout || (!mobilePlannerOpen && !searchOpen))" class="inspector-card">');
const comments = text.indexOf('      <!-- Cloudflare D1 Community Comments & Check-In Section -->');
const end = text.indexOf('    <!-- Map context menu', comments);
if (start < 0 || comments < 0 || end < 0) throw new Error(`markers ${start} ${comments} ${end}`);
const open = `    <BodyInspectorCard
      v-if="selectedBody && (!compactLayout || (!mobilePlannerOpen && !searchOpen))"
      :body="selectedBody"
      :likes="selectedBodyLikes"
      :is-favorite="isFavorite"
      :can-add-waypoint="canAddWaypoint"
      :origin-id="originId"
      :dest-id="destId"
      :waypoint-is-last="waypoints.at(-1)?.bodyId === selectedBody.id"
      :multiple-system="selectedMultipleSystem"
      :references="selectedFictionReferences"
      :related-bodies="relatedFictionBodies"
      :fiction-parameter-labels="fictionParameterLabels"
      :category-label="categoryLabel"
      :body-location="bodyLocation"
      :body-mass-label="bodyMassLabel"
      :body-mass-source-label="bodyMassSourceLabel"
      :format-distance-ly="formatDistanceLy"
      :ly-in-km="LY_IN_KM"
      :au-in-ly="AU_IN_LY"
      :frame-short-label="currentFrameShortLabel"
      :frame-coord="selectedFrameCoord"
      @close="selectedBody = null"
      @focus="mapRef?.flyToBody"
      @like="likeSelectedBody"
      @favorite="toggleFavorite"
      @endpoint="pickInspectorEndpoint"
      @open-place="openSearchPlace"
      @focus-system="mapRef?.flyToMultipleStars"
      @open-editor="cloudEditorOpen = true"
      @set-origin="setAsCustomFrameOrigin"
    >
      <template #comments>
`;
const close = `      </template>
    </BodyInspectorCard>`;
const inner = text.slice(comments, end).replace(/\s*<\/div>\s*$/, '');
text = text.slice(0, start) + open + inner + '\n' + close + '\n\n' + text.slice(end);
fs.writeFileSync(p, text);
console.log('replaced inspector', start, comments, end);

