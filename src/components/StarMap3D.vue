<template>
  <div
    ref="containerRef"
    class="star-map-root"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerCancel"
    @pointerleave="onPointerLeave"
    @dblclick="onDoubleClick"
    @wheel.prevent="onWheel"
    @contextmenu.prevent
  >
    <canvas ref="canvasRef" class="star-map-canvas" />

    <!-- Clean Projected Labels & Target Reticle Overlay -->
    <div class="labels-layer">
      <span
        v-for="ring in gridDistanceLabels"
        :key="ring.radius"
        class="grid-distance-label"
        :style="{ left: `${ring.x}px`, top: `${ring.y}px` }"
      >{{ ring.text }}</span>
      <!-- Selected Target Reticle -->
      <div
        v-if="!cockpitActive && selectedReticle && selectedReticle.visible"
        class="target-reticle"
        :style="{ transform: `translate3d(${selectedReticle.x}px, ${selectedReticle.y}px, 0)` }"
      />

      <!-- Route pins share the body-label projection. -->
      <div
        v-for="item in projectedLabels"
        :key="item.id"
        class="map-label"
        :data-map-body="item.id"
        :class="{
          'is-origin': item.isOrigin,
          'is-dest': item.isDest,
          'is-waypoint': item.waypoint !== undefined,
          'is-selected': item.isSelected,
          'is-search-match': item.isSearchMatch,
        }"
        :style="{
          transform: `translate3d(${item.x}px, ${item.y}px, 0)`,
          opacity: item.opacity,
        }"
        @dblclick.stop="flyToBody(item.body)"
      >
        <span v-if="item.isOrigin" class="map-pin origin">起</span>
        <span v-else-if="item.isDest" class="map-pin dest">终</span>
        <span v-else-if="item.waypoint !== undefined" class="map-pin waypoint">{{ item.waypoint }}</span>
        <q-icon v-else-if="item.isSearchMatch" name="place" size="20px" />
        <span v-else-if="item.showDot" class="subpixel-dot" :style="{ backgroundColor: item.color }" />
        <span class="label-text">{{ item.label }}</span>
      </div>

      <!-- Midpoint Flip-and-Burn Marker -->
      <div
        v-if="!cockpitActive && midpointLabel && midpointLabel.visible"
        class="map-label is-midpoint"
        :style="{ transform: `translate3d(${midpointLabel.x}px, ${midpointLabel.y}px, 0)` }"
      >
        <span class="mid-diamond" />
        <span class="label-text">{{ midpointLabel.text }}</span>
      </div>

      <!-- 3D KSP Maneuver Node Markers (Clickable to edit handles!) -->
      <div
        v-for="mn in cockpitActive ? [] : projectedManeuverNodes"
        :key="mn.id"
        class="maneuver-node-pin"
        :data-maneuver-node="mn.id"
        :class="{ active: mn.id === selectedManeuverNodeId }"
        :style="{ transform: `translate3d(${mn.x}px, ${mn.y}px, 0)` }"
      >
        <span class="mn-num">#{{ mn.index }}</span>
        <span class="mn-dv">{{ mn.deltaVKmS.toFixed(2) }} km/s</span>
        <div
          v-if="mn.id === selectedManeuverNodeId && !isNavigating"
          class="mn-handles"
          :style="{ left: `${mn.handleOffsetX}px` }"
        >
          <button
            v-for="axis in maneuverAxes"
            :key="axis.key"
            type="button"
            :class="axis.style"
            :title="`${axis.name} Δv，向右增加，向左减少`"
            :aria-label="`拖动调整${axis.name} Δv`"
            @pointerdown.stop.prevent="startManeuverDrag($event, mn.id, axis.key)"
            @pointermove.stop="moveManeuverDrag"
            @pointerup.stop="finishManeuverDrag"
            @pointercancel.stop="cancelManeuverDrag"
            @lostpointercapture="cancelManeuverDrag"
            @keydown.left.prevent="emit('adjust-maneuver-node', mn.id, axis.key, -0.01)"
            @keydown.right.prevent="emit('adjust-maneuver-node', mn.id, axis.key, 0.01)"
          >{{ axis.name }}</button>
          <span v-if="maneuverDragDelta !== null" class="mn-drag-value">
            {{ maneuverDragDelta > 0 ? '+' : '' }}{{ maneuverDragDelta.toFixed(3) }} km/s
          </span>
        </div>
      </div>

      <!-- Target Capture / Rendezvous Intercept Marker (KSP Closest Approach Style) -->
      <div
        v-if="!cockpitActive && captureMarker && captureMarker.visible"
        class="capture-marker"
        :style="{ transform: `translate3d(${captureMarker.x}px, ${captureMarker.y}px, 0)` }"
      >
        <div class="capture-ring" />
        <div class="capture-tag">
          <span class="capture-badge">捕获</span>
          <span>{{ captureMarker.label }}</span>
        </div>
      </div>

      <!-- Interactive Trajectory Curve Hover Probe & Telemetry Tooltip -->
      <template v-if="!cockpitActive && curveHover && curveHover.visible">
        <div
          class="curve-probe-dot"
          :style="{ transform: `translate3d(${curveHover.x}px, ${curveHover.y}px, 0)` }"
        />
        <div
          class="curve-tooltip"
          :style="{ transform: `translate3d(${curveHover.tipX}px, ${curveHover.tipY}px, 0)` }"
        >
          <div class="ct-head">
            <span class="ct-title">轨道点 · {{ curveHover.pct }}%</span>
            <span class="ct-date">{{ curveHover.dateStr }}</span>
          </div>
          <div class="ct-row">
            <span>飞行时刻</span>
            <strong>T + {{ curveHover.tPlusStr }}</strong>
          </div>
          <div class="ct-row">
            <span>{{ curveHover.speedLabel }}</span>
            <strong class="ct-blue">{{ curveHover.speedStr }}</strong>
          </div>
          <div class="ct-row">
            <span>距 {{ curveHover.destName }}</span>
            <strong>{{ curveHover.distDestStr }}</strong>
          </div>
          <div class="ct-row">
            <span>距太阳</span>
            <strong>{{ curveHover.distSunStr }}</strong>
          </div>
          <div class="ct-coord">
            {{ curveHover.coordStr }}
          </div>
          <div v-if="activeRoute?.mode === 'nbody_maneuver' && !activeRoute.historical" class="ct-hint">
            左键单击曲线可在此处插入新机动节点
          </div>
        </div>
      </template>

      <!-- KSP-Style Patched-Conics Pe / Ap / Flyby Node Markers -->
      <div
        v-for="cm in cockpitActive ? [] : conicMarkers"
        :key="cm.id"
        class="conic-badge"
        :class="`cb-${cm.kind}`"
        :style="{ transform: `translate3d(${cm.x}px, ${cm.y}px, 0)` }"
      >
        <span class="cb-tag">{{ cm.badge }}</span>
        <span class="cb-text">{{ cm.label }}</span>
      </div>

      <!-- Active Spacecraft Marker -->
      <div
        v-if="shipRuler"
        class="ship-frame-ruler"
        :style="{
          width: `${shipRuler.length}px`,
          transform: `translate(${shipRuler.x}px, ${shipRuler.y}px) rotate(${shipRuler.angle}rad)`,
        }"
      />
      <span
        v-if="shipRuler"
        class="ship-frame-ruler-label"
        :style="{ transform: `translate(${shipRuler.labelX}px, ${shipRuler.labelY}px)` }"
      >船系本段余距</span>
      <button
        v-if="shipMarker && shipMarker.visible && !cockpitView"
        class="ship-marker"
        :class="{ 'ship-selected': shipSelected }"
        type="button"
        :aria-label="`聚焦航天器 · ${activeRoute?.historical ? activeRoute.title : activeRoute?.ship.zh ?? ''}`"
        @click.stop="$event.detail === 0 && focusSpacecraft()"
        @keydown.shift.f10.prevent.stop="openSpacecraftMenuFromKeyboard"
        @dblclick.stop
        :style="{ transform: `translate3d(${shipMarker.x}px, ${shipMarker.y}px, 0)` }"
      >
        <span class="ship-arrow" />
        <span v-if="shipSelected" class="ship-label">{{ activeRoute?.historical ? activeRoute.title : activeRoute?.ship.zh }}</span>
      </button>
    </div>

    <!-- Relativistic Aberration / Doppler HUD Overlay -->
    <div
      v-if="isNavigating && relativisticView && effectiveBeta > 0.03"
      class="relativistic-vignette"
      :style="{
        opacity: Math.min(0.85, effectiveBeta * 0.9),
        boxShadow: `inset 0 0 ${Math.round(50 + effectiveBeta * 110)}px rgba(59, 130, 246, ${(0.1 + effectiveBeta * 0.24).toFixed(2)})`,
      }"
    />
    <div v-if="cockpitActive" class="cockpit-reticle" aria-hidden="true">
      <div class="reticle-ring" :style="{ transform: `scale(${Math.max(0.32, 1 - effectiveBeta * 0.65)})` }" />
      <div class="reticle-cross-h" />
      <div class="reticle-cross-v" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type {
  CelestialBody,
  ReferenceFrameId,
  RoutePlan,
  Vec3,
  WormholeLink,
} from '@/types/astronomy';
import {
  AU_IN_LY,
  computeOrbitPositionLy,
  eclipticToEquatorial,
  getSolarBodyPosAtMs,
  isSolarSystemEphemerisBody,
  LY_IN_KM,
  OBLIQUITY_J2000_RAD,
} from '@/data/solarSystem';
import type { BodyCatalog } from '@/data/bodyCatalog';
import { LOCAL_GALAXY_MAX_LY } from '@/data/galaxies';
import { ANDROMEDA_DISK, TRIANGULUM_DISK } from '@/data/galaxyDisks';
import { buildAndromedaStellarModel } from '@/rendering/galaxyModel';
import { aberrationGlsl, CockpitAberration, dopplerColorGlsl } from '@/rendering/relativisticView';
import { bodyOrientationIcrs } from '@/data/bodyOrientation';
import { createStationModel } from '@/rendering/stationModel';
import { talosDetails, talosSurface } from '@/rendering/talos';
import { gateway, solarFields } from '@/rendering/solarFields';
import { formatDistanceLy, formatDurationSec, formatSpeed } from '@/physics/format';
import { sampleRouteAtProgress } from '@/physics/trajectory';
import { missionCenterPosition, type MissionCenters } from '@/data/historicalMissions';
import { transformToFrame, type FrameContext } from '@/physics/frames';
import { computeSafeBoundingSphere, isFinitePosition } from '@/rendering/geometrySafety';
import {
  getAccretionDiskTexture,
  getCrispStarTexture,
  getDeepSpaceSkyboxTexture,
  getPlanetTexture,
  getProceduralExoTexture,
  getSaturnRingTexture,
  getSolarCoronaTexture,
  getStarSurfaceTexture,
  loadRealTexture,
  type StarVisualKind,
} from '@/rendering/textures';

export interface CameraTelemetry {
  camDistLy: number;
  visibleMeshes: number;
  culledMeshes: number;
  visibleStars: number;
}

const props = defineProps<{
  missionCenters: MissionCenters;
  catalog: BodyCatalog;
  wormholes: WormholeLink[];
  referenceFrame: ReferenceFrameId;
  customFrameOriginId: string;
  viewMode: '3d' | '2d';
  starSizeScale: number;
  starBrightnessGain: number;
  starBrightnessBoost: boolean;
  planetScaleBoost: number;
  hdrEnabled: boolean;
  hdrBloomEnabled: boolean;
  hdrBloomStrength: number;
  ringBrightness: number;
  origin: CelestialBody | null;
  destination: CelestialBody | null;
  selectedBody: CelestialBody | null;
  activeRoute: RoutePlan | null;
  showGrid: boolean;
  showWormholes: boolean;
  showOrbits: boolean;
  showLabels: boolean;
  showRouteEndpoints: boolean;
  showSolarModels: boolean;
  showStarField: boolean;
  showGalaxyLayer: boolean;
  showObservationImages: boolean;
  showSkyBackground: boolean;
  searchMatches: CelestialBody[];
  searchTargetId: string | null;
  flightProgress: number;
  isNavigating: boolean;
  relativisticView: boolean;
  cockpitView: boolean;
  followShipNav: boolean;
  liveBeta: number;
  shipFrameRuler: { from: Vec3; to: Vec3; epochMs: number } | null;
  simEpochMs: number;
  navLaunchEpochMs: number;
  selectedManeuverNodeId?: string | null;
  parkingAltKm?: number;
  burnPhaseDeg?: number;
}>();

const emit = defineEmits<{
  (e: 'select-body', body: CelestialBody): void;
  (e: 'context-body', payload: { body: CelestialBody; x: number; y: number; touch: boolean }): void;
  (e: 'context-spacecraft', payload: { x: number; y: number; touch: boolean }): void;
  (e: 'select-maneuver-node', nodeId: string): void;
  (e: 'add-maneuver-at-days', tDays: number): void;
  (e: 'adjust-maneuver-node', id: string, axis: ManeuverAxis, amount: number): void;
  (e: 'camera-telemetry', data: CameraTelemetry): void;
  (e: 'pan-camera'): void;
}>();

type ManeuverAxis = 'progradeKmS' | 'normalKmS' | 'radialKmS';
const maneuverAxes = [
  { key: 'progradeKmS', name: '顺行', style: 'mn-prograde' },
  { key: 'normalKmS', name: '法向', style: 'mn-normal' },
  { key: 'radialKmS', name: '径向', style: 'mn-radial' },
] as const;
const maneuverDragDelta = ref<number | null>(null);
let maneuverDrag: {
  id: string;
  axis: ManeuverAxis;
  pointer: number;
  x: number;
  sensitivity: number;
} | null = null;

function startManeuverDrag(event: PointerEvent, id: string, axis: ManeuverAxis) {
  if (event.button !== 0 || maneuverDrag) return;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  maneuverDrag = { id, axis, pointer: event.pointerId, x: event.clientX, sensitivity: event.shiftKey ? 0.001 : 0.01 };
  maneuverDragDelta.value = 0;
}

function moveManeuverDrag(event: PointerEvent) {
  if (!maneuverDrag || maneuverDrag.pointer !== event.pointerId) return;
  maneuverDragDelta.value = (event.clientX - maneuverDrag.x) * maneuverDrag.sensitivity;
}

function finishManeuverDrag(event: PointerEvent) {
  if (!maneuverDrag || maneuverDrag.pointer !== event.pointerId) return;
  moveManeuverDrag(event);
  const { id, axis } = maneuverDrag;
  const delta = maneuverDragDelta.value ?? 0;
  cancelManeuverDrag(event);
  if (Math.abs(delta) >= 0.001) emit('adjust-maneuver-node', id, axis, delta);
}

function cancelManeuverDrag(event: PointerEvent) {
  if (maneuverDrag?.pointer !== event.pointerId) return;
  maneuverDrag = null;
  maneuverDragDelta.value = null;
}

interface ProjectedLabel {
  id: string;
  label: string;
  color: string;
  x: number;
  y: number;
  opacity: number;
  isOrigin: boolean;
  isDest: boolean;
  waypoint?: number;
  isSelected: boolean;
  isSearchMatch: boolean;
  showDot: boolean;
  body: CelestialBody;
}

const containerRef = ref<HTMLDivElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const projectedLabels = ref<ProjectedLabel[]>([]);
const routeWaypoints = computed(() => {
  const route = props.activeRoute;
  const stops = new Map<string, { body: CelestialBody; index: number }>();
  if (!props.showRouteEndpoints || !route || route.historical) return stops;
  const bodies = route.autoWaypoints ?? route.legs?.slice(0, -1).map(leg => leg.destination) ?? [];
  for (const [index, body] of bodies.entries()) stops.set(body.id, { body, index: index + 1 });
  return stops;
});
const gridDistanceLabels = ref<Array<{ radius: number; text: string; x: number; y: number }>>([]);
const selectedReticle = ref<{ visible: boolean; x: number; y: number } | null>(null);
const midpointLabel = ref<{ visible: boolean; x: number; y: number; text: string } | null>(null);
const shipMarker = ref<{ visible: boolean; x: number; y: number } | null>(null);
const shipRuler = ref<{ x: number; y: number; length: number; angle: number; labelX: number; labelY: number } | null>(null);
const SPACECRAFT_PICK_RADIUS_PX = 24;
const shipSelected = ref(false);
const conicMarkers = ref<
  Array<{ id: string; kind: 'pe' | 'ap' | 'flyby' | 'dep'; badge: string; label: string; x: number; y: number }>
>([]);
const captureMarker = ref<{ visible: boolean; x: number; y: number; label: string } | null>(null);
const projectedManeuverNodes = ref<
  Array<{ id: string; index: number; deltaVKmS: number; x: number; y: number; handleOffsetX: number }>
>([]);

interface CurveHoverInfo {
  visible: boolean;
  x: number;
  y: number;
  tipX: number;
  tipY: number;
  tDays: number;
  pct: string;
  tPlusStr: string;
  dateStr: string;
  speedStr: string;
  speedLabel: string;
  destName: string;
  distDestStr: string;
  distSunStr: string;
  coordStr: string;
}
const curveHover = ref<CurveHoverInfo | null>(null);
let hoverMouse: { x: number; y: number } | null = null;

// Effective relativistic beta
const effectiveBeta = computed(() => {
  if (!props.isNavigating || !props.relativisticView || !props.cockpitView) return 0;
  return props.liveBeta >= 0 && props.liveBeta < 1 ? props.liveBeta : 0;
});
// Keep the visual aberration finite at extreme demo speeds. Route metrics and
// the displayed Lorentz factor continue to use the physical beta.
const visualAberrationBeta = computed(() => Math.min(effectiveBeta.value, 0.985));
const cockpitActive = computed(() => props.isNavigating && props.cockpitView);

// ==================== FLOAT64 FLOATING-ORIGIN CAMERA STATE ====================
// Stored in active-frame light-years for exact 15-order-of-magnitude zoom precision!
const CAM_DIST_MIN_LY = 0.1 / LY_IN_KM;
const CAM_DIST_MAX_LY = 1.5e9; // Covers the OpenNGC distance range.
const LOCAL_GALAXY_LAYER_MIN_DIST_LY = 150_000;
const DISTANT_GALAXY_LAYER_MIN_DIST_LY = 8_000_000;
const CAM_SCENE_RADIUS = 100; // Camera always sits at r=100 in Three.js float32 world!

let targetIcrsLy: Vec3 = [0, 0, 0]; // Frame-invariant ICRS J2000 target (ly)!
let desiredTargetIcrsLy: Vec3 = [0, 0, 0];
let targetFrameLy: Vec3 = [0, 0, 0]; // Derived each frame from targetIcrsLy in active Reference Frame
let lockedBody: CelestialBody | null = null; // Real-time orbital tracking lock when focused on a body!
let lockSettled = false;
let camDistLy = 18; // Default 18 ly
let desiredCamDistLy = 18;
let yaw = 0.72;
let desiredYaw = 0.72;
let pitch = 0.42;
let desiredPitch = 0.42;

let starBufferDirty = true;
let starsUseFramePositions = false;
let lastTelemetryTime = 0;

// Pointer drag & multi-touch pinch-to-zoom state
let isDragging = false;
let panModifier = false;
let pointerDown = { x: 0, y: 0 };
let pointerLast = { x: 0, y: 0 };
const activeTouches = new Map<number, { x: number; y: number }>();
let lastPinchDist = 0;
let pressedPointer: number | null = null;
let pressedBody: CelestialBody | undefined;
let pressedSpacecraft = false;
let pressedNode: string | undefined;
let movedPointer = false;
let suppressClick = false;
let longPressTimer: ReturnType<typeof setTimeout> | undefined;

// Three.js objects
let renderer: THREE.WebGLRenderer | null = null;
let composer: EffectComposer | null = null;
let bloomPass: UnrealBloomPass | null = null;
let lastBloomPipelineState: boolean | null = null;
let reducedBloomResolution = false;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let animFrameId = 0;
let clock = new THREE.Clock();

const frustum = new THREE.Frustum();
const projScreenMatrix = new THREE.Matrix4();

// Skybox
let skyboxMesh: THREE.Mesh | null = null;

// Lights
let sunLight: THREE.PointLight | null = null;
let localStarLight: THREE.PointLight | null = null;

// On-demand procedural 3D models for non-Solar bodies (exoplanets, sci-fi planets, stars, black holes)
interface DynamicBodyRenderEntry {
  group: THREE.Group;
  sphere: THREE.Mesh;
  radiusKm: number;
  hdrBaseIntensity?: number;
  corona?: THREE.Sprite;
  coronaBaseColor?: THREE.Color;
  disk?: THREE.Mesh;
}
const dynamicBodiesGroup = new THREE.Group();
const dynamicBodyModels = new Map<string, DynamicBodyRenderEntry>();

// Starfield reusable GPU buffers
let starPoints: THREE.Points | null = null;
let starPositionsAttr: THREE.BufferAttribute | null = null;
let starfieldMat: THREE.ShaderMaterial | null = null;
let starFrameCache: Vec3[] = []; // Cached stars in active reference frame (ly)
const cockpitAberration = new CockpitAberration();

// Solar System true 1:1 meshes
interface PlanetRenderNode {
  body: CelestialBody;
  radiusKm: number;
  group: THREE.Group;
  sphere: THREE.Mesh;
  clouds?: THREE.Mesh;
  ring?: THREE.Mesh;
  corona?: THREE.Sprite;
  orbitLine?: THREE.Line;
  orbitPointsLy?: Vec3[];
}
const planetNodes: PlanetRenderNode[] = [];
const solarRootGroup = new THREE.Group();
const orbitsGroup = new THREE.Group();

// Milky Way & Andromeda 3D particle clouds (distance-culled!)
let milkyWayPoints: THREE.Points | null = null;
let milkyWayMat: THREE.PointsMaterial | null = null;

const galaxyCloudGroup = new THREE.Group();
const andromedaDiskBasis = new THREE.Matrix4();
const galaxyClouds: Array<{
  id: string;
  center: Vec3;
  radiusLy: number;
  basis?: THREE.Matrix4;
  points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
}> = [];
const galaxyBasis = new THREE.Matrix4();
const galaxyPosition = new THREE.Vector3();
const galaxyViewDirection = new THREE.Vector3();
const galaxyDiskNormal = new THREE.Vector3();
let catalogGalaxyPoints: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> | undefined;
const localGalaxyCount = computed(() => props.catalog.galaxies.filter((body) => body.distLy <= LOCAL_GALAXY_MAX_LY).length);
const distantGalaxyLabels = computed(() => props.catalog.galaxies.slice(localGalaxyCount.value)
  .filter((body) => body.distLy <= 350_000_000)
  .filter((_, index) => index % 11 === 0)
  .slice(0, 90));

// Dynamic grid, wormholes, route, selected-body Principia orbit
const gridGroup = new THREE.Group();
const ringMaterial = new THREE.LineBasicMaterial({
  color: '#91b6de',
  transparent: true,
  depthWrite: false,
});
const GRID_RING_RADII = [1, 2, 5, 10];
const wormholeGroup = new THREE.Group();
const fields = solarFields();
const gates = new Map<string, { body: CelestialBody; model: THREE.Group; slot: number }>();
const gateGroup = new THREE.Group();
function clearGates() {
  gateGroup.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) obj.dispose();
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });
  gateGroup.clear();
  gates.clear();
}
const routeGroup = new THREE.Group();
const messierTextures = new Map<string, THREE.Texture>();
let andromedaImage: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
let activeRouteLine: THREE.Line | null = null;
let activeRouteCurvePtsLy: Vec3[] = [];
let activeRoutePointTimesSec: number[] = [];
let selectedOrbitLine: THREE.Line | null = null;
const SELECTED_ORBIT_SAMPLES = 180;
let parkingOrbitLine: THREE.Line | null = null;
const PARKING_ORBIT_SAMPLES = 96;
// KSP-style Patched Conics local lines (Departure Parking + Escape Hyperbola, Arrival Capture + Approach/Flyby Hyperbola)
const CONIC_ELLIPSE_SAMPLES = 96;
const CONIC_HYPER_SAMPLES = 80;
let depOrbitLine: THREE.Line | null = null;
let depHyperbolaLine: THREE.Line | null = null;
let arrOrbitLine: THREE.Line | null = null;
let arrHyperbolaLine: THREE.Line | null = null;
const waypointOrbitLines: THREE.Line[] = [];
let activeConicPeApPoints: Array<{
  id: string;
  kind: 'pe' | 'ap' | 'flyby' | 'dep';
  badge: string;
  label: string;
  posLy: Vec3;
  epochMs: number;
}> = [];
const exoOrbitsGroup = new THREE.Group();
const exoOrbitLines = new Map<string, THREE.Line>();
const exoOrbitRelCache = new Map<string, Vec3[]>();
const galacticOrbitsGroup = new THREE.Group();
const galacticOrbitLines = new Map<string, THREE.Line>();
// Cached frame context
let renderContext: FrameContext | undefined;
function getFrameContext(timeMsOverride?: number): FrameContext {
  if (renderContext && (timeMsOverride === undefined || timeMsOverride === renderContext.timeMs)) return renderContext;
  const tMs = timeMsOverride ?? props.simEpochMs;
  const earthPosLy = getSolarBodyPosAtMs('earth', tMs);
  let shipPosLy: Vec3 | undefined;
  let routeDirUnit: Vec3 | undefined;

  if (props.activeRoute && props.activeRoute.pointsLy.length >= 2) {
    const pts = props.activeRoute.pointsLy;
    const idx = Math.min(pts.length - 1, Math.floor(props.flightProgress * (pts.length - 1)));
    shipPosLy = pts[idx];
    const o = props.activeRoute.origin.posLy;
    const d = props.activeRoute.destination.posLy;
    routeDirUnit = [d[0] - o[0], d[1] - o[1], d[2] - o[2]];
  } else if (props.origin) {
    shipPosLy = props.origin.posLy;
  }
  const customBody = props.customFrameOriginId
    ? props.catalog.byId.get(props.customFrameOriginId)
    : undefined;
  return {
    earthPosLy,
    timeMs: tMs,
    shipPosLy,
    routeDirUnit,
    customOriginId: props.customFrameOriginId,
    customOriginPosLy: customBody?.posLy,
    customOriginAtEpochLy: props.referenceFrame === 'body_inertial'
      ? missionCenterPosition(props.missionCenters, props.customFrameOriginId, tMs)
      : undefined,
  };
}

/**
 * Convert active-frame light-years -> Three.js float32 scene position relative to targetFrameLy.
 * Mapping: Frame [X, Y, Z] (+Z north) -> Three.js (X, Z, -Y) (+Y up).
 */
function frameLyToScene(f: Vec3, unitLy: number, out = new THREE.Vector3()): THREE.Vector3 {
  const dx = (f[0] - targetFrameLy[0]) / unitLy;
  const dy = (f[1] - targetFrameLy[1]) / unitLy;
  const dz = (f[2] - targetFrameLy[2]) / unitLy;
  return out.set(dx, dz, -dy);
}

function icrsToFrameLy(posLy: Vec3, timeMsOverride?: number): Vec3 {
  return transformToFrame(posLy, props.referenceFrame, getFrameContext(timeMsOverride));
}

function updateMissionBodyOrbit(line: THREE.Line, body: CelestialBody, unitLy: number): boolean {
  const samples = props.missionCenters[body.id];
  const epoch = props.simEpochMs;
  const orbit = body.orbit;
  const current = missionCenterPosition(props.missionCenters, body.id, epoch);
  if (!orbit || !samples || !current) return false;
  if (props.referenceFrame === 'body_inertial' && props.customFrameOriginId === body.id) {
    line.visible = false;
    return true;
  }
  const parent = missionCenterPosition(props.missionCenters, orbit.parentId, epoch);
  const windowMs = orbit.periodYears * 365.25 * 86400 * 1000 * 0.5;
  const start = Math.max(samples[0]![0] * 1000, epoch - windowMs);
  const end = Math.min(samples.at(-1)![0] * 1000, epoch + windowMs);
  const attribute = line.geometry.attributes.position as THREE.BufferAttribute;
  const pivot = Math.floor(attribute.count / 2);
  const scenePoint = new THREE.Vector3();
  for (let i = 0; i < attribute.count; i++) {
    const time = i <= pivot
      ? start + (epoch - start) * (i / pivot)
      : epoch + (end - epoch) * ((i - pivot) / (attribute.count - 1 - pivot));
    const position = missionCenterPosition(props.missionCenters, body.id, time) ?? current;
    const sampledParent = parent && missionCenterPosition(props.missionCenters, orbit.parentId, time);
    const anchoredPosition: Vec3 = parent && sampledParent ? [
      position[0] - sampledParent[0] + parent[0],
      position[1] - sampledParent[1] + parent[1],
      position[2] - sampledParent[2] + parent[2],
    ] : position;
    icrsToScene(anchoredPosition, unitLy, scenePoint);
    attribute.setXYZ(i, isFinitePosition(scenePoint.x, scenePoint.y, scenePoint.z) ? scenePoint.x : 0,
      isFinitePosition(scenePoint.x, scenePoint.y, scenePoint.z) ? scenePoint.y : 0,
      isFinitePosition(scenePoint.x, scenePoint.y, scenePoint.z) ? scenePoint.z : 0);
  }
  line.visible = true;
  attribute.needsUpdate = true;
  computeSafeBoundingSphere(line.geometry, 'mission orbit');
  return true;
}

function icrsToScene(
  posLy: Vec3,
  unitLy: number,
  out = new THREE.Vector3(),
  timeMsOverride?: number,
): THREE.Vector3 {
  return frameLyToScene(icrsToFrameLy(posLy, timeMsOverride), unitLy, out);
}

// ==================== POINTER, TOUCH PINCH & CONTINUOUS WHEEL CONTROLS ====================
function cancelLongPress() {
  clearTimeout(longPressTimer);
}

function clearMapDrag() {
  cancelLongPress();
  pressedPointer = null;
  isDragging = false;
}

function panCamera(dx: number, dy: number) {
  const height = containerRef.value?.clientHeight;
  if (!camera || !height) return;

  if (lockedBody || shipSelected.value || props.followShipNav) {
    desiredTargetIcrsLy = [...targetIcrsLy];
    lockedBody = null;
    lockSettled = false;
    shipSelected.value = false;
    if (props.followShipNav) emit('pan-camera');
  }

  const lyPerPixel = (2 * camDistLy * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / height;
  const moveFrame = new THREE.Vector3(-dx * lyPerPixel, dy * lyPerPixel, 0);
  if (props.viewMode === '3d') {
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const moveScene = right.multiplyScalar(moveFrame.x).addScaledVector(up, moveFrame.y);
    moveFrame.set(moveScene.x, -moveScene.z, moveScene.y);
  }

  // Recover the frame's linear basis by subtracting its translated origin.
  const frame = props.referenceFrame;
  const ctx = getFrameContext();
  const origin = new THREE.Vector3(...transformToFrame([0, 0, 0], frame, ctx));
  const x = new THREE.Vector3(...transformToFrame([1, 0, 0], frame, ctx)).sub(origin);
  const y = new THREE.Vector3(...transformToFrame([0, 1, 0], frame, ctx)).sub(origin);
  const z = new THREE.Vector3(...transformToFrame([0, 0, 1], frame, ctx)).sub(origin);
  const inverse = new THREE.Matrix3().set(x.x, y.x, z.x, x.y, y.y, z.y, x.z, y.z, z.z).invert();
  moveFrame.applyMatrix3(inverse);
  desiredTargetIcrsLy = [
    desiredTargetIcrsLy[0] + moveFrame.x,
    desiredTargetIcrsLy[1] + moveFrame.y,
    desiredTargetIcrsLy[2] + moveFrame.z,
  ];
}

function isNearSpacecraft(point: { x: number; y: number }): boolean {
  const marker = shipMarker.value;
  return Boolean(
    !props.cockpitView &&
    marker?.visible &&
    Math.hypot(point.x - marker.x, point.y - marker.y) <= SPACECRAFT_PICK_RADIUS_PX,
  );
}

function isSpacecraftPointer(e: MouseEvent): boolean {
  const rect = containerRef.value?.getBoundingClientRect();
  return rect !== undefined && isNearSpacecraft({ x: e.clientX - rect.left, y: e.clientY - rect.top });
}

function openSpacecraftMenuFromKeyboard(e: KeyboardEvent) {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  emit('context-spacecraft', { x: rect.right, y: rect.bottom, touch: false });
}

function onPointerDown(e: PointerEvent) {
  if (e.button !== 0 && e.button !== 2) return;
  const touch = e.pointerType === 'touch';
  suppressClick = false;
  if (touch) {
    containerRef.value?.setPointerCapture(e.pointerId);
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouches.size > 1) {
      cancelLongPress();
      if (activeTouches.size === 2) {
        const [a, b] = [...activeTouches.values()];
        lastPinchDist = Math.hypot(b!.x - a!.x, b!.y - a!.y);
      }
      pressedPointer = null;
      isDragging = false;
      suppressClick = true;
      return;
    }
  }
  const target = e.target instanceof Element ? e.target : null;
  const bodyId = target?.closest<HTMLElement>('[data-map-body]')?.dataset.mapBody;
  pressedBody = bodyId ? props.catalog.byId.get(bodyId) : undefined;
  pressedNode = target?.closest<HTMLElement>('[data-maneuver-node]')?.dataset.maneuverNode;
  pressedPointer = e.pointerId;
  movedPointer = false;
  isDragging = true;
  panModifier = e.button === 2 || e.shiftKey;
  pointerDown = { x: e.clientX, y: e.clientY };
  pointerLast = { x: e.clientX, y: e.clientY };
  pressedSpacecraft = isSpacecraftPointer(e);
  const rect = containerRef.value?.getBoundingClientRect();
  if (rect) hoverMouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  if (touch && (!pressedNode || pressedSpacecraft)) {
    longPressTimer = setTimeout(() => {
      const { x, y } = pointerDown;
      if (pressedSpacecraft) {
        if (!shipMarker.value?.visible || props.cockpitView) return;
        suppressClick = true;
        clearMapDrag();
        emit('context-spacecraft', { x, y, touch: true });
        return;
      }
      const body = pressedBody ?? findNearestBodyAt(x, y, 26);
      if (!body) return;
      suppressClick = true;
      pressedPointer = null;
      isDragging = false;
      emit('context-body', { body, x, y, touch: true });
    }, 500);
  }
}

function onPointerMove(e: PointerEvent) {
  if (maneuverDrag) return;
  if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouches.size === 2) {
      const pts = Array.from(activeTouches.values());
      const dist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
      if (lastPinchDist > 5 && dist > 5) {
        const ratio = lastPinchDist / dist;
        desiredCamDistLy = Math.max(
          CAM_DIST_MIN_LY,
          Math.min(CAM_DIST_MAX_LY, desiredCamDistLy * Math.pow(ratio, 1.35)),
        );
      }
      lastPinchDist = dist;
      return;
    }
  }
  if (containerRef.value) {
    const rect = containerRef.value.getBoundingClientRect();
    hoverMouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  if (!isDragging || pressedPointer !== e.pointerId) return;
  if (!movedPointer) {
    const distance = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
    if (distance < (e.pointerType === 'touch' ? 9 : 5)) return;
    movedPointer = true;
    suppressClick = true;
    cancelLongPress();
    containerRef.value?.setPointerCapture(e.pointerId);
  }
  curveHover.value = null;
  const dx = e.clientX - pointerLast.x;
  const dy = e.clientY - pointerLast.y;
  pointerLast = { x: e.clientX, y: e.clientY };

  if (props.viewMode === '2d' || panModifier) {
    panCamera(dx, dy);
  } else {
    desiredYaw -= dx * 0.0055;
    desiredPitch = Math.max(-Math.PI * 0.485, Math.min(Math.PI * 0.485, desiredPitch + dy * 0.0055));
  }
}

function onPointerUp(e: PointerEvent) {
  if (e.pointerType === 'touch') {
    activeTouches.delete(e.pointerId);
    if (activeTouches.size < 2) lastPinchDist = 0;
  }
  if (pressedPointer !== e.pointerId) return;
  clearMapDrag();
  if (movedPointer) return;
  if (pressedSpacecraft) {
    if (!shipMarker.value?.visible || props.cockpitView) return;
    if (e.button === 2) {
      emit('context-spacecraft', { x: e.clientX, y: e.clientY, touch: false });
    } else {
      focusSpacecraft();
    }
    return;
  }
  shipSelected.value = false;
  if (e.button === 2) {
    const body = pressedBody ?? findNearestBodyAt(e.clientX, e.clientY, 18);
    if (body) {
      emit('context-body', { body, x: e.clientX, y: e.clientY, touch: false });
    }
  } else if (pressedNode) {
    emit('select-maneuver-node', pressedNode);
  } else if (pressedBody) {
    emit('select-body', pressedBody);
  } else if (
    props.activeRoute?.mode === 'nbody_maneuver' &&
    !props.activeRoute.historical &&
    curveHover.value?.visible &&
    hoverMouse &&
    Math.hypot(curveHover.value.x - hoverMouse.x, curveHover.value.y - hoverMouse.y) < 20
  ) {
    emit('add-maneuver-at-days', curveHover.value.tDays);
  } else {
    pickNearestBodyAt(e.clientX, e.clientY);
  }
}

function suppressGestureClick(e: MouseEvent) {
  if (!suppressClick) return;
  suppressClick = false;
  e.preventDefault();
  e.stopPropagation();
}

function resetGestureClick() {
  suppressClick = false;
}

function onPointerCancel(e: PointerEvent) {
  activeTouches.delete(e.pointerId);
  lastPinchDist = 0;
  if (pressedPointer !== e.pointerId) return;
  clearMapDrag();
}

function onPointerLeave() {
  if (activeTouches.size) return;
  lastPinchDist = 0;
  hoverMouse = null;
  curveHover.value = null;
  clearMapDrag();
}

function onDoubleClick(e: MouseEvent) {
  if (isSpacecraftPointer(e)) {
    focusSpacecraft();
    return;
  }
  const picked = findNearestBodyAt(e.clientX, e.clientY, 22);
  if (picked) {
    emit('select-body', picked);
    flyToBody(picked);
  }
}

function onWheel(e: WheelEvent) {
  // Smooth continuous exponential zoom across 15 orders of magnitude
  const clampedDelta = Math.max(-160, Math.min(160, e.deltaY));
  const factor = Math.pow(1.0018, clampedDelta);
  desiredCamDistLy = Math.max(CAM_DIST_MIN_LY, Math.min(CAM_DIST_MAX_LY, desiredCamDistLy * factor));
}

/**
 * Frustum-culled screen-space picking for map objects.
 */
function bodyLayerVisible(body: CelestialBody) {
  if (body.isBarycenter) return false;
  switch (body.category) {
    case 'solar_star':
    case 'planet':
    case 'moon':
    case 'dwarf_planet':
      return props.showSolarModels;
    case 'nearby_star':
    case 'bright_star':
    case 'exoplanet_host':
      return props.showStarField;
    case 'galaxy':
    case 'local_group':
    case 'scifi_galaxy':
      return props.showGalaxyLayer;
    default:
      return true;
  }
}

function findNearestBodyAt(clientX: number, clientY: number, maxRadiusPx = 15): CelestialBody | null {
  if (!camera || !containerRef.value) return null;
  const rect = containerRef.value.getBoundingClientRect();
  const mx = clientX - rect.left;
  const my = clientY - rect.top;
  const w = rect.width;
  const h = rect.height;
  const unitLy = camDistLy / CAM_SCENE_RADIUS;

  let best: CelestialBody | null = null;
  let bestScore = maxRadiusPx;
  const tmp = new THREE.Vector3();

  if (catalogGalaxyPoints?.visible) {
    const geometry = catalogGalaxyPoints.geometry;
    const positions = geometry.getAttribute('position');
    for (let i = 0; i < geometry.drawRange.count; i++) {
      tmp.fromBufferAttribute(positions, i).applyMatrix4(catalogGalaxyPoints.matrixWorld);
      cockpitAberration.observe(tmp, camera);
      if (!frustum.containsPoint(tmp)) continue;
      tmp.project(camera);
      const dx = (tmp.x * 0.5 + 0.5) * w - mx;
      const dy = (-tmp.y * 0.5 + 0.5) * h - my;
      const distance = Math.hypot(dx, dy);
      if (distance < bestScore) {
        bestScore = distance;
        best = props.catalog.galaxies[i]!;
      }
    }
    if (bestScore < 8) return best;
  }

  // 1. Check Solar System bodies (highest priority when inside/near Solar System)
  if (props.showSolarModels && camDistLy < 2) {
    for (const body of props.catalog.solarBodies) {
      icrsToScene(body.posLy, unitLy, tmp);
      cockpitAberration.observe(tmp, camera);
      if (!frustum.containsPoint(tmp)) continue;
      tmp.project(camera);
      if (tmp.z < -1 || tmp.z > 1) continue;
      const sx = (tmp.x * 0.5 + 0.5) * w;
      const sy = (-tmp.y * 0.5 + 0.5) * h;
      const d = Math.hypot(sx - mx, sy - my);
      if (d < bestScore) {
        bestScore = d;
        best = body;
      }
    }
  }

  // 1b. Check Exoplanets & Sci-Fi Planets when zoomed near their host star
  if (camDistLy < 0.25) {
    for (const body of props.catalog.exoplanets) {
      if (body.isBarycenter) continue;
      const distToTarget = Math.hypot(
        body.posLy[0] - targetIcrsLy[0],
        body.posLy[1] - targetIcrsLy[1],
        body.posLy[2] - targetIcrsLy[2],
      );
      if (distToTarget > camDistLy * 4) continue;
      icrsToScene(body.posLy, unitLy, tmp);
      cockpitAberration.observe(tmp, camera);
      if (!frustum.containsPoint(tmp)) continue;
      tmp.project(camera);
      if (tmp.z < -1 || tmp.z > 1) continue;
      const sx = (tmp.x * 0.5 + 0.5) * w;
      const sy = (-tmp.y * 0.5 + 0.5) * h;
      const d = Math.hypot(sx - mx, sy - my);
      if (d < bestScore) {
        bestScore = d;
        best = body;
      }
    }
  }

  // 2. Check Deep Space & Local Group landmarks
  for (const body of props.catalog.deepSpaceBodies) {
    if (!bodyLayerVisible(body)) continue;
    icrsToScene(body.posLy, unitLy, tmp);
    const len = tmp.length();
    if (len > 35000) tmp.multiplyScalar(32000 / len);
    cockpitAberration.observe(tmp, camera);
    if (!frustum.containsPoint(tmp)) continue;
    tmp.project(camera);
    if (tmp.z < -1 || tmp.z > 1) continue;
    const sx = (tmp.x * 0.5 + 0.5) * w;
    const sy = (-tmp.y * 0.5 + 0.5) * h;
    const d = Math.hypot(sx - mx, sy - my);
    if (d < bestScore) {
      bestScore = d;
      best = body;
    }
  }

  // Check the HYG star field using its cached reference-frame positions.
  if (!starPoints?.visible) return best;
  const stars = props.catalog.stars;
  for (let i = 0; i < stars.length; i++) {
    const f = starFrameCache[i];
    if (!f) continue;
    frameLyToScene(f, unitLy, tmp);
    const len = tmp.length();
    if (len > 35000) tmp.multiplyScalar(32000 / len);
    cockpitAberration.observe(tmp, camera);
    if (!frustum.containsPoint(tmp)) continue;
    tmp.project(camera);
    if (tmp.z < -1 || tmp.z > 1) continue;
    const sx = (tmp.x * 0.5 + 0.5) * w;
    const sy = (-tmp.y * 0.5 + 0.5) * h;
    const d = Math.hypot(sx - mx, sy - my);
    if (d < bestScore) {
      bestScore = d;
      best = stars[i]!;
    }
  }

  return best;
}

function pickNearestBodyAt(clientX: number, clientY: number) {
  const picked = findNearestBodyAt(clientX, clientY, 15);
  if (picked) {
    emit('select-body', picked);
  }
}

// ==================== CAMERA FLY-TO & PRESET CONTROLS ====================
function flyToBody(body: CelestialBody) {
  lockedBody = body;
  lockSettled = false;
  desiredTargetIcrsLy = [...body.posLy];

  if (body.id === 'andromeda') {
    desiredCamDistLy = ANDROMEDA_DISK.radiusLy * 2.15;
    if (props.viewMode === '3d') {
      // Approach from the Sun-facing side with enough tilt to see the disk.
      const normal = new THREE.Vector3().setFromMatrixColumn(andromedaDiskBasis, 2);
      const towardSun = new THREE.Vector3(...body.posLy).normalize().negate();
      if (normal.dot(towardSun) < 0) normal.negate();
      towardSun.addScaledVector(normal, -towardSun.dot(normal)).normalize();
      const approach = normal.addScaledVector(towardSun, 1.65).normalize();
      const direction = icrsToScene([approach.x, approach.y, approach.z], 1)
        .sub(icrsToScene([0, 0, 0], 1)).normalize();
      const angle = Math.atan2(direction.z, direction.x);
      desiredYaw = yaw + THREE.MathUtils.euclideanModulo(angle - yaw + Math.PI, 2 * Math.PI) - Math.PI;
      desiredPitch = Math.asin(direction.y);
    }
  } else if (body.id === 'triangulum') {
    desiredCamDistLy = TRIANGULUM_DISK.radiusLy * 3;
  } else if (body.messier?.displayWidthLy) {
    desiredCamDistLy = body.messier.displayWidthLy * 1.6;
  } else if (body.id === 'sol') {
    desiredCamDistLy = 0.000045; // ~2.8 AU inner solar system view
  } else if (body.category === 'exoplanet' || body.category === 'scifi_planet') {
    // Fly right down to 5.5x true planetary radius so its procedural 3D globe fills the screen!
    const radiusLy = (body.orbit?.radiusKm ?? 6500) / LY_IN_KM;
    desiredCamDistLy = Math.max(CAM_DIST_MIN_LY, radiusLy * 5.5);
  } else if (body.id === 'trappist-1') {
    desiredCamDistLy = 0.0000022; // ~0.14 AU framing all 7 TRAPPIST-1 planets!
  } else if (body.id === 'kerbol') {
    desiredCamDistLy = 0.000018; // ~1.14 AU framing the entire 17-body KSP Kerbol system!
  } else if (body.id === 'gargantua') {
    desiredCamDistLy = 0.00022; // ~14 AU framing Gargantua + accretion disk + Miller/Mann/Edmunds!
  } else if (body.orbit) {
    // Fly right down to 4.8x true planetary radius!
    const radiusLy = body.orbit.radiusKm / LY_IN_KM;
    desiredCamDistLy = Math.max(CAM_DIST_MIN_LY, radiusLy * (body.id === 'talos-giant-endfield' ? 9 : 4.8));
  } else if (body.category === 'galaxy') {
    desiredCamDistLy = Math.max(10_000, Math.min(4_000_000, body.distLy * 0.1));
  } else if (body.category === 'scifi_galaxy') {
    desiredCamDistLy = 85_000;
  } else if (body.category === 'local_group') {
    desiredCamDistLy = Math.max(250_000, body.distLy * 0.4);
  } else if (body.category === 'nebula') {
    desiredCamDistLy = Math.max(2, Math.min(40, body.distLy * 0.08));
  } else {
    const stellarDistance = (estimateBodyRadiusKm(body) / LY_IN_KM) * 6.2;
    let systemDistance = 0;
    if (body.category === 'exoplanet_host' || props.catalog.fictionByBody.has(body.id)) {
      for (const planet of props.catalog.exoplanets) {
        const orbit = planet.orbit;
        if (orbit?.parentId === body.id) {
          const apoapsis = orbit.aAU * (1 + orbit.e) * AU_IN_LY;
          systemDistance = Math.max(systemDistance, apoapsis * 2.5);
        }
      }
    }
    desiredCamDistLy = Math.max(CAM_DIST_MIN_LY, stellarDistance, systemDistance);
  }
}

function flyToMultipleStars(members: CelestialBody[]) {
  const center = new THREE.Vector3();
  const bounds = new THREE.Box3();
  for (const body of members) bounds.expandByPoint(new THREE.Vector3(...body.posLy));
  bounds.getCenter(center);
  lockedBody = null;
  lockSettled = false;
  desiredTargetIcrsLy = [center.x, center.y, center.z];
  desiredCamDistLy = Math.max(CAM_DIST_MIN_LY, 2.25 * bounds.getSize(new THREE.Vector3()).length());
}

function focusCameraOnRoute(zoomMultiplier = 1.0) {
  shipSelected.value = false;
  lockedBody = null;
  lockSettled = false;
  if (!props.activeRoute || props.activeRoute.pointsLy.length < 2) {
    desiredTargetIcrsLy = [0, 0, 0];
    desiredCamDistLy = 18;
    return;
  }
  const orig = props.activeRoute.origin;
  const dest = props.activeRoute.destination;
  if (props.activeRoute.historical) {
    desiredTargetIcrsLy = [0, 0, 0];
    const radius = props.activeRoute.pointsLy.reduce((max, p) => Math.max(max, Math.hypot(...p)), 0);
    desiredCamDistLy = radius * 2.3 * zoomMultiplier;
    return;
  }

  // Detect any local Planet-Moon or Moon-Moon route (Earth-Moon, Jupiter-Europa, Saturn-Titan, Mars-Phobos, etc.)
  const sharedPlanetId =
    dest.orbit?.parentId === orig.id
      ? orig.id
      : orig.orbit?.parentId === dest.id
        ? dest.id
        : orig.orbit?.parentId &&
            orig.orbit.parentId !== 'sol' &&
            orig.orbit.parentId === dest.orbit?.parentId
          ? orig.orbit.parentId
          : null;
  const sharedPlanet = sharedPlanetId ? props.catalog.byId.get(sharedPlanetId) : null;

  if (sharedPlanet && !props.activeRoute.legs) {
    lockedBody = sharedPlanet;
    lockSettled = false;
    desiredTargetIcrsLy = [...sharedPlanet.posLy];
    const rOrig = Math.hypot(
      orig.posLy[0] - sharedPlanet.posLy[0],
      orig.posLy[1] - sharedPlanet.posLy[1],
      orig.posLy[2] - sharedPlanet.posLy[2],
    );
    const rDest = Math.hypot(
      dest.posLy[0] - sharedPlanet.posLy[0],
      dest.posLy[1] - sharedPlanet.posLy[1],
      dest.posLy[2] - sharedPlanet.posLy[2],
    );
    const localSpan = Math.max(rOrig, rDest, ((sharedPlanet.orbit?.radiusKm ?? 6371) * 12) / LY_IN_KM);
    // Exact local framing: ~2.6x Moon/satellite orbital radius (~1,000,000 km for Earth-Moon, NOT 5 AU!)
    desiredCamDistLy = Math.max(
      CAM_DIST_MIN_LY * 4,
      Math.min(CAM_DIST_MAX_LY, localSpan * 2.65 * zoomMultiplier),
    );
    return;
  }

  const isSolarTransfer =
    (orig.id === 'sol' || orig.category === 'planet' || orig.category === 'moon' || orig.category === 'dwarf_planet') &&
    (dest.id === 'sol' || dest.category === 'planet' || dest.category === 'moon' || dest.category === 'dwarf_planet');

  if (isSolarTransfer) {
    // Center on Sun [0,0,0] for interplanetary Solar System transfers so the entire ellipse stays rock-steady
    desiredTargetIcrsLy = [0, 0, 0];
    const r1 = Math.hypot(orig.posLy[0], orig.posLy[1], orig.posLy[2]);
    const r2 = Math.hypot(dest.posLy[0], dest.posLy[1], dest.posLy[2]);
    const radius = props.activeRoute.legs
      ? props.activeRoute.pointsLy.reduce((max, point) => Math.max(max, Math.hypot(...point)), 0)
      : Math.max(r1, r2);
    const span = radius * 2.45 * zoomMultiplier;
    desiredCamDistLy = Math.max(CAM_DIST_MIN_LY * 5, Math.min(CAM_DIST_MAX_LY, span));
    return;
  }

  const o = orig.posLy;
  const d = dest.posLy;
  desiredTargetIcrsLy = [(o[0] + d[0]) * 0.5, (o[1] + d[1]) * 0.5, (o[2] + d[2]) * 0.5];
  const span = Math.hypot(d[0] - o[0], d[1] - o[1], d[2] - o[2]);
  desiredCamDistLy = Math.max(
    CAM_DIST_MIN_LY * 5,
    Math.min(CAM_DIST_MAX_LY, span * 1.65 * zoomMultiplier),
  );
}

function jumpToDistanceLy(distLy: number, focusOrigin = false) {
  if (focusOrigin) {
    lockedBody = null;
    lockSettled = false;
    desiredTargetIcrsLy = [0, 0, 0];
  }
  desiredCamDistLy = Math.max(CAM_DIST_MIN_LY, Math.min(CAM_DIST_MAX_LY, distLy));
}

function zoomByFactor(factor: number) {
  desiredCamDistLy = Math.max(CAM_DIST_MIN_LY, Math.min(CAM_DIST_MAX_LY, desiredCamDistLy * factor));
}

function focusHistoricalPosition(position: Vec3, distanceAU = 0.012, centerId?: string) {
  shipSelected.value = false;
  lockedBody = centerId ? props.catalog.byId.get(centerId) ?? null : null;
  lockSettled = false;
  desiredTargetIcrsLy = [...position];
  desiredCamDistLy = distanceAU * AU_IN_LY;
}

function focusEncounterOrbit(spec: NonNullable<RoutePlan['encounterOrbits']>[number]) {
  const route = props.activeRoute;
  const body = props.catalog.byId.get(spec.bodyId);
  if (!route || !body) return;
  const epochMs = (route.launchEpochMs ?? props.simEpochMs) +
    (spec.epochOffsetSec ?? (spec.isDeparture ? 0 : route.coordTimeSec)) * 1000;
  const center = spec.centerLy ?? (isSolarSystemEphemerisBody(body.id) ? getSolarBodyPosAtMs(body.id, epochMs) : body.posLy);
  const peri = spec.bodyRadiusKm + spec.periAltKm;
  const apo = spec.isFlyby ? peri * 6 : peri * (1 + spec.ecc) / (1 - spec.ecc);
  const wanted = new THREE.Vector3(...icrsToFrameLy(center, epochMs));
  const current = new THREE.Vector3(...icrsToFrameLy(center, props.simEpochMs));
  const delta = wanted.sub(current);
  const zero = new THREE.Vector3(...icrsToFrameLy([0, 0, 0], props.simEpochMs));
  const projectAxis = (axis: Vec3) => new THREE.Vector3(...icrsToFrameLy(axis, props.simEpochMs)).sub(zero).dot(delta);
  const equivalentCenter: Vec3 = [center[0] + projectAxis([1, 0, 0]),
    center[1] + projectAxis([0, 1, 0]), center[2] + projectAxis([0, 0, 1])];
  focusHistoricalPosition(equivalentCenter, Math.max(apo * 4, peri * 6) / (AU_IN_LY * LY_IN_KM));
}

function focusSpacecraft() {
  const route = props.activeRoute;
  if (!props.isNavigating || !route || route.pointsLy.length < 2) return;
  shipSelected.value = true;
  lockedBody = null;
  const sample = sampleRouteAtProgress(route, props.flightProgress, props.navLaunchEpochMs);
  desiredTargetIcrsLy = [...sample.posLy];
  targetIcrsLy = [...sample.posLy];
  targetFrameLy = icrsToFrameLy(sample.posLy, sample.epochMs);
  desiredCamDistLy = Math.min(desiredCamDistLy, 0.012 * AU_IN_LY);
}

defineExpose({
  focusSpacecraft,
  focusHistoricalPosition,
  focusEncounterOrbit,
  focusCameraOnRoute,
  flyToBody,
  flyToMultipleStars,
  jumpToDistanceLy,
  zoomByFactor,
  recenterCamera: focusCameraOnRoute,
});

// ==================== SCENE BUILDERS ====================
function buildSkybox() {
  if (!scene) return;
  const geom = new THREE.SphereGeometry(48000, 48, 32);
  const mat = new THREE.MeshBasicMaterial({
    map: loadRealTexture('milkyway', getDeepSpaceSkyboxTexture),
    side: THREE.BackSide,
    depthWrite: false,
    transparent: true,
    opacity: 0.48,
    color: new THREE.Color('#b8c7e0'),
  });
  skyboxMesh = new THREE.Mesh(geom, mat);
  cockpitAberration.attachSky(mat);
  scene.add(skyboxMesh);
}

function updateSkyboxOrientation() {
  if (!skyboxMesh) return;
  skyboxMesh.visible = props.showSkyBackground;
  if (!skyboxMesh.visible) return;
  // Align skybox roughly with Galactic vs Equatorial/Ecliptic reference frame
  if (props.referenceFrame === 'galactocentric' || props.referenceFrame === 'lsr') {
    skyboxMesh.rotation.set(0, 0, 0);
  } else if (props.referenceFrame === 'heliocentric_ecliptic') {
    skyboxMesh.rotation.set(1.05, 0.3, 0.42);
  } else {
    skyboxMesh.rotation.set(1.05 + OBLIQUITY_J2000_RAD, 0.3, 0.42);
  }
  // Fade skybox smoothly when zooming outside the Milky Way (> 60,000 ly)
  const mat = skyboxMesh.material as THREE.MeshBasicMaterial;
  const fade = camDistLy > 40_000 ? Math.max(0.08, 0.48 * Math.exp(-(camDistLy - 40_000) / 180_000)) : 0.48;
  mat.opacity = fade;
}

/**
 * Create realistic Fresnel atmospheric rim mesh
 */
function createAtmosphereMesh(colorHex: string, opacity = 0.55): THREE.Mesh {
  const geom = new THREE.SphereGeometry(1.045, 32, 32);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = 1.0 - max(0.0, dot(vNormal, vViewDir));
        float glow = pow(rim, 3.2) * uOpacity;
        gl_FragColor = vec4(uColor, glow);
      }
    `,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  return new THREE.Mesh(geom, mat);
}

/**
 * Build Solar System true-1:1 planet meshes ONCE (we scale & position them every frame with LOD culling!)
 */
function buildSolarSystemNodes() {
  for (const body of props.catalog.solarBodies) {
    const radiusKm = body.id === 'sol' ? 696_340 : (body.orbit?.radiusKm ?? 3000);
    const group = new THREE.Group();

    const isMoon = body.category === 'moon';
    const isStation = body.kind === 'station';
    let sphere: THREE.Mesh;
    if (isStation) {
      sphere = createStationModel(body.id, body.color);
      group.add(sphere);
    } else {
      const sphereGeom = new THREE.SphereGeometry(1, isMoon ? 24 : 48, isMoon ? 18 : 36);
      if (body.id === 'haumea') sphereGeom.scale(1.42, 0.67, 1.03);
      if (body.kind === 'asteroid' && body.orbit && body.orbit.aAU < 5) {
        const v = sphereGeom.getAttribute('position');
        for (let i = 0; i < v.count; i++) {
          const x = v.getX(i),
            y = v.getY(i),
            z = v.getZ(i);
          const r = 1 + 0.042 * Math.sin(8 * x + 3 * y) * Math.cos(7 * z + body.id.length);
          v.setXYZ(i, x * r * 1.1, y * r * 0.84, z * r);
        }
        sphereGeom.computeVertexNormals();
      }
      const tex = loadRealTexture(body.id, () => getPlanetTexture(isMoon ? 'moon' : body.id));
      let sphereMat: THREE.Material;
      if (body.id === 'sol') {
        sphereMat = new THREE.MeshBasicMaterial({
          map: tex,
          color: new THREE.Color().setScalar(props.hdrEnabled ? 2.6 : 1.0),
          toneMapped: false,
        });
      } else {
        sphereMat = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: body.id === 'earth' ? 0.58 : 0.88,
          metalness: 0.04,
        });
      }
      sphere = new THREE.Mesh(sphereGeom, sphereMat);
      group.add(sphere);
    }

    let clouds: THREE.Mesh | undefined;
    if (body.id === 'earth') {
      const cloudTex = loadRealTexture('earth_clouds');
      clouds = new THREE.Mesh(
        new THREE.SphereGeometry(1.014, 48, 36),
        new THREE.MeshStandardMaterial({
          map: cloudTex,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
          roughness: 0.9,
        }),
      );
      group.add(clouds);
      group.add(createAtmosphereMesh('#4ea8ff', 0.68));
    } else if (body.id === 'mars') {
      group.add(createAtmosphereMesh('#e07a5f', 0.35));
    } else if (body.id === 'venus') {
      group.add(createAtmosphereMesh('#f2cc8f', 0.45));
    } else if (body.id === 'neptune' || body.id === 'uranus') {
      group.add(createAtmosphereMesh('#60a5fa', 0.42));
    }

    let ring: THREE.Mesh | undefined;
    if (body.id === 'saturn') {
      // Real Saturn ring proportions: inner ~1.24 R_saturn, outer ~2.32 R_saturn
      const ringGeom = new THREE.RingGeometry(1.24, 2.34, 96);
      // Remap UVs radially so 1D/radial ring texture maps cleanly from inner -> outer
      const posAttr = ringGeom.attributes.position as THREE.BufferAttribute;
      const uvAttr = ringGeom.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const r = Math.hypot(vx, vy);
        const u = (r - 1.24) / (2.34 - 1.24);
        uvAttr.setXY(i, u, 0.5);
      }
      const ringTex = loadRealTexture('saturn_ring', getSaturnRingTexture);
      ring = new THREE.Mesh(
        ringGeom,
        new THREE.MeshStandardMaterial({
          map: ringTex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
          roughness: 0.85,
          depthWrite: false,
        }),
      );
      ring.rotation.x = Math.PI / 2; // The body's pole sets the orientation of its equatorial ring plane.
      group.add(ring);
    }

    let corona: THREE.Sprite | undefined;
    if (body.id === 'sol') {
      corona = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getSolarCoronaTexture(),
          color: new THREE.Color('#ffebc2').multiplyScalar(props.hdrEnabled ? 1.55 : 1.0),
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      corona.scale.set(5.2, 5.2, 1);
      group.add(corona);
    }

    // Store the orbit in ICRS light-years relative to its parent.
    let orbitLine: THREE.Line | undefined;
    let orbitPointsLy: Vec3[] | undefined;
    if (body.orbit && !body.orbit.fixed) {
      orbitPointsLy = [];
      const steps = isMoon ? 64 : 128;
      const now = props.simEpochMs;
      const periodMs = body.orbit.periodYears * 365.25 * 86400 * 1000;
      for (let i = 0; i <= steps; i++) {
        const { posLy } = computeOrbitPositionLy(body.orbit, new Date(now + (i / steps) * periodMs));
        orbitPointsLy.push(posLy);
      }
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array((steps + 1) * 3), 3));
      orbitLine = new THREE.Line(
        geom,
        new THREE.LineBasicMaterial({
          color: body.color,
          transparent: true,
          opacity: 0.34,
        }),
      );
      orbitsGroup.add(orbitLine);
      cockpitAberration.attach(orbitLine);
    }

    solarRootGroup.add(group);
    cockpitAberration.attach(group);
    planetNodes.push({
      body,
      radiusKm,
      group,
      sphere,
      ...(clouds ? { clouds } : {}),
      ...(ring ? { ring } : {}),
      ...(corona ? { corona } : {}),
      ...(orbitLine ? { orbitLine } : {}),
      ...(orbitPointsLy ? { orbitPointsLy } : {}),
    });
  }
}

/**
 * Rebuild Starfield static color/size attributes & frame cache when catalog or referenceFrame changes
 */
function rebuildStarCatalogBuffers() {
  if (!scene) return;
  if (starPoints) {
    scene.remove(starPoints);
    starPoints.geometry.dispose();
    starfieldMat?.dispose();
    starPoints = null;
  }

  const count = props.catalog.stars.length;
  if (count === 0) return;

  const ctx = getFrameContext();
  starFrameCache = new Array<Vec3>(count);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const hdrLuminances = new Float32Array(count);
  const col = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const s = props.catalog.stars[i]!;
    const transformed = transformToFrame(s.posLy, props.referenceFrame, ctx);
    starFrameCache[i] = transformed.every(Number.isFinite) ? transformed : [0, 0, 0];
    col.set(s.color);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
    const mag = s.mag ?? 5.5;
    // Crisp realistic pinpoint star sizes (not giant fuzzy blobs!)
    sizes[i] = Math.max(1.4, Math.min(8.5, (6.8 - mag) * 1.15));
    // Astrophysical HDR linear luminance from apparent magnitude (Pogson-compressed for 16-bit HalfFloat bloom)
    const sp = (s.spect ?? '').trim();
    const spectralHdrBoost =
      /^[OB]|^D[A-Z0-9]?/i.test(sp) ? 1.24 : /(Ia\+|Ia0|Ia|Iab|Ib)/.test(sp) ? 1.16 : /^M/i.test(sp) ? 0.92 : 1.0;
    const rawLum = Math.pow(10, -0.22 * (mag - 3.2)) * spectralHdrBoost;
    hdrLuminances[i] = Math.max(0.55, Math.min(11.5, rawLum));
  }

  const geom = new THREE.BufferGeometry();
  starPositionsAttr = new THREE.BufferAttribute(positions, 3);
  starsUseFramePositions = false;
  geom.setAttribute('position', starPositionsAttr);
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geom.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geom.setAttribute('aHdrLum', new THREE.BufferAttribute(hdrLuminances, 1));
  geom.setAttribute(
    'aReferenceLy',
    new THREE.BufferAttribute(
      Float32Array.from(props.catalog.stars, (s) => s.distLy),
      1,
    ),
  );
  geom.setAttribute(
    'aSkyScale',
    new THREE.BufferAttribute(new Float32Array(hdrLuminances.length).fill(1), 1),
  );

  starfieldMat = new THREE.ShaderMaterial({
    uniforms: {
      pointTexture: { value: getCrispStarTexture() },
      pixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uAberrationBeta: cockpitAberration.beta,
      uFrameOrigin: { value: new THREE.Vector3() },
      uFrameScale: { value: 0 },
      uUnitLy: { value: 1 },
      uSizeScale: { value: props.starSizeScale },
      uBrightness: { value: props.starBrightnessGain },
      uLegacyBrightness: { value: props.starBrightnessBoost },
      uDetailOpacity: { value: 1 },
      uHdrEnabled: { value: props.hdrEnabled ? 1.0 : 0.0 },
      uInlineToneMap: { value: props.hdrEnabled && !props.hdrBloomEnabled ? 1.0 : 0.0 },
      uExposure: { value: 0.85 + props.starBrightnessGain * 0.25 },
    },
    vertexShader: `
      ${aberrationGlsl}
      ${dopplerColorGlsl}
      attribute float size;
      attribute float aHdrLum;
      attribute float aReferenceLy;
      attribute float aSkyScale;
      uniform bool uLegacyBrightness;
      uniform float uUnitLy;
      varying vec3 vColor;
      varying float vBoost;
      varying float vHdrLum;
      uniform float pixelRatio;
      uniform vec3 uFrameOrigin;
      uniform float uFrameScale;
      uniform float uSizeScale;

      void main() {
        vec3 pos = position;
        vec3 physicalPos = position * aSkyScale;
        if (uFrameScale > 0.0) {
          pos = (pos - uFrameOrigin) * uFrameScale;
          physicalPos = pos;
          float radiusSquared = dot(pos, pos);
          if (radiusSquared > 1225000000.0) pos *= 32000.0 * inversesqrt(radiusSquared);
        }
        float doppler;
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        mvPosition.xyz = aberrateRay(mvPosition.xyz, uAberrationBeta, doppler);
        float boost = clamp(pow(doppler, 0.3), 0.42, 2.0);
        vColor = dopplerColor(color, doppler);
        vBoost = boost;
        vHdrLum = aHdrLum;
        if (!uLegacyBrightness) {
          float observerLy = max(1e-7, length(physicalPos - cameraPosition) * uUnitLy);
          float ratio = aReferenceLy > 0.0 ? aReferenceLy / observerLy : 1.0;
          vHdrLum = min(64.0, aHdrLum * ratio * ratio);
        }
        float dist = max(12.0, -mvPosition.z);
        // Subtle distance attenuation while keeping skybox stars crisp pinpoint dots
        float scaleFactor = mix(1.0, clamp(160.0 / dist, 0.65, 2.1), step(dist, 28000.0));
        gl_PointSize = clamp(size * scaleFactor * boost * uSizeScale * pixelRatio * 1.45, 1.4, 26.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D pointTexture;
      uniform float uBrightness;
      uniform bool uLegacyBrightness;
      uniform float uDetailOpacity;
      uniform float uHdrEnabled;
      uniform float uInlineToneMap;
      uniform float uExposure;
      varying vec3 vColor;
      varying float vBoost;
      varying float vHdrLum;
      vec3 acesFilm(vec3 x) {
        return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
      }
      void main() {
        vec4 tex = texture2D(pointTexture, gl_PointCoord);
        if (tex.a < 0.02) discard;
        // Concentrate HDR radiance in the stellar core so ACES Filmic rolls bright cores to white-hot while outer halo keeps spectral tint
        float core = pow(tex.a, 1.35);
        float sdrLum = min(1.85, 0.92 + 0.28 * log2(1.0 + vHdrLum));
        if (!uLegacyBrightness) sdrLum *= min(1.0, vHdrLum / 0.55);
        float hdrLum = vHdrLum * (0.62 + 0.88 * core);
        float lum = mix(sdrLum, hdrLum, uHdrEnabled);
        vec3 finalCol = vColor * lum * (0.95 + 0.25 * vBoost) * uBrightness;
        if (uInlineToneMap > 0.5) {
          finalCol = acesFilm(finalCol * uExposure);
        }
        float alpha = tex.a * min(1.0, (0.86 + 0.14 * min(vHdrLum, 2.0)) * vBoost * max(0.55, uBrightness));
        gl_FragColor = vec4(finalCol, alpha * uDetailOpacity);
      }
    `,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    vertexColors: true,
    toneMapped: false,
  });

  starPoints = new THREE.Points(geom, starfieldMat);
  starPoints.frustumCulled = false;
  scene.add(starPoints);
  starBufferDirty = true;
}

/**
 * Update reusable Float32 starfield positions relative to current floating origin (only when dirty!)
 */
function updateStarfieldPositions(unitLy: number) {
  if (!starPoints || !starPositionsAttr || !starfieldMat || starFrameCache.length === 0) return;
  // Unresolved HYG stars otherwise add all their radiance to the same pixels.
  const detail = 1 - THREE.MathUtils.smoothstep(camDistLy, 45_000, 700_000);
  starPoints.visible = props.showStarField && detail > 0;
  if (!starPoints.visible) return;
  starfieldMat.uniforms.uDetailOpacity!.value = detail * detail;
  starfieldMat.uniforms.uUnitLy!.value = unitLy;
  const arr = starPositionsAttr.array as Float32Array;
  const tx = targetFrameLy[0];
  const ty = targetFrameLy[1];
  const tz = targetFrameLy[2];
  const frame = props.referenceFrame;
  const useFramePositions = camDistLy > 350 &&
    (frame === 'heliocentric_ecliptic' || frame === 'galactocentric' || frame === 'lsr');
  starfieldMat.uniforms.uFrameScale!.value = useFramePositions ? 1 / unitLy : 0;
  if (useFramePositions) {
    (starfieldMat.uniforms.uFrameOrigin!.value as THREE.Vector3).set(tx, tz, -ty);
    if (!starsUseFramePositions) {
      for (let i = 0; i < starFrameCache.length; i++) {
        const [x, y, z] = starFrameCache[i]!;
        arr[i * 3] = x;
        arr[i * 3 + 1] = z;
        arr[i * 3 + 2] = -y;
      }
      starPositionsAttr.needsUpdate = true;
      starsUseFramePositions = true;
    }
    starBufferDirty = false;
    return;
  }

  // Retain CPU double precision when zoomed in near a star.
  if (!starBufferDirty && !starsUseFramePositions) return;
  starsUseFramePositions = false;
  const skyClamp = 32000;
  const skyScale = starPoints.geometry.getAttribute('aSkyScale');
  skyScale.needsUpdate = true;

  for (let i = 0; i < starFrameCache.length; i++) {
    const f = starFrameCache[i]!;
    let x = (f[0] - tx) / unitLy;
    let y = (f[2] - tz) / unitLy;
    let z = -(f[1] - ty) / unitLy;

    // Stars beyond 35,000 units seamlessly project onto celestial sphere (real constellations in Solar System!)
    const r2 = x * x + y * y + z * z;
    skyScale.setX(i, r2 > 35000 * 35000 ? Math.sqrt(r2) / skyClamp : 1);
    if (r2 > 35000 * 35000) {
      const inv = skyClamp / Math.sqrt(r2);
      x *= inv;
      y *= inv;
      z *= inv;
    }

    arr[i * 3] = x;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = z;
  }
  starPositionsAttr.needsUpdate = true;
  starBufferDirty = false;
}

/**
 * Build the Milky Way and distant galaxy particle clouds in ICRS coordinates.
 */
function buildGalaxyCloudsOnce() {
  if (!scene || milkyWayPoints) return;

  const GAL_TO_EQ: readonly [Vec3, Vec3, Vec3] = [
    [-0.0548755604, 0.4941094279, -0.867666149],
    [-0.8734370902, -0.44482963, -0.1980763734],
    [-0.4838350155, 0.7469822445, 0.4559837762],
  ];

  const n = 7000;
  const milkyWayBaseEqLy = new Float32Array(n * 3);
  const colors = new Float32Array(n * 3);
  const coreC = new THREE.Color('#ffe4b5');
  const armC = new THREE.Color('#7cb3ff');
  const outerC = new THREE.Color('#94a3b8');
  const tmpC = new THREE.Color();

  let seed = 421337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < n; i++) {
    const isCore = i < n * 0.22;
    let gx: number;
    let gy: number;
    let gz: number;
    let rNorm: number;

    if (isCore) {
      const r = Math.pow(rand(), 1.8) * 11000;
      const th = rand() * Math.PI * 2;
      gx = r * Math.cos(th) * 1.35;
      gy = r * Math.sin(th) * 0.72;
      gz = (rand() - 0.5) * 2800 * Math.exp(-r / 8000);
      rNorm = r / 52000;
    } else {
      const arm = i % 4;
      const r = 4000 + Math.pow(rand(), 0.85) * 48000;
      const ang = (arm * Math.PI) / 2 + (r / 12000) * 1.65 + (rand() - 0.5) * 0.7;
      gx = r * Math.cos(ang);
      gy = r * Math.sin(ang);
      gz = (rand() - 0.5) * 1600 * (1 - r / 65000);
      rNorm = r / 52000;
    }

    const sx = gx + 26670;
    milkyWayBaseEqLy[i * 3] = GAL_TO_EQ[0][0] * sx + GAL_TO_EQ[0][1] * gy + GAL_TO_EQ[0][2] * gz;
    milkyWayBaseEqLy[i * 3 + 1] = GAL_TO_EQ[1][0] * sx + GAL_TO_EQ[1][1] * gy + GAL_TO_EQ[1][2] * gz;
    milkyWayBaseEqLy[i * 3 + 2] = GAL_TO_EQ[2][0] * sx + GAL_TO_EQ[2][1] * gy + GAL_TO_EQ[2][2] * gz;

    if (rNorm < 0.25) tmpC.copy(coreC).lerp(armC, rNorm / 0.25);
    else tmpC.copy(armC).lerp(outerC, Math.min(1, (rNorm - 0.25) / 0.75));
    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(milkyWayBaseEqLy, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  milkyWayMat = new THREE.PointsMaterial({
    size: 2.2,
    map: getCrispStarTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  milkyWayPoints = new THREE.Points(geom, milkyWayMat);
  milkyWayPoints.matrixAutoUpdate = false;
  cockpitAberration.attach(milkyWayPoints);
  scene.add(milkyWayPoints);

  const m31 = props.catalog.deepSpaceBodies.find((b) => b.id === 'andromeda');
  const m33 = props.catalog.deepSpaceBodies.find((b) => b.id === 'triangulum');
  const buildSpiral = (radiusLy: number, count: number, axisRatio: number) => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const arm = i % 2;
      const r = Math.pow(rand(), 0.9) * radiusLy;
      const ang = arm * Math.PI + (r / radiusLy) * 5.2 + (rand() - 0.5) * 0.7;
      arr[i * 3] = Math.cos(ang) * r;
      arr[i * 3 + 1] = Math.sin(ang) * r * axisRatio;
      arr[i * 3 + 2] = (rand() - 0.5) * radiusLy * 0.14;
    }
    return arr;
  };
  const addGalaxyCloud = (
    body: CelestialBody,
    radiusLy: number,
    count: number,
    color = body.color,
    basis?: THREE.Matrix4,
  ) => {
    const volume = body.id === 'andromeda';
    const geometry = volume ? buildAndromedaStellarModel(radiusLy, rand) : new THREE.BufferGeometry();
    if (!volume) geometry.setAttribute('position', new THREE.BufferAttribute(buildSpiral(radiusLy, count, basis ? 1 : 0.55), 3));
    const points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: volume ? 4.2 : 2.4,
        color: volume ? '#ffffff' : color,
        vertexColors: volume,
        map: getCrispStarTexture(),
        transparent: true,
        opacity: 0.72,
        blending: volume ? THREE.NormalBlending : THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    points.matrixAutoUpdate = false;
    cockpitAberration.attach(points);
    galaxyClouds.push({ id: body.id, center: body.posLy, radiusLy, points, ...(basis && { basis }) });
    galaxyCloudGroup.add(points);
  };
  const diskBasis = (body: CelestialBody, positionAngleDeg: number, inclinationDeg: number) => {
    const radial = new THREE.Vector3(...body.posLy).normalize();
    const east = new THREE.Vector3(-radial.y, radial.x, 0).normalize();
    const north = new THREE.Vector3().crossVectors(radial, east);
    const angle = THREE.MathUtils.degToRad(positionAngleDeg);
    const inclination = THREE.MathUtils.degToRad(inclinationDeg);
    const major = north.clone().multiplyScalar(Math.cos(angle)).addScaledVector(east, Math.sin(angle));
    const minor = east.clone().multiplyScalar(Math.cos(angle)).addScaledVector(north, -Math.sin(angle));
    minor.multiplyScalar(Math.cos(inclination)).addScaledVector(radial, Math.sin(inclination));
    return new THREE.Matrix4().makeBasis(major, minor, new THREE.Vector3().crossVectors(major, minor));
  };
  if (m31) {
    andromedaDiskBasis.copy(diskBasis(m31, ANDROMEDA_DISK.positionAngleDeg, ANDROMEDA_DISK.inclinationDeg));
    addGalaxyCloud(m31, ANDROMEDA_DISK.radiusLy, 12_000, m31.color, andromedaDiskBasis);
  }
  if (m33) {
    const { radiusLy, positionAngleDeg, inclinationDeg } = TRIANGULUM_DISK;
    addGalaxyCloud(m33, radiusLy, 700, '#c4b5fd', diskBasis(m33, positionAngleDeg, inclinationDeg));
  }
  for (const galaxy of props.catalog.deepSpaceBodies) {
    if (galaxy.category === 'scifi_galaxy') addGalaxyCloud(galaxy, 55_000, 1000);
  }
  scene.add(galaxyCloudGroup);
}

// Fade additive galaxy detail before unresolved particles form a saturated pixel.
function galaxyDetailOpacity(radiusLy: number, projectedPixelsPerLy: number) {
  const detail = THREE.MathUtils.smoothstep(radiusLy * projectedPixelsPerLy, 12, 64);
  return detail * detail;
}

function updateGalaxyClouds(unitLy: number) {
  if (!camera || !milkyWayPoints || !milkyWayMat) return;
  const focalLengthPx = camera.projectionMatrix.elements[5] * (containerRef.value?.clientHeight ?? 0) / 2;
  milkyWayPoints.visible = false;
  const nearAndromeda = (lockedBody ?? props.selectedBody)?.id === 'andromeda';
  galaxyCloudGroup.visible = props.showGalaxyLayer && (camDistLy > 15_000 || nearAndromeda);
  if (catalogGalaxyPoints) {
    const count = camDistLy >= DISTANT_GALAXY_LAYER_MIN_DIST_LY ? props.catalog.galaxies.length : localGalaxyCount.value;
    catalogGalaxyPoints.visible = props.showGalaxyLayer && camDistLy >= LOCAL_GALAXY_LAYER_MIN_DIST_LY && count > 0;
    catalogGalaxyPoints.geometry.setDrawRange(0, count);
  }
  if (camDistLy <= 350 && !galaxyCloudGroup.visible) return;

  // Each reference frame is affine at a given epoch. Move the whole point cloud with its
  // object matrix, leaving vertex buffers resident on the GPU as the camera moves.
  const ctx = getFrameContext();
  const frame = props.referenceFrame;
  const origin = transformToFrame([0, 0, 0], frame, ctx);
  frameLyToScene(origin, unitLy, galaxyPosition);
  const milkyWayDistanceLy = camera.position.distanceTo(galaxyPosition) * unitLy;
  // The Sun's position is close enough to the Galactic center at distances where the detail fades.
  const milkyWayDetail = galaxyDetailOpacity(52_000, focalLengthPx / Math.max(milkyWayDistanceLy, 1));
  milkyWayPoints.visible = props.showStarField && camDistLy > 350 && milkyWayDetail > 0;
  const x = transformToFrame([1, 0, 0], frame, ctx);
  const y = transformToFrame([0, 1, 0], frame, ctx);
  const z = transformToFrame([0, 0, 1], frame, ctx);
  galaxyBasis.set(
    (x[0] - origin[0]) / unitLy, (y[0] - origin[0]) / unitLy, (z[0] - origin[0]) / unitLy, 0,
    (x[2] - origin[2]) / unitLy, (y[2] - origin[2]) / unitLy, (z[2] - origin[2]) / unitLy, 0,
    (origin[1] - x[1]) / unitLy, (origin[1] - y[1]) / unitLy, (origin[1] - z[1]) / unitLy, 0,
    0, 0, 0, 1,
  );
  if (catalogGalaxyPoints?.visible) {
    catalogGalaxyPoints.matrix.copy(galaxyBasis).setPosition(galaxyPosition);
    catalogGalaxyPoints.matrixWorldNeedsUpdate = true;
  }

  if (milkyWayPoints.visible) {
    milkyWayMat.opacity = Math.min(0.68, (camDistLy - 350) / 3500) * milkyWayDetail;
    milkyWayPoints.matrix.copy(galaxyBasis).setPosition(galaxyPosition);
    milkyWayPoints.matrixWorldNeedsUpdate = true;
  }
  if (galaxyCloudGroup.visible) {
    for (const { id, center, radiusLy, basis, points } of galaxyClouds) {
      frameLyToScene(transformToFrame(center, frame, ctx), unitLy, galaxyPosition);
      const distanceLy = camera.position.distanceTo(galaxyPosition) * unitLy;
      const detail = galaxyDetailOpacity(radiusLy, focalLengthPx / Math.max(distanceLy, 1));
      const isAndromeda = id === 'andromeda';
      const imageVisible = isAndromeda && andromedaImage?.visible;
      points.visible = (isAndromeda || camDistLy > 15_000) && detail > 0;
      if (!points.visible && !imageVisible) continue;
      points.matrix.copy(galaxyBasis);
      if (basis) points.matrix.multiply(basis);
      points.matrix.setPosition(galaxyPosition);
      points.matrixWorldNeedsUpdate = true;
      let imageWeight = 0;
      if (imageVisible && andromedaImage) {
        galaxyViewDirection.subVectors(camera.position, galaxyPosition).normalize();
        galaxyDiskNormal.setFromMatrixColumn(points.matrix, 2).normalize();
        const facing = galaxyDiskNormal.dot(galaxyViewDirection);
        const angleBlend = THREE.MathUtils.smoothstep(facing, 0.06, 0.25) *
          (1 - THREE.MathUtils.smoothstep(facing, 0.58, 0.96));
        const distanceBlend = THREE.MathUtils.smoothstep(distanceLy, 35_000, 110_000) *
          (1 - THREE.MathUtils.smoothstep(distanceLy, 430_000, 1_150_000));
        imageWeight = angleBlend * distanceBlend;
        andromedaImage.visible = imageWeight > 0.002;
        andromedaImage.material.opacity = 0.92 * imageWeight;
        andromedaImage.matrix.copy(points.matrix);
        andromedaImage.matrixWorldNeedsUpdate = true;
      }
      points.material.opacity = detail * (isAndromeda ? 0.82 - 0.60 * imageWeight : 0.72);
    }
  }
}

function rebuildCatalogGalaxyPoints() {
  if (!scene) return;
  if (catalogGalaxyPoints) {
    scene.remove(catalogGalaxyPoints);
    catalogGalaxyPoints.geometry.dispose();
    catalogGalaxyPoints.material.dispose();
    catalogGalaxyPoints = undefined;
  }
  if (props.catalog.galaxies.length === 0) return;

  const positions = new Float32Array(props.catalog.galaxies.length * 3);
  for (const [index, galaxy] of props.catalog.galaxies.entries()) {
    const position = galaxy.posLy.every(Number.isFinite) ? galaxy.posLy : [0, 0, 0] as Vec3;
    positions.set(position, index * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  catalogGalaxyPoints = new THREE.Points(geometry, new THREE.PointsMaterial({
    color: '#a5b4fc',
    size: 6,
    sizeAttenuation: false,
    map: getCrispStarTexture(),
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  }));
  catalogGalaxyPoints.matrixAutoUpdate = false;
  cockpitAberration.attach(catalogGalaxyPoints);
  scene.add(catalogGalaxyPoints);
}

/**
 * Update Solar System True 1:1 Scale Meshes + Automatic Frustum & Angular-Size LOD Culling!
 */
function updateSolarSystemFrame(unitLy: number): { visible: number; culled: number } {
  let visible = 0;
  let culled = 0;
  const h = containerRef.value?.clientHeight || 800;
  const fovRad = ((camera?.fov ?? 50) * Math.PI) / 180;
  const pxPerRad = h / (2 * Math.tan(fovRad * 0.5));

  const showSolarRange = camDistLy < 0.08; // Beyond ~5,000 AU, cull all planetary 3D meshes!
  for (const { points, inner, outer } of fields) {
    const au = camDistLy / AU_IN_LY;
    points.visible =
      props.showSolarModels &&
      au > inner * 0.08 &&
      au < outer * 14 &&
      Math.hypot(...targetIcrsLy) < (outer + au * 2) * AU_IN_LY;
    if (!points.visible) continue;
    const origin = icrsToScene([0, 0, 0], unitLy, points.position);
    const axis = (v: Vec3) => icrsToScene(v, unitLy).sub(origin).normalize();
    points.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(axis([1, 0, 0]), axis([0, 1, 0]), axis([0, 0, 1])),
    );
    points.scale.setScalar(AU_IN_LY / unitLy);
    points.material.opacity =
      (inner > 100 ? 0.31 : 0.58) * Math.min(1, au / inner, (outer * 3) / au);
  }
  const showOrbitRange = props.showOrbits && camDistLy > 0.0000015 && camDistLy < 0.03;
  orbitsGroup.visible = props.showOrbits && camDistLy < 0.03;

  const tmpPos = new THREE.Vector3();
  const sphereBound = new THREE.Sphere();
  const orientationMatrix = new THREE.Matrix4();
  const scenePrime = new THREE.Vector3();
  const scenePole = new THREE.Vector3();
  const sceneWest = new THREE.Vector3();
  const ctx = showSolarRange ? getFrameContext() : undefined;
  const frameOrigin = ctx ? transformToFrame([0, 0, 0], props.referenceFrame, ctx) : undefined;

  for (const node of planetNodes) {
    // Update sun point light position
    if (node.body.id === 'sol' && sunLight) {
      icrsToScene(node.body.posLy, unitLy, tmpPos);
      sunLight.position.copy(tmpPos);
    }

    if (!showSolarRange) {
      node.group.visible = false;
      culled++;
      continue;
    }

    icrsToScene(node.body.posLy, unitLy, tmpPos);
    const boost = Math.max(1, props.planetScaleBoost);
    const stationBoost = node.body.kind === 'station' ? 30 : 1;
    const rScene = ((node.radiusKm / LY_IN_KM) / unitLy) * (node.body.id === 'sol' ? Math.min(boost, 6) : boost) * stationBoost;
    const distToCam = camera ? Math.max(0.001, tmpPos.distanceTo(camera.position)) : 100;
    const pxDiameter = (2 * rScene / distToCam) * pxPerRad;

    sphereBound.set(tmpPos, Math.max(rScene * 2.5, 0.2));
    const inFrustum = cockpitAberration.beta.value > 0 || frustum.intersectsSphere(sphereBound);

    // True 1:1 LOD culling: only draw 3D textured sphere if in frustum AND >= 1.8px wide!
    if (props.showSolarModels && inFrustum && pxDiameter >= 1.8) {
      node.group.visible = true;
      node.group.position.copy(tmpPos);
      node.group.scale.setScalar(rScene);
      const orientation = bodyOrientationIcrs(node.body.id, props.simEpochMs);
      if (orientation && ctx && frameOrigin) {
        const prime = transformToFrame(orientation.prime, props.referenceFrame, ctx);
        const pole = transformToFrame(orientation.pole, props.referenceFrame, ctx);
        scenePrime.set(prime[0] - frameOrigin[0], prime[2] - frameOrigin[2], frameOrigin[1] - prime[1]).normalize();
        scenePole.set(pole[0] - frameOrigin[0], pole[2] - frameOrigin[2], frameOrigin[1] - pole[1]).normalize();
        sceneWest.crossVectors(scenePrime, scenePole).normalize();
        orientationMatrix.makeBasis(scenePrime, scenePole, sceneWest);
        node.group.quaternion.setFromRotationMatrix(orientationMatrix);
      }
      visible++;
    } else {
      node.group.visible = false;
      culled++;
    }

    // Update orbital ellipses only when in orbit-visible scale range
    // Note: In inertial/rotating Principia frames, each sample point is evaluated at its own future timestamp!
    if (orbitsGroup.visible && node.orbitLine && node.orbitPointsLy && node.body.orbit) {
      const orbit = node.body.orbit;
      const parent = orbit.parentId === 'sol' ? null : props.catalog.byId.get(orbit.parentId);
      if (parent) {
        icrsToScene(parent.posLy, unitLy, tmpPos);
        const sceneRadius = (orbit.aAU * AU_IN_LY * (1 + orbit.e)) / unitLy;
        const centerDistance = camera ? tmpPos.distanceTo(camera.position) : CAM_SCENE_RADIUS;
        sphereBound.set(tmpPos, sceneRadius);
        node.orbitLine.visible =
          (sceneRadius / Math.max(0.001, centerDistance)) * pxPerRad >= 3 &&
          (cockpitAberration.beta.value > 0 || frustum.intersectsSphere(sphereBound));
        if (!node.orbitLine.visible) continue;
      } else if (!showOrbitRange) {
        node.orbitLine.visible = false;
        continue;
      }
      if (updateMissionBodyOrbit(node.orbitLine, node.body, unitLy)) continue;
      node.orbitLine.visible = true;
      const attr = node.orbitLine.geometry.attributes.position as THREE.BufferAttribute;
      const dst = attr.array as Float32Array;
      const isPrincipiaMovingFrame =
        props.referenceFrame === 'geocentric_equatorial' ||
        props.referenceFrame === 'earth_moon_rotating' ||
        props.referenceFrame === 'sun_earth_rotating' ||
        props.referenceFrame === 'sun_mars_rotating';
      const periodMs = node.body.orbit.periodYears * 365.25 * 86400 * 1000;
      const nPts = node.orbitPointsLy.length;

      for (let i = 0; i < nPts; i++) {
        if (parent) {
          const [x, y, z] = node.orbitPointsLy[i]!;
          icrsToScene([parent.posLy[0] + x, parent.posLy[1] + y, parent.posLy[2] + z], unitLy, tmpPos);
        } else if (isPrincipiaMovingFrame) {
          const tSampleMs = props.simEpochMs + (i / (nPts - 1)) * periodMs;
          const posAtT = getSolarBodyPosAtMs(node.body.id, tSampleMs);
          icrsToScene(posAtT, unitLy, tmpPos, tSampleMs);
        } else {
          icrsToScene(node.orbitPointsLy[i]!, unitLy, tmpPos);
        }
        dst[i * 3] = tmpPos.x;
        dst[i * 3 + 1] = tmpPos.y;
        dst[i * 3 + 2] = tmpPos.z;
      }
      attr.needsUpdate = true;
      computeSafeBoundingSphere(node.orbitLine.geometry, 'solar orbit');
    }
  }

  return { visible, culled };
}

/**
 * Classify a star's visual archetype from its real MK spectral type & luminosity class.
 */
function classifyStarVisualKind(body: CelestialBody): StarVisualKind {
  const sp = (body.spect ?? '').trim();
  if (/^(NS|PULSAR)/i.test(sp) || /neutron star|pulsar/i.test(`${body.name} ${body.note ?? ''}`)) return 'neutron_star';
  if (/^D[A-Z0-9]?/i.test(sp)) return 'white_dwarf';
  const spectralClass = sp[0]?.toUpperCase();
  const luminosityClass = sp.match(/Ia\+|Ia0|Iab|Ib|Ia|II|III|IV|V/i)?.[0]?.toUpperCase();
  if (luminosityClass && ['I', 'IA+', 'IA0', 'IAB', 'IB', 'IA'].includes(luminosityClass)) {
    if (spectralClass === 'M' || spectralClass === 'K') return 'supergiant_red';
    if (spectralClass === 'F' || spectralClass === 'G') return 'supergiant_yellow';
    return 'supergiant_blue';
  }
  if (luminosityClass === 'II' || luminosityClass === 'III') {
    if (spectralClass === 'M' || spectralClass === 'K') return 'giant_red';
    return 'giant_yellow';
  }
  if (/^[OB]/i.test(sp)) return 'blue_hot';
  if (/^[AF]/i.test(sp)) return 'white_hot';
  if (/^K/i.test(sp)) return 'orange_dwarf';
  if (/^M/i.test(sp)) return 'red_dwarf';
  return 'main_seq';
}

/**
 * Estimate physical radius (km) for any non-Solar body using authentic MK spectral & luminosity classes!
 */
function estimateBodyRadiusKm(body: CelestialBody): number {
  if (body.radiusKm) return body.radiusKm;
  if (body.orbit?.radiusKm) return body.orbit.radiusKm;
  if (body.category === 'black_hole') {
    if (body.massSolar && body.massSolar > 0) return body.massSolar * 2.95325;
    if (body.id === 'gargantua') return 150_000_000;
    if (body.id === 'sgr-a') return 12_000_000;
    return 1_500_000;
  }

  const R_SUN = 696_340;
  const sp = (body.spect ?? '').trim();

  if (/^(NS|PULSAR)/i.test(sp) || /neutron star|pulsar/i.test(`${body.name} ${body.note ?? ''}`)) return 12;
  // White Dwarf (Earth-sized!)
  if (/^D[A-Z0-9]?/i.test(sp)) return 8_500;

  // Luminosity Class I (Hypergiants & Supergiants — Betelgeuse, Rigel, Stephenson 2-18, UY Scuti)
  if (/Ia\+|Ia0/.test(sp)) {
    if (/^[KM]/i.test(sp)) return R_SUN * 1200; // Extreme red hypergiant
    return R_SUN * 180; // Yellow/blue hypergiant (Rho Cas / Pistol Star)
  }
  if (/Iab|Ia|Ib|\bI\b/.test(sp) || /[0-9]I($|[^IV])/.test(sp)) {
    if (/^M/i.test(sp)) return R_SUN * 750; // Red supergiant (Betelgeuse, Antares)
    if (/^K/i.test(sp)) return R_SUN * 220;
    if (/^[FG]/i.test(sp)) return R_SUN * 80; // Polaris, Canopus-like
    return R_SUN * 65; // Blue supergiant (Rigel, Deneb)
  }

  // Luminosity Class II / III (Bright Giants & Giants — Arcturus, Aldebaran, Capella)
  if (/II($|[^I])/.test(sp)) return R_SUN * 45;
  if (/III/.test(sp)) {
    if (/^M/i.test(sp)) return R_SUN * 55;
    if (/^K/i.test(sp)) return R_SUN * 25;
    return R_SUN * 12;
  }

  // Luminosity Class IV (Subgiants)
  if (/IV/.test(sp)) return R_SUN * 2.4;

  // Main Sequence (V) by spectral letter
  if (/^O/i.test(sp)) return R_SUN * 12;
  if (/^B/i.test(sp)) return R_SUN * 4.5;
  if (/^A/i.test(sp)) return R_SUN * 1.85;
  if (/^F/i.test(sp)) return R_SUN * 1.3;
  if (/^G/i.test(sp)) return R_SUN * 1.0;
  if (/^K/i.test(sp)) return R_SUN * 0.74;
  if (/^M/i.test(sp)) return R_SUN * 0.24;
  return R_SUN;
}

function createRingGeometry(inner: number, outer: number, thickness: number, segments = 96): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness, bevelEnabled: false, curveSegments: segments, steps: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -thickness / 2, 0);
  // Radial UVs so the band texture runs from inner to outer edge.
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const r = Math.hypot(position.getX(i), position.getZ(i));
    uv.setXY(i, (r - inner) / (outer - inner), 0.5);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const proceduralRingTextures = new Map<string, THREE.Texture>();
function getProceduralRingTexture(color: string): THREE.Texture {
  const cached = proceduralRingTextures.get(color);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 32);
    let seed = 17;
    const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let x = 0; x < 512; x++) {
      // Radial bands with gaps; alpha varies so the ring reads as layered dust.
      const band = 0.35 + 0.65 * Math.abs(Math.sin(x * 0.045 + Math.sin(x * 0.013) * 2.2));
      const gap = Math.sin(x * 0.11) > 0.92 ? 0.15 : 1;
      const alpha = band * gap * (0.35 + rand() * 0.65);
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.fillRect(x, 0, 1, 32);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  proceduralRingTextures.set(color, texture);
  return texture;
}

/**
 * Lazily build a procedural 3D model for any star, exoplanet, sci-fi planet, or black hole!
 */
const debrisIds = new Set(['aaron-halo', 'marisol-belt', 'velsers-ring-sw']);
function isDebris(body: CelestialBody) {
  return !!body.orbit && (debrisIds.has(body.id) || body.id.includes('asteroid-belt'));
}

function createDebris(body: CelestialBody) {
  const orbit = body.orbit!;
  const count = body.id === 'jarilo-asteroid-belt' ? 480 : 1600;
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1),
    new THREE.MeshBasicMaterial({
      color: body.color,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    }),
    count,
  );
  const transform = new THREE.Object3D();
  let seed = 17;
  for (const ch of body.id) seed = Math.imul(seed, 31) + ch.charCodeAt(0);
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const period = orbit.periodYears * 365.25 * 86400000;
  const width = body.id === 'aaron-halo' ? 0.015 : 0.105;
  for (let i = 0; i < count; i++) {
    const {
      posLy: [x, y, z],
    } = computeOrbitPositionLy(orbit, new Date(Date.UTC(2000, 0, 1, 12) + rand() * period));
    const k = (1 + (width * (rand() + rand() - 1)) / 2) / (orbit.aAU * AU_IN_LY);
    transform.position.set(x * k, z * k + (rand() - 0.5) * 0.009, -y * k);
    const r = 0.0009 + rand() ** 4 * 0.003;
    transform.scale.set(r, r * 0.64, r * 1.3);
    transform.rotation.set(rand() * 6, rand() * 6, rand() * 6);
    transform.updateMatrix();
    mesh.setMatrixAt(i, transform.matrix);
    mesh.setColorAt(i, new THREE.Color().setScalar(0.38 + rand() * 0.62));
  }
  return mesh;
}

function getOrCreateDynamicBodyModel(body: CelestialBody): DynamicBodyRenderEntry {
  const existing = dynamicBodyModels.get(body.id);
  if (existing) return existing;

  const radiusKm = estimateBodyRadiusKm(body);
  const group = new THREE.Group();
  let sphere: THREE.Mesh;
  let hdrBaseIntensity: number | undefined;
  let corona: THREE.Sprite | undefined;
  let coronaBaseColor: THREE.Color | undefined;
  let disk: THREE.Mesh | undefined;

  if (body.category === 'black_hole') {
    // Pitch-black Event Horizon + HDR Glowing Accretion Disk + Photon Ring
    sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 40, 32),
      new THREE.MeshBasicMaterial({ color: '#000000' }),
    );
    group.add(sphere);

    const diskGeom = new THREE.RingGeometry(1.45, 4.6, 96);
    const posAttr = diskGeom.attributes.position as THREE.BufferAttribute;
    const uvAttr = diskGeom.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const r = Math.hypot(posAttr.getX(i), posAttr.getY(i));
      uvAttr.setXY(i, (r - 1.45) / (4.6 - 1.45), 0.5);
    }
    hdrBaseIntensity = 2.4;
    disk = new THREE.Mesh(
      diskGeom,
      new THREE.MeshBasicMaterial({
        map: getAccretionDiskTexture(),
        color: new THREE.Color().setScalar(props.hdrEnabled ? hdrBaseIntensity : 1.0),
        side: THREE.DoubleSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    disk.rotation.x = Math.PI / 2 - 0.25;
    group.add(disk);

    // Lensed vertical photon halo (Interstellar Gargantua signature!)
    coronaBaseColor = new THREE.Color('#fb923c');
    corona = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getSolarCoronaTexture(),
        color: coronaBaseColor.clone().multiplyScalar(props.hdrEnabled ? 1.65 : 1.0),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    corona.scale.set(4.2, 4.2, 1);
    group.add(corona);
  } else if (body.kind === 'station' || body.id === 'stranger-ow') {
    sphere = createStationModel(body.id, body.color);
    group.add(sphere);
  } else if (body.id === 'brittle-hollow-black-hole-ow' || body.id === 'white-hole-ow') {
    sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), new THREE.MeshBasicMaterial({
      color: body.id === 'white-hole-ow' ? '#eff5ff' : '#08070b',
    }));
    group.add(sphere);
  } else if (isDebris(body)) {
    sphere = createDebris(body);
    group.add(sphere);
  } else if (body.kind === 'ring') {
    // Real thickness: an extruded annulus (top/bottom faces + inner/outer walls).
    const texture = getProceduralRingTexture(body.color || '#a9a79c');
    const ringGeom = createRingGeometry(0.55, 1, 0.04, 128);
    sphere = new THREE.Mesh(ringGeom, new THREE.MeshStandardMaterial({
      map: texture, color: body.color || '#a9a79c', side: THREE.DoubleSide,
      transparent: true, opacity: 0.92, depthWrite: false, roughness: 0.9, metalness: 0,
    }));
    group.add(sphere);
  } else if (body.kind === 'asteroid') {
    sphere = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: body.color || '#8d8b85', roughness: 0.95, metalness: 0.02 }),
    );
    group.add(sphere);
  } else if ((body.category === 'exoplanet' || body.category === 'scifi_planet') && body.kind !== 'star') {
    // Procedural lit 3D planet globe + subtle atmospheric rim
    sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 40, 32),
      new THREE.MeshStandardMaterial({
        map: body.id.endsWith('-endfield') ? talosSurface(body.id) : getProceduralExoTexture(body.id, body.color),
        roughness: 0.76,
        metalness: 0.06,
      }),
    );
    group.add(sphere);
    if (body.id.endsWith('-endfield')) talosDetails(body.id, sphere);
    if (!body.id.endsWith('-endfield') || body.id === 'talos-ii-endfield' || body.kind === 'gas_giant') {
      group.add(createAtmosphereMesh(body.color || '#60a5fa', 0.45));
    }
  } else {
    // Star modeled by authentic MK Spectral & Luminosity Class with physical HDR radiance!
    const kind = classifyStarVisualKind(body);
    const intensityByKind: Record<StarVisualKind, number> = {
      neutron_star: 5.2,
      white_dwarf: 4.2,
      supergiant_blue: 4.1,
      blue_hot: 3.6,
      supergiant_yellow: 3.3,
      white_hot: 3.2,
      supergiant_red: 2.9,
      giant_yellow: 2.8,
      giant_red: 2.6,
      orange_dwarf: 2.0,
      red_dwarf: 1.75,
      main_seq: 2.55,
    };
    hdrBaseIntensity = intensityByKind[kind];
    const starTex = getStarSurfaceTexture(kind, body.color || '#ffe4b5');
    sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 44, 32),
      new THREE.MeshBasicMaterial({
        map: starTex,
        color: new THREE.Color().setScalar(props.hdrEnabled ? hdrBaseIntensity : 1.0),
        toneMapped: false,
      }),
    );
    group.add(sphere);

    // Chromosphere / Extended Stellar Envelope for Supergiants & Hot O/B Stars
    if (kind === 'supergiant_red' || kind === 'giant_red') {
      group.add(createAtmosphereMesh('#ff5a1f', 0.72));
    } else if (kind === 'blue_hot' || kind === 'supergiant_blue') {
      group.add(createAtmosphereMesh('#60a5fa', 0.8));
    } else if (kind === 'supergiant_yellow' || kind === 'giant_yellow') {
      group.add(createAtmosphereMesh('#ffd166', 0.68));
    } else if (kind === 'white_dwarf') {
      group.add(createAtmosphereMesh('#e0f2fe', 0.85));
    } else if (kind === 'neutron_star') {
      group.add(createAtmosphereMesh('#67e8f9', 0.9));
    }

    const coronaScaleByKind: Record<StarVisualKind, number> = {
      neutron_star: 5.8,
      white_dwarf: 7.5,
      supergiant_blue: 7,
      blue_hot: 6.2,
      supergiant_yellow: 5.6,
      white_hot: 5.4,
      supergiant_red: 5.2,
      giant_yellow: 4.8,
      giant_red: 4.6,
      orange_dwarf: 4.8,
      red_dwarf: 4.8,
      main_seq: 4.8,
    };
    const coronaScale = coronaScaleByKind[kind];
    coronaBaseColor = new THREE.Color(body.color || '#ffe4b5');
    corona = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getSolarCoronaTexture(),
        color: coronaBaseColor.clone().multiplyScalar(props.hdrEnabled ? 1.55 : 1.0),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: kind === 'red_dwarf' || kind === 'orange_dwarf' ? 0.62 : 0.82,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    corona.scale.set(coronaScale, coronaScale, 1);
    group.add(corona);
  }

  dynamicBodiesGroup.add(group);
  cockpitAberration.attach(group);
  const entry: DynamicBodyRenderEntry = {
    group,
    sphere,
    radiusKm,
    ...(hdrBaseIntensity !== undefined ? { hdrBaseIntensity } : {}),
    ...(corona ? { corona } : {}),
    ...(coronaBaseColor ? { coronaBaseColor } : {}),
    ...(disk ? { disk } : {}),
  };
  dynamicBodyModels.set(body.id, entry);
  return entry;
}

/**
 * On-demand Frustum & LOD-culled 3D model updater for non-Solar stars, exoplanets, sci-fi worlds, and black holes!
 */
function updateDynamicBodyModels(unitLy: number, dt: number): number {
  let visibleCount = 0;
  // First hide all existing dynamic models
  for (const m of dynamicBodyModels.values()) {
    m.group.visible = false;
  }
  if (localStarLight) localStarLight.intensity = 0;

  // Only inspect when zoomed close enough (< 1.0 ly) to potentially resolve a star/planet/black hole
  if (camDistLy > 1.0) return 0;

  const h = containerRef.value?.clientHeight || 800;
  const fovRad = ((camera?.fov ?? 50) * Math.PI) / 180;
  const pxPerRad = h / (2 * Math.tan(fovRad * 0.5));
  const tmpPos = new THREE.Vector3();
  const sphereBound = new THREE.Sphere();

  const candidates: CelestialBody[] = [...props.catalog.exoplanets, ...props.catalog.deepSpaceBodies];
  if (lockedBody && !candidates.some((c) => c.id === lockedBody!.id) && lockedBody.orbit?.parentId !== 'sol') {
    candidates.push(lockedBody);
  }
  if (
    props.selectedBody &&
    !candidates.some((c) => c.id === props.selectedBody!.id) &&
    props.selectedBody.orbit?.parentId !== 'sol'
  ) {
    candidates.push(props.selectedBody);
  }

  // Also include the host star of any nearby exoplanet so it illuminates its planets!
  for (const exo of props.catalog.exoplanets) {
    const dToCam = Math.hypot(
      exo.posLy[0] - targetIcrsLy[0],
      exo.posLy[1] - targetIcrsLy[1],
      exo.posLy[2] - targetIcrsLy[2],
    );
    if (dToCam < camDistLy * 4 && exo.orbit) {
      const host = props.catalog.byId.get(exo.orbit.parentId);
      if (host && !candidates.some((c) => c.id === host.id)) {
        candidates.push(host);
      }
      if (host && localStarLight) {
        const lightSource = exo.id.endsWith('-endfield') ? props.catalog.byId.get('talos-system-endfield') ?? host : host;
        icrsToScene(lightSource.posLy, unitLy, tmpPos);
        localStarLight.position.copy(tmpPos);
        localStarLight.color.set(lightSource.color || '#fff4e0');
        localStarLight.intensity = 3.2;
      }
    }
  }

  for (const body of candidates) {
    if (!bodyLayerVisible(body)) continue;
    if (body.isBarycenter) continue;
    if (isSolarSystemEphemerisBody(body.id)) continue;
    if (
      body.category === 'local_group' ||
      body.category === 'scifi_galaxy' ||
      body.category === 'galaxy' ||
      body.category === 'star_cluster' ||
      body.category === 'nebula'
    ) {
      continue;
    }

    const belt = isDebris(body) ? body.orbit : undefined;
    const center = belt ? props.catalog.byId.get(belt.parentId)?.posLy : body.posLy;
    if (!center) continue;
    const extent = belt ? belt.aAU * AU_IN_LY : 0;
    const dToTarget = Math.hypot(
      center[0] - targetIcrsLy[0],
      center[1] - targetIcrsLy[1],
      center[2] - targetIcrsLy[2],
    );
    if (dToTarget > camDistLy * 6 + extent * 1.2) continue;

    icrsToScene(center, unitLy, tmpPos);
    const radiusKm = estimateBodyRadiusKm(body);
    const isPlanet = body.category === 'exoplanet' || body.category === 'scifi_planet';
    const rScene = belt
      ? extent / unitLy
      : (radiusKm / LY_IN_KM / unitLy) * (isPlanet ? Math.max(1, props.planetScaleBoost) : 1);
    const distToCam = camera ? Math.max(0.001, tmpPos.distanceTo(camera.position)) : 100;
    const pxDiameter = ((2 * rScene) / distToCam) * pxPerRad;

    sphereBound.set(tmpPos, Math.max(rScene * 4.0, 0.25));
    if (pxDiameter >= 1.8 && (cockpitAberration.beta.value > 0 || frustum.intersectsSphere(sphereBound))) {
      const model = getOrCreateDynamicBodyModel(body);
      model.group.visible = true;
      model.group.position.copy(tmpPos);
      model.group.scale.setScalar(rScene);
      if (!belt) model.sphere.rotation.y += dt * 0.08;
      visibleCount++;
    }
  }

  return visibleCount;
}

function updateAndromedaImage(unitLy: number) {
  if (!andromedaImage || !camera) return;
  andromedaImage.visible = false;
  const body = lockedBody ?? props.selectedBody;
  if (!props.showObservationImages || !props.showGalaxyLayer || body?.id !== 'andromeda') return;
  const imageUrl = ANDROMEDA_DISK.textureUrl;
  if (camDistLy > ANDROMEDA_DISK.imageWidthLy * 12) return;

  icrsToScene(body.posLy, unitLy, galaxyPosition);
  if (galaxyPosition.distanceTo(camera.position) > CAM_SCENE_RADIUS * 12) return;

  let texture = messierTextures.get(imageUrl);
  if (!texture) {
    texture = new THREE.TextureLoader().load(imageUrl);
    texture.colorSpace = THREE.SRGBColorSpace;
    messierTextures.set(imageUrl, texture);
  }
  const source = texture.image as HTMLImageElement | undefined;
  if (!source?.naturalWidth || !source.naturalHeight) return;

  if (andromedaImage.material.map !== texture) {
    const { imageWidthLy, inclinationDeg } = ANDROMEDA_DISK;
    const height = imageWidthLy * source.naturalHeight / source.naturalWidth;
    const foreshortening = Math.cos(THREE.MathUtils.degToRad(inclinationDeg));
    const positions = andromedaImage.geometry.getAttribute('position');
    const uv = andromedaImage.geometry.getAttribute('uv');
    for (let i = 0; i < positions.count; i++) {
      const right = (uv.getX(i) - 0.5) * imageWidthLy;
      const up = (uv.getY(i) - 0.5) * height;
      positions.setXYZ(i, right, up / foreshortening, 0);
    }
    positions.needsUpdate = true;
    computeSafeBoundingSphere(andromedaImage.geometry, 'Andromeda image');
    andromedaImage.material.map = texture;
    andromedaImage.material.needsUpdate = true;
  }
  andromedaImage.visible = true;
}

const GAL_TO_EQ_MAT: readonly [Vec3, Vec3, Vec3] = [
  [-0.0548755604, 0.4941094279, -0.867666149],
  [-0.8734370902, -0.44482963, -0.1980763734],
  [-0.4838350155, 0.7469822445, 0.4559837762],
];

const EQ_TO_GAL_MAT: readonly [Vec3, Vec3, Vec3] = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
];

/**
 * Sample a realistic 3D galactic orbit (azimuthal rotation + vertical disk oscillation) around Sagittarius A*
 * for any star in the Milky Way (including Sol's 230 Myr Galactic Year orbit!).
 */
function sampleGalacticStarOrbitIcrs(starPosIcrs: Vec3, samples = 128): Vec3[] {
  // Convert star position to Sun-centered Galactic, then shift to Galactic-Center-centered (Sgr A* at +26670, 0, 0)
  const gx = EQ_TO_GAL_MAT[0][0] * starPosIcrs[0] + EQ_TO_GAL_MAT[0][1] * starPosIcrs[1] + EQ_TO_GAL_MAT[0][2] * starPosIcrs[2];
  const gy = EQ_TO_GAL_MAT[1][0] * starPosIcrs[0] + EQ_TO_GAL_MAT[1][1] * starPosIcrs[1] + EQ_TO_GAL_MAT[1][2] * starPosIcrs[2];
  const gz = EQ_TO_GAL_MAT[2][0] * starPosIcrs[0] + EQ_TO_GAL_MAT[2][1] * starPosIcrs[1] + EQ_TO_GAL_MAT[2][2] * starPosIcrs[2];

  const cx = gx - 26670;
  const cy = gy;
  const rCyl = Math.max(500, Math.hypot(cx, cy));
  const phi0 = Math.atan2(cy, cx);
  const zAmp = Math.max(320, Math.abs(gz) + 280);

  const out: Vec3[] = [];
  for (let i = 0; i <= samples; i++) {
    const f = i / samples;
    const phi = phi0 + f * Math.PI * 2;
    // Subtle radial epicycle (~3%) + ~3.5 vertical disk oscillations per galactic year
    const r = rCyl * (1 + 0.03 * Math.sin(f * Math.PI * 2 * 1.41));
    const sx = r * Math.cos(phi) + 26670;
    const sy = r * Math.sin(phi);
    const sz = zAmp * Math.cos(f * Math.PI * 2 * 3.5);

    out.push([
      GAL_TO_EQ_MAT[0][0] * sx + GAL_TO_EQ_MAT[0][1] * sy + GAL_TO_EQ_MAT[0][2] * sz,
      GAL_TO_EQ_MAT[1][0] * sx + GAL_TO_EQ_MAT[1][1] * sy + GAL_TO_EQ_MAT[1][2] * sz,
      GAL_TO_EQ_MAT[2][0] * sx + GAL_TO_EQ_MAT[2][1] * sy + GAL_TO_EQ_MAT[2][2] * sz,
    ]);
  }
  return out;
}

/**
 * Sample a 3D eccentric halo orbit for a satellite dwarf galaxy around a parent galaxy center (Milky Way Sgr A* or Andromeda M31).
 */
function sampleSatelliteGalaxyOrbitIcrs(
  satPosIcrs: Vec3,
  parentPosIcrs: Vec3,
  eccentricity = 0.25,
  samples = 96,
): Vec3[] {
  const rx = satPosIcrs[0] - parentPosIcrs[0];
  const ry = satPosIcrs[1] - parentPosIcrs[1];
  const rz = satPosIcrs[2] - parentPosIcrs[2];
  const r0 = Math.max(1000, Math.hypot(rx, ry, rz));

  // Build orbital plane basis containing vector (parent -> satellite) and an inclined pole
  const ux = rx / r0;
  const uy = ry / r0;
  const uz = rz / r0;
  const ref: Vec3 = Math.abs(uz) < 0.85 ? [0, 0.35, 0.94] : [0.94, 0.35, 0];
  let vx = ref[1] * uz - ref[2] * uy;
  let vy = ref[2] * ux - ref[0] * uz;
  let vz = ref[0] * uy - ref[1] * ux;
  const vLen = Math.hypot(vx, vy, vz) || 1;
  vx /= vLen;
  vy /= vLen;
  vz /= vLen;

  const a = r0 / (1 - eccentricity * 0.5);
  const p = a * (1 - eccentricity * eccentricity);

  const out: Vec3[] = [];
  for (let i = 0; i <= samples; i++) {
    const nu = (i / samples) * Math.PI * 2;
    const r = p / (1 + eccentricity * Math.cos(nu));
    const c = Math.cos(nu);
    const s = Math.sin(nu);
    out.push([
      parentPosIcrs[0] + r * (ux * c + vx * s),
      parentPosIcrs[1] + r * (uy * c + vy * s),
      parentPosIcrs[2] + r * (uz * c + vz * s),
    ]);
  }
  return out;
}

function updateGalacticAndHaloOrbits(unitLy: number) {
  const showGalactic = props.showOrbits && camDistLy > 8_000 && camDistLy < 4_500_000;
  galacticOrbitsGroup.visible = showGalactic;
  if (!showGalactic) return;

  const sgrA = props.catalog.deepSpaceBodies.find((b) => b.id === 'sgr-a');
  const m31 = props.catalog.deepSpaceBodies.find((b) => b.id === 'andromeda');
  if (!sgrA) return;

  const activeSpecs: Array<{ id: string; color: string; opacity: number; pts: Vec3[] }> = [];

  // 1. Sun's 230 Myr Galactic Orbit around Sgr A*
  if (camDistLy > 8_000 && camDistLy < 320_000) {
    activeSpecs.push({
      id: 'gal-sol',
      color: '#fbbf24',
      opacity: 0.34,
      pts: sampleGalacticStarOrbitIcrs([0, 0, 0], 128),
    });
  }

  // 2. Milky Way Satellite Dwarf Galaxies (LMC, SMC, Sgr dSph, Draco, Ursa Minor)
  if (camDistLy > 30_000 && camDistLy < 3_000_000) {
    const mwSats: Array<{ id: string; ecc: number }> = [
      { id: 'lmc', ecc: 0.32 },
      { id: 'smc', ecc: 0.38 },
      { id: 'sgr-dsph', ecc: 0.45 },
      { id: 'draco-dwarf', ecc: 0.28 },
      { id: 'umi-dwarf', ecc: 0.25 },
    ];
    for (const sat of mwSats) {
      const b = props.catalog.deepSpaceBodies.find((d) => d.id === sat.id);
      if (b) {
        activeSpecs.push({
          id: `sat-${b.id}`,
          color: b.color,
          opacity: 0.32,
          pts: sampleSatelliteGalaxyOrbitIcrs(b.posLy, sgrA.posLy, sat.ecc, 96),
        });
      }
    }
  }

  // 3. Andromeda Satellite Galaxies (M32, M110) + Milky Way <-> Andromeda Infall Line
  if (m31 && camDistLy > 250_000) {
    for (const satId of ['m32', 'm110']) {
      const b = props.catalog.deepSpaceBodies.find((d) => d.id === satId);
      if (b) {
        activeSpecs.push({
          id: `sat-${b.id}`,
          color: b.color,
          opacity: 0.35,
          pts: sampleSatelliteGalaxyOrbitIcrs(b.posLy, m31.posLy, 0.24, 72),
        });
      }
    }
    // Mutual Local Group infall trajectory (4.5 Gyr collision course!)
    const infallPts: Vec3[] = [];
    for (let i = 0; i <= 32; i++) {
      const f = i / 32;
      infallPts.push([
        sgrA.posLy[0] + (m31.posLy[0] - sgrA.posLy[0]) * f,
        sgrA.posLy[1] + (m31.posLy[1] - sgrA.posLy[1]) * f,
        sgrA.posLy[2] + (m31.posLy[2] - sgrA.posLy[2]) * f,
      ]);
    }
    activeSpecs.push({
      id: 'infall-mw-m31',
      color: '#c084fc',
      opacity: 0.3,
      pts: infallPts,
    });
  }

  // Hide unused lines
  const activeIds = new Set(activeSpecs.map((s) => s.id));
  for (const [k, line] of galacticOrbitLines.entries()) {
    if (!activeIds.has(k)) line.visible = false;
  }

  const tmp = new THREE.Vector3();
  for (const spec of activeSpecs) {
    let line = galacticOrbitLines.get(spec.id);
    if (!line || (line.geometry.attributes.position as THREE.BufferAttribute).count !== spec.pts.length) {
      if (line) {
        galacticOrbitsGroup.remove(line);
        line.geometry.dispose();
        (line.material as THREE.Material).dispose();
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(spec.pts.length * 3), 3));
      line = new THREE.Line(
        g,
        new THREE.LineBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: spec.opacity,
        }),
      );
      line.frustumCulled = false;
      galacticOrbitLines.set(spec.id, line);
      galacticOrbitsGroup.add(line);
    }
    line.visible = true;
    const attr = line.geometry.attributes.position as THREE.BufferAttribute;
    const dst = attr.array as Float32Array;
    for (let i = 0; i < spec.pts.length; i++) {
      icrsToScene(spec.pts[i]!, unitLy, tmp);
      dst[i * 3] = tmp.x;
      dst[i * 3 + 1] = tmp.y;
      dst[i * 3 + 2] = tmp.z;
    }
    attr.needsUpdate = true;
  }
}

/**
 * Rebuild crisp hairline trajectory, selected-body Principia orbit, & wormholes relative to current floating origin
 */
function updateDynamicVectors(unitLy: number) {
  let showLocalTransfer = false;
  // 1. Crisp Hairline Route Line (Principia timestamped frame transform!)
  if (activeRouteLine && activeRouteCurvePtsLy.length >= 2) {
    const attr = activeRouteLine.geometry.attributes.position as THREE.BufferAttribute;
    const dst = attr.array as Float32Array;
    const tmp = new THREE.Vector3();
    const baseEpochMs = props.activeRoute?.launchEpochMs ?? props.simEpochMs;
    const useTimestampTransform =
      props.referenceFrame === 'geocentric_equatorial' ||
      props.referenceFrame === 'body_inertial' ||
      props.referenceFrame === 'earth_moon_rotating' ||
      props.referenceFrame === 'sun_earth_rotating' ||
      props.referenceFrame === 'sun_mars_rotating';

    for (let i = 0; i < activeRouteCurvePtsLy.length; i++) {
      const tOffsetSec = activeRoutePointTimesSec[i] ?? 0;
      const tSampleMs = useTimestampTransform ? baseEpochMs + tOffsetSec * 1000 : props.simEpochMs;
      icrsToScene(activeRouteCurvePtsLy[i]!, unitLy, tmp, tSampleMs);
      dst[i * 3] = tmp.x;
      dst[i * 3 + 1] = tmp.y;
      dst[i * 3 + 2] = tmp.z;
    }
    const saturnTour = props.activeRoute?.id === 'cassini' && props.referenceFrame === 'body_inertial' &&
      props.customFrameOriginId === 'saturn';
    const visibleStart = saturnTour
      ? activeRoutePointTimesSec.findIndex((offset) => baseEpochMs + offset * 1000 >= Date.UTC(2004, 6, 1))
      : 0;
    activeRouteLine.geometry.setDrawRange(Math.max(0, visibleStart), activeRouteCurvePtsLy.length - Math.max(0, visibleStart));
    attr.needsUpdate = true;
    computeSafeBoundingSphere(activeRouteLine.geometry, 'active route');
  }

  // 1b. Selected Celestial Body Highlighted Orbit (Solar planets/Moon Principia orbit OR Star proper-motion trail!)
  if (selectedOrbitLine) {
    const sel = props.selectedBody;
    if (!sel) {
      selectedOrbitLine.visible = false;
    } else if (sel.orbit) {
      const isSolarOrbit =
        sel.orbit.parentId === 'sol' || sel.orbit.parentId === 'earth';
      selectedOrbitLine.visible = camDistLy < 0.15;
      if (selectedOrbitLine.visible) {
        if (updateMissionBodyOrbit(selectedOrbitLine, sel, unitLy)) {
          (selectedOrbitLine.material as THREE.LineBasicMaterial).color.set(sel.color);
        } else {
        const attr = selectedOrbitLine.geometry.attributes.position as THREE.BufferAttribute;
        const dst = attr.array as Float32Array;
        const tmp = new THREE.Vector3();
        const periodMs = sel.orbit.periodYears * 365.25 * 86400 * 1000;
        if (isSolarOrbit) {
          const isMovingFrame =
            props.referenceFrame === 'geocentric_equatorial' ||
            props.referenceFrame === 'earth_moon_rotating' ||
            props.referenceFrame === 'sun_earth_rotating' ||
            props.referenceFrame === 'sun_mars_rotating';
          const spanMs = isMovingFrame && sel.id !== 'moon' ? periodMs * 2.2 : periodMs;
          for (let i = 0; i < SELECTED_ORBIT_SAMPLES; i++) {
            const frac = i / (SELECTED_ORBIT_SAMPLES - 1);
            const tSampleMs = props.simEpochMs + frac * spanMs;
            const posAtT = getSolarBodyPosAtMs(sel.id, tSampleMs);
            icrsToScene(posAtT, unitLy, tmp, isMovingFrame ? tSampleMs : props.simEpochMs);
            dst[i * 3] = tmp.x;
            dst[i * 3 + 1] = tmp.y;
            dst[i * 3 + 2] = tmp.z;
          }
        } else {
          // Exoplanet / Sci-Fi planet (or moon of an exoplanet!) Keplerian orbit around its host!
          const host = props.catalog.byId.get(sel.orbit.parentId);
          if (host) {
            for (let i = 0; i < SELECTED_ORBIT_SAMPLES; i++) {
              const frac = i / (SELECTED_ORBIT_SAMPLES - 1);
              const { posLy: rel } = computeOrbitPositionLy(
                sel.orbit,
                new Date(props.simEpochMs + frac * periodMs),
              );
              icrsToScene(
                [host.posLy[0] + rel[0], host.posLy[1] + rel[1], host.posLy[2] + rel[2]],
                unitLy,
                tmp,
              );
              dst[i * 3] = tmp.x;
              dst[i * 3 + 1] = tmp.y;
              dst[i * 3 + 2] = tmp.z;
            }
          }
        }
        attr.needsUpdate = true;
        computeSafeBoundingSphere(selectedOrbitLine.geometry, 'selected orbit');
        (selectedOrbitLine.material as THREE.LineBasicMaterial).color.set(sel.color || '#38bdf8');
        }
      }
    } else if (sel.category === 'local_group' && sel.id !== 'andromeda' && sel.id !== 'm87') {
      // Selected Satellite Dwarf Galaxy -> highlight its 3D halo orbit around Milky Way (or M31 for M32/M110)!
      const parent =
        sel.id === 'm32' || sel.id === 'm110'
          ? props.catalog.deepSpaceBodies.find((d) => d.id === 'andromeda')
          : props.catalog.deepSpaceBodies.find((d) => d.id === 'sgr-a');
      if (parent && camDistLy > 5_000) {
        selectedOrbitLine.visible = true;
        const pts = sampleSatelliteGalaxyOrbitIcrs(sel.posLy, parent.posLy, 0.34, SELECTED_ORBIT_SAMPLES - 1);
        const attr = selectedOrbitLine.geometry.attributes.position as THREE.BufferAttribute;
        const dst = attr.array as Float32Array;
        const tmp = new THREE.Vector3();
        for (let i = 0; i < SELECTED_ORBIT_SAMPLES; i++) {
          icrsToScene(pts[i]!, unitLy, tmp);
          dst[i * 3] = tmp.x;
          dst[i * 3 + 1] = tmp.y;
          dst[i * 3 + 2] = tmp.z;
        }
        attr.needsUpdate = true;
        computeSafeBoundingSphere(selectedOrbitLine.geometry, 'selected orbit');
        (selectedOrbitLine.material as THREE.LineBasicMaterial).color.set(sel.color || '#60a5fa');
      } else {
        selectedOrbitLine.visible = false;
      }
    } else if (
      (sel.id === 'sol' ||
        sel.category === 'nearby_star' ||
        sel.category === 'bright_star' ||
        sel.category === 'exoplanet_host') &&
      sel.distLy < 130_000 &&
      camDistLy > 300
    ) {
      // Selected Star at Galactic scale -> highlight its full 3D Galactic Orbit around Sagittarius A*!
      selectedOrbitLine.visible = true;
      const pts = sampleGalacticStarOrbitIcrs(sel.posLy, SELECTED_ORBIT_SAMPLES - 1);
      const attr = selectedOrbitLine.geometry.attributes.position as THREE.BufferAttribute;
      const dst = attr.array as Float32Array;
      const tmp = new THREE.Vector3();
      for (let i = 0; i < SELECTED_ORBIT_SAMPLES; i++) {
        icrsToScene(pts[i]!, unitLy, tmp);
        dst[i * 3] = tmp.x;
        dst[i * 3 + 1] = tmp.y;
        dst[i * 3 + 2] = tmp.z;
      }
      attr.needsUpdate = true;
      computeSafeBoundingSphere(selectedOrbitLine.geometry, 'selected orbit');
      (selectedOrbitLine.material as THREE.LineBasicMaterial).color.set(sel.color || '#fbbf24');
    } else if (sel.velKmS && Math.hypot(sel.velKmS[0], sel.velKmS[1], sel.velKmS[2]) > 0.5) {
      // Nearby star real 3D space-velocity proper motion trajectory (±25,000 years)
      selectedOrbitLine.visible = camDistLy > 0.1 && camDistLy < 5000;
      if (selectedOrbitLine.visible) {
        const attr = selectedOrbitLine.geometry.attributes.position as THREE.BufferAttribute;
        const dst = attr.array as Float32Array;
        const tmp = new THREE.Vector3();
        const kmSPerLyYr = 3.33564e-6; // 1 km/s = 3.33564e-6 ly/yr
        for (let i = 0; i < SELECTED_ORBIT_SAMPLES; i++) {
          const dtYr = ((i / (SELECTED_ORBIT_SAMPLES - 1)) - 0.5) * 50_000;
          const p: Vec3 = [
            sel.posLy[0] + sel.velKmS[0] * kmSPerLyYr * dtYr,
            sel.posLy[1] + sel.velKmS[1] * kmSPerLyYr * dtYr,
            sel.posLy[2] + sel.velKmS[2] * kmSPerLyYr * dtYr,
          ];
          icrsToScene(p, unitLy, tmp);
          dst[i * 3] = tmp.x;
          dst[i * 3 + 1] = tmp.y;
          dst[i * 3 + 2] = tmp.z;
        }
        attr.needsUpdate = true;
        computeSafeBoundingSphere(selectedOrbitLine.geometry, 'selected orbit');
        (selectedOrbitLine.material as THREE.LineBasicMaterial).color.set('#60a5fa');
      }
    } else {
      selectedOrbitLine.visible = false;
    }
  }

  // 1c. Nearby Exoplanet / Sci-Fi Planetary System Orbits (auto-culled unless zoomed into that star system!)
  exoOrbitsGroup.visible = props.showOrbits && camDistLy < 0.08;
  if (exoOrbitsGroup.visible) {
    const tmp = new THREE.Vector3();
    for (const exo of props.catalog.exoplanets) {
      if (!exo.orbit) continue;
      const distToTarget = Math.hypot(
        exo.posLy[0] - targetIcrsLy[0],
        exo.posLy[1] - targetIcrsLy[1],
        exo.posLy[2] - targetIcrsLy[2],
      );
      let line = exoOrbitLines.get(exo.id);
      if (distToTarget > camDistLy * 4.5) {
        if (line) line.visible = false;
        continue;
      }
      const host = props.catalog.byId.get(exo.orbit.parentId);
      if (!host) continue;

      if (!line) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(73 * 3), 3));
        line = new THREE.Line(
          g,
          new THREE.LineBasicMaterial({
            color: exo.color,
            transparent: true,
            opacity: 0.45,
          }),
        );
        line.frustumCulled = false;
        exoOrbitLines.set(exo.id, line);
        exoOrbitsGroup.add(line);
      }
      line.visible = true;

      // Cache relative Keplerian ellipse points ONCE per exoplanet (zero per-frame Kepler solves!)
      let relPts = exoOrbitRelCache.get(exo.id);
      if (!relPts) {
        relPts = [];
        const periodMs = exo.orbit.periodYears * 365.25 * 86400 * 1000;
        const baseMs = Date.UTC(2000, 0, 1, 12, 0, 0);
        for (let i = 0; i <= 72; i++) {
          const { posLy: rel } = computeOrbitPositionLy(
            exo.orbit,
            new Date(baseMs + (i / 72) * periodMs),
          );
          relPts.push(rel);
        }
        exoOrbitRelCache.set(exo.id, relPts);
      }

      const attr = line.geometry.attributes.position as THREE.BufferAttribute;
      const dst = attr.array as Float32Array;
      const hx = host.posLy[0];
      const hy = host.posLy[1];
      const hz = host.posLy[2];
      for (let i = 0; i <= 72; i++) {
        const rel = relPts[i]!;
        icrsToScene([hx + rel[0], hy + rel[1], hz + rel[2]], unitLy, tmp);
        dst[i * 3] = tmp.x;
        dst[i * 3 + 1] = tmp.y;
        dst[i * 3 + 2] = tmp.z;
      }
      attr.needsUpdate = true;
    }
  }

  // 1d. Parked Spacecraft Circular Orbit Ring around Origin (visible in nbody_maneuver mode!)
  if (parkingOrbitLine) {
    const showPark =
      props.activeRoute?.mode === 'nbody_maneuver' &&
      !props.activeRoute.historical &&
      !props.activeRoute.patchedConics?.departure &&
      props.showOrbits &&
      Boolean(props.origin) &&
      camDistLy < 0.005;
    parkingOrbitLine.visible = showPark;
    if (showPark && props.origin) {
      const originRadiusKm =
        props.origin.orbit?.radiusKm ?? (props.origin.id === 'sol' ? 696_340 : 6371);
      const rParkLy = (originRadiusKm + Math.max(100, props.parkingAltKm ?? 400)) / LY_IN_KM;
      const originPosLy = props.origin.orbit
        ? getSolarBodyPosAtMs(props.origin.id, props.simEpochMs)
        : props.origin.posLy;
      const attr = parkingOrbitLine.geometry.attributes.position as THREE.BufferAttribute;
      const dst = attr.array as Float32Array;
      const tmp = new THREE.Vector3();
      for (let i = 0; i <= PARKING_ORBIT_SAMPLES; i++) {
        const ang = (i / PARKING_ORBIT_SAMPLES) * Math.PI * 2;
        const relEq = eclipticToEquatorial([rParkLy * Math.cos(ang), rParkLy * Math.sin(ang), 0]);
        icrsToScene(
          [originPosLy[0] + relEq[0], originPosLy[1] + relEq[1], originPosLy[2] + relEq[2]],
          unitLy,
          tmp,
        );
        dst[i * 3] = tmp.x;
        dst[i * 3 + 1] = tmp.y;
        dst[i * 3 + 2] = tmp.z;
      }
      attr.needsUpdate = true;
      computeSafeBoundingSphere(parkingOrbitLine.geometry, 'parking orbit');
    }
  }

  // 1e. KSP-Style Patched Conics at Departure & Arrival (Parking Orbit, Target Capture Ellipse, Hyperbolic Approach/Flyby + Pe/Ap!)
  activeConicPeApPoints = [];
  if (depOrbitLine) depOrbitLine.visible = false;
  if (depHyperbolaLine) depHyperbolaLine.visible = false;
  if (arrOrbitLine) arrOrbitLine.visible = false;
  if (arrHyperbolaLine) arrHyperbolaLine.visible = false;

  const route = props.activeRoute;
  const conics = route?.patchedConics;
  for (const line of waypointOrbitLines) line.visible = false;
  if (route && props.showOrbits && (conics || route.encounterOrbits?.length)) {
    const fmtAlt = (altKm: number) =>
      altKm >= 1_000_000
        ? `${(altKm / 1_000_000).toFixed(2)}M km`
        : altKm >= 10_000
          ? `${(altKm / 1_000).toFixed(1)}k km`
          : `${Math.round(altKm).toLocaleString()} km`;

    const drawLocalConic = (
      spec: NonNullable<NonNullable<RoutePlan['patchedConics']>['departure']>,
      ellipseLine: THREE.Line | null,
      hyperLine: THREE.Line | null,
      markerPrefix = spec.isDeparture ? 'dep' : 'arr',
    ) => {
      const body = props.catalog.byId.get(spec.bodyId);
      if (!body) return;
      const epochMs = (route.launchEpochMs ?? props.simEpochMs) + (spec.epochOffsetSec ?? (spec.isDeparture ? 0 : route.coordTimeSec)) * 1000;
      const centerIcrs = spec.centerLy ?? (isSolarSystemEphemerisBody(spec.bodyId)
        ? getSolarBodyPosAtMs(spec.bodyId, epochMs)
        : body.posLy);
      const rPeriKm = spec.bodyRadiusKm + spec.periAltKm;
      const rApoKm = spec.isFlyby
        ? rPeriKm * 6
        : (rPeriKm * (1 + spec.ecc)) / (1 - spec.ecc);
      const maxSpanLy = Math.max(rApoKm, rPeriKm * 4) / LY_IN_KM;
      const frameCenter = icrsToFrameLy(centerIcrs, epochMs);
      const distToCamTarget = Math.hypot(frameCenter[0] - targetFrameLy[0], frameCenter[1] - targetFrameLy[1], frameCenter[2] - targetFrameLy[2]);
      if (camDistLy > Math.max(maxSpanLy * 28, 0.004) || distToCamTarget > camDistLy * 4.5) {
        return;
      }
      // At body scale, the center-to-center Lambert arc is superseded by the local conic.
      if (route.mode === 'hohmann' && !spec.reference && spec.vInfKmS > 1e-8 &&
        distToCamTarget < camDistLy * 1.25 && camDistLy <= maxSpanLy * 8) {
        showLocalTransfer = true;
      }

      const tmp = new THREE.Vector3();
      const omega = spec.periAngleRad;
      if (!spec.isDeparture) activeConicPeApPoints.push({
        id: `${markerPrefix}-center`,
        kind: 'ap',
        badge: '◉',
        label: `${spec.bodyZh} · ${spec.isFlyby ? '预计飞掠位置' : '预计抵达位置'}`,
        posLy: centerIcrs,
        epochMs,
      });
      const relativePoint = (radiusLy: number, anomaly: number): Vec3 => {
        if (!spec.basis) {
          return eclipticToEquatorial([radiusLy * Math.cos(omega + anomaly), radiusLy * Math.sin(omega + anomaly), 0]);
        }
        const [radial, tangent] = spec.basis;
        const r = radiusLy * Math.cos(anomaly);
        const t = radiusLy * Math.sin(anomaly);
        return [r * radial[0] + t * tangent[0], r * radial[1] + t * tangent[1], r * radial[2] + t * tangent[2]];
      };
      const pEllKm = rPeriKm * (1 + spec.ecc);

      // Draw Parking / Target Capture Ellipse
      if (ellipseLine && !spec.isFlyby) {
        ellipseLine.visible = true;
        const attr = ellipseLine.geometry.attributes.position as THREE.BufferAttribute;
        const dst = attr.array as Float32Array;
        for (let i = 0; i <= CONIC_ELLIPSE_SAMPLES; i++) {
          const nu = (i / CONIC_ELLIPSE_SAMPLES) * Math.PI * 2;
          const rKm = pEllKm / (1 + spec.ecc * Math.cos(nu));
          const rLy = rKm / LY_IN_KM;
          const relEq = relativePoint(rLy, nu);
          icrsToScene(
            [centerIcrs[0] + relEq[0], centerIcrs[1] + relEq[1], centerIcrs[2] + relEq[2]],
            unitLy,
            tmp,
            epochMs,
          );
          dst[i * 3] = tmp.x;
          dst[i * 3 + 1] = tmp.y;
          dst[i * 3 + 2] = tmp.z;
        }
        attr.needsUpdate = true;
        computeSafeBoundingSphere(ellipseLine.geometry, 'conic ellipse');
      }

      // Draw Hyperbolic Escape (interplanetary departure only; local planet-moon main curve already departs Pe tangentially!)
      // or Approach / Flyby (arrival at Pe)
      const isLocalMoonRoute =
        props.activeRoute?.destination.orbit?.parentId === props.activeRoute?.origin.id ||
        props.activeRoute?.origin.orbit?.parentId === props.activeRoute?.destination.id;
      const burnNuRad = ((spec.burnAnomalyDeg ?? 0) * Math.PI) / 180;
      const rBurnKm = pEllKm / (1 + spec.ecc * Math.cos(burnNuRad));

      if (hyperLine && spec.transferArcKm) {
        hyperLine.visible = true;
        (hyperLine.material as THREE.LineBasicMaterial).color.set(spec.isDeparture ? '#fb923c' : spec.isFlyby ? '#c084fc' : '#f59e0b');
        const attr = hyperLine.geometry.attributes.position as THREE.BufferAttribute;
        for (const [index, point] of spec.transferArcKm.entries()) {
          icrsToScene([centerIcrs[0] + point[0] / LY_IN_KM, centerIcrs[1] + point[1] / LY_IN_KM,
            centerIcrs[2] + point[2] / LY_IN_KM], unitLy, tmp, epochMs);
          attr.setXYZ(index, tmp.x, tmp.y, tmp.z);
        }
        hyperLine.geometry.setDrawRange(0, spec.transferArcKm.length);
        attr.needsUpdate = true;
      } else if (hyperLine && !spec.reference && spec.vInfKmS > 1e-8 && !(spec.isDeparture && isLocalMoonRoute && !spec.basis)) {
        hyperLine.visible = true;
        const mat = hyperLine.material as THREE.LineBasicMaterial;
        mat.color.set(spec.isDeparture ? '#fb923c' : spec.isFlyby ? '#c084fc' : '#f59e0b');
        const rAnchorKm = spec.isDeparture ? rBurnKm : rPeriKm;
        const angAnchor = spec.isDeparture ? burnNuRad : 0;
        const eHyp = 1 + (rAnchorKm * spec.vInfKmS * spec.vInfKmS) / spec.muKm3S2;
        const pHypKm = rAnchorKm * (1 + eHyp);
        const nuAsym = Math.acos(-1 / eHyp);
        const rMaxKm = Math.min(
          rAnchorKm * 45,
          Math.max(rApoKm * 1.45, spec.bodyRadiusKm * 32, rAnchorKm * 7),
        );
        const cosNuMax = (pHypKm / rMaxKm - 1) / eHyp;
        const nuMax = Math.min(nuAsym - 1e-5, Math.acos(Math.max(-1, Math.min(1, cosNuMax))));
        const nuStart = spec.isDeparture ? 0 : -nuMax;
        const nuEnd = spec.isDeparture || spec.isFlyby ? nuMax : 0;

        const attr = hyperLine.geometry.attributes.position as THREE.BufferAttribute;
        const dst = attr.array as Float32Array;
        for (let i = 0; i <= CONIC_HYPER_SAMPLES; i++) {
          const f = i / CONIC_HYPER_SAMPLES;
          const nu = nuStart + f * (nuEnd - nuStart);
          const rKm = pHypKm / Math.max(0.05, 1 + eHyp * Math.cos(nu));
          const rLy = rKm / LY_IN_KM;
          const relEq = relativePoint(rLy, angAnchor + nu);
          icrsToScene(
            [centerIcrs[0] + relEq[0], centerIcrs[1] + relEq[1], centerIcrs[2] + relEq[2]],
            unitLy,
            tmp,
            epochMs,
          );
          dst[i * 3] = tmp.x;
          dst[i * 3 + 1] = tmp.y;
          dst[i * 3 + 2] = tmp.z;
        }
        attr.needsUpdate = true;
        hyperLine.geometry.setDrawRange(0, CONIC_HYPER_SAMPLES + 1);
        computeSafeBoundingSphere(hyperLine.geometry, 'conic hyperbola');
      }

      // Compute exact Pe, Burn Point (when ν > 0), & Ap 3D marker positions for KSP floating badges

      const peRel = relativePoint(rPeriKm / LY_IN_KM, 0);
      if (spec.reference) {
        if (!spec.isFlyby) activeConicPeApPoints.push({
          id: `${markerPrefix}-reference`,
          kind: spec.isDeparture ? 'dep' : 'pe',
          badge: '○',
          epochMs,
          label: `${spec.isDeparture ? '出发' : '抵达'}参考轨道 · ${fmtAlt(spec.periAltKm)}`,
          posLy: [centerIcrs[0] + peRel[0], centerIcrs[1] + peRel[1], centerIcrs[2] + peRel[2]],
        });
        return;
      }
      if (!spec.isFlyby && Math.abs(Math.sin(burnNuRad / 2)) > 0.01) {
        // Show separate Pe badge AND Ignition node badge at true anomaly ν!
        activeConicPeApPoints.push({
          id: `${markerPrefix}-pe`,
          kind: 'ap',
          badge: 'Pe',
          epochMs,
          label: `${fmtAlt(spec.periAltKm)}`,
          posLy: [centerIcrs[0] + peRel[0], centerIcrs[1] + peRel[1], centerIcrs[2] + peRel[2]],
        });
        const burnRel = relativePoint(rBurnKm / LY_IN_KM, burnNuRad);
        activeConicPeApPoints.push({
          id: `${markerPrefix}-burn`,
          kind: spec.isDeparture ? 'dep' : 'pe',
          badge: `ν${Math.round(spec.burnAnomalyDeg ?? 0)}°`,
          epochMs,
          label: `${spec.isDeparture ? '离轨点火' : '捕获制动'} ${spec.burnDvKmS.toFixed(2)} km/s (${fmtAlt(Math.max(0, rBurnKm - spec.bodyRadiusKm))})`,
          posLy: [centerIcrs[0] + burnRel[0], centerIcrs[1] + burnRel[1], centerIcrs[2] + burnRel[2]],
        });
      } else {
        activeConicPeApPoints.push({
          id: `${markerPrefix}-pe`,
          kind: spec.isDeparture ? 'dep' : spec.isFlyby ? 'flyby' : 'pe',
          badge: 'Pe',
          epochMs,
          label: spec.isDeparture
            ? `${fmtAlt(spec.periAltKm)} · 离轨 ${spec.burnDvKmS.toFixed(2)} km/s`
            : spec.isFlyby
              ? `${fmtAlt(spec.periAltKm)} · 飞掠 v∞ ${spec.vInfKmS.toFixed(1)} km/s`
              : spec.osculating ? `${fmtAlt(spec.periAltKm)} · 终态密切轨道`
                : `${fmtAlt(spec.periAltKm)} · 捕获 ${spec.burnDvKmS.toFixed(2)} km/s`,
          posLy: [centerIcrs[0] + peRel[0], centerIcrs[1] + peRel[1], centerIcrs[2] + peRel[2]],
        });
      }

      if (!spec.isFlyby && spec.ecc > 0.02) {
        const apoAltKm = Math.max(spec.periAltKm, rApoKm - spec.bodyRadiusKm);
        const apRel = relativePoint(rApoKm / LY_IN_KM, Math.PI);
        activeConicPeApPoints.push({
          id: `${markerPrefix}-ap`,
          kind: 'ap',
          badge: 'Ap',
          epochMs,
          label: `${fmtAlt(apoAltKm)}${spec.ecc > 0.02 ? ` (e=${spec.ecc.toFixed(2)})` : ''}`,
          posLy: [centerIcrs[0] + apRel[0], centerIcrs[1] + apRel[1], centerIcrs[2] + apRel[2]],
        });
      }
    };

    if (conics?.departure) drawLocalConic(conics.departure, depOrbitLine, depHyperbolaLine);
    if (conics?.arrival) drawLocalConic(conics.arrival, arrOrbitLine, arrHyperbolaLine);
    for (const [index, orbit] of (route.encounterOrbits ?? []).entries()) {
      let line = waypointOrbitLines[index];
      if (!line && scene) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((CONIC_ELLIPSE_SAMPLES + 1) * 3), 3));
        line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: '#10b981' }));
        line.frustumCulled = false;
        scene.add(line);
        waypointOrbitLines.push(line);
      }
      drawLocalConic(orbit, line ?? null, null, `waypoint-${index}`);
    }
  }
  if (activeRouteLine) activeRouteLine.visible = !showLocalTransfer;

  // 2. Dynamic Scale Concentric Distance Rings (10x power-of-10 nice ring!)
  gridGroup.visible = props.showGrid;
  if (props.showGrid) {
    ringMaterial.opacity = Math.min(
      1,
      props.ringBrightness * (props.hdrBloomEnabled ? 0.32 : 0.26),
    );
    const niceStepLy = Math.pow(10, Math.floor(Math.log10(camDistLy * 0.45)));
    const ringScale = niceStepLy / unitLy;
    gridGroup.scale.setScalar(ringScale);
    // Keep grid centered on reference frame origin (0,0,0) in active frame!
    frameLyToScene([0, 0, 0], unitLy, gridGroup.position);
  }

  // 3. Wormholes (culled when zoomed deep inside Solar System < 0.005 ly)
  wormholeGroup.visible = props.showWormholes && camDistLy > 0.005;
  gateGroup.visible = props.showWormholes && !cockpitActive.value;
  if (gateGroup.visible && camera) {
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const focalPx = camera.projectionMatrix.elements[5] * (containerRef.value?.clientHeight ?? 0) / 2;
    const viewPosition = new THREE.Vector3();
    for (const { body, model, slot } of gates.values()) {
      icrsToScene(body.posLy, unitLy, model.position);
      const depth = -viewPosition.copy(model.position).applyMatrix4(camera.matrixWorldInverse).z;
      const dist = camera.position.distanceTo(model.position);
      const radius =
        (estimateBodyRadiusKm(body) * Math.max(1, props.planetScaleBoost)) / LY_IN_KM / unitLy;
      // Keep the network legible at stellar scales, then drop sub-pixel gates, not their links.
      const radiusPx = 10 / Math.sqrt(1 + dist * unitLy / 5);
      model.visible = depth > 0 && focalPx > 0 && radiusPx >= 1 &&
        dist < (4 * camDistLy) / unitLy && radius < dist * 0.55;
      if (!model.visible) continue;
      const size = radiusPx * depth / focalPx;
      model.position.addScaledVector(right, radius + size * (1.65 + slot * 2.55));
      model.quaternion.copy(camera.quaternion);
      model.rotateY(0.32);
      model.scale.setScalar(size);
    }
  }
  if (wormholeGroup.visible) {
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    for (const child of wormholeGroup.children) {
      const ud = child.userData as { a: CelestialBody; b: CelestialBody; hyperlane: boolean };
      icrsToScene(ud.a.posLy, unitLy, tmpA);
      icrsToScene(ud.b.posLy, unitLy, tmpB);
      const mid = tmpA.clone().lerp(tmpB, 0.5);
      if (!ud.hyperlane) mid.y += tmpA.distanceTo(tmpB) * 0.1;
      const curve = new THREE.QuadraticBezierCurve3(tmpA, mid, tmpB);
      const pts = curve.getPoints(24);
      const line = child as THREE.Line;
      const attr = line.geometry.attributes.position as THREE.BufferAttribute;
      const dst = attr.array as Float32Array;
      for (let i = 0; i < pts.length; i++) {
        dst[i * 3] = pts[i]!.x;
        dst[i * 3 + 1] = pts[i]!.y;
        dst[i * 3 + 2] = pts[i]!.z;
      }
      attr.needsUpdate = true;
      line.computeLineDistances();
    }
  }
}

function buildStaticGrid() {
  for (const r of GRID_RING_RADII) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    gridGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMaterial));
  }
  const axis = (to: THREE.Vector3, color: string) =>
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), to]),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.28 }),
    );
  gridGroup.add(axis(new THREE.Vector3(11, 0, 0), '#3b82f6'));
  gridGroup.add(axis(new THREE.Vector3(0, 0, -11), '#64748b'));
  gridGroup.add(axis(new THREE.Vector3(0, 4.5, 0), '#f59e0b'));
}

function rebuildWormholeLines() {
  clearGates();
  while (wormholeGroup.children.length > 0) {
    const c = wormholeGroup.children[0] as THREE.Line;
    wormholeGroup.remove(c);
    c.geometry.dispose();
    (c.material as THREE.Material).dispose();
  }
  const all = [...props.catalog.solarBodies, ...props.catalog.stars, ...props.catalog.deepSpaceBodies];
  const findBody = (idOrName: string) => {
    const low = idOrName.toLowerCase();
    return (
      props.catalog.byId.get(idOrName) ||
      all.find((b) => b.id.toLowerCase() === low) ||
      all.find((b) => b.name.toLowerCase().includes(low)) ||
      (low === 'hyg-8096' ? all.find((b) => b.name.toLowerCase().includes('tau ceti')) : undefined)
    );
  };
  for (const wh of props.wormholes) {
    const a = findBody(wh.fromId);
    const b = findBody(wh.toId);
    if (!a || !b) continue;
    if (wh.kind !== 'hyperlane' && !wh.id.startsWith('wh-lcluster-')) {
      const style = wh.id.startsWith('wh-lgate-')
        ? 'L'
        : wh.id.startsWith('wh-gateway-')
          ? 'ancient'
          : 'portal';
      for (const body of [a, b]) {
        const key = `${body.id}:${style}`;
        if (gates.has(key)) continue;
        const slot = [...gates.values()].filter((g) => g.body.id === body.id).length;
        const model = gateway(style);
        gates.set(key, { body, model, slot });
        gateGroup.add(model);
      }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(25 * 3), 3));
    const line = new THREE.Line(
      geom,
      new THREE.LineDashedMaterial({
        color: wh.kind === 'hyperlane' ? '#22d3ee' : '#8b5cf6',
        dashSize: 2.2,
        gapSize: 1.6,
        transparent: true,
        opacity: 0.36,
      }),
    );
    line.userData = { a, b, hyperlane: wh.kind === 'hyperlane' };
    line.frustumCulled = false;
    wormholeGroup.add(line);
  }
}

function rebuildRouteLine() {
  shipSelected.value = false;
  if (activeRouteLine) {
    routeGroup.remove(activeRouteLine);
    activeRouteLine.geometry.dispose();
    (activeRouteLine.material as THREE.Material).dispose();
    activeRouteLine = null;
  }
  activeRouteCurvePtsLy = props.activeRoute?.pointsLy ?? [];
  activeRoutePointTimesSec = props.activeRoute?.pointTimesSec ?? [];
  if (activeRouteCurvePtsLy.length < 2 || !props.activeRoute) return;
  const route = props.activeRoute;
  if (route.historical) {
    const points: Vec3[] = [route.pointsLy[0]!];
    const times = [0];
    for (let i = 1; i < route.pointsLy.length; i++) {
      const from = route.pointTimesSec[i - 1]!;
      const to = route.pointTimesSec[i]!;
      const first = route.pointsLy[i - 1]!;
      const last = route.pointsLy[i]!;
      const middle = sampleRouteAtProgress(route, (from + to) / (2 * route.coordTimeSec), route.launchEpochMs ?? 0).posLy;
      const errorKm = Math.hypot(
        middle[0] - (first[0] + last[0]) / 2,
        middle[1] - (first[1] + last[1]) / 2,
        middle[2] - (first[2] + last[2]) / 2,
      ) * LY_IN_KM;
      const divisions = Math.max(1, Math.min(12, Math.ceil(Math.sqrt(errorKm / 2000))));
      for (let division = 1; division < divisions; division++) {
        const time = from + ((to - from) * division) / divisions;
        points.push(sampleRouteAtProgress(route, time / route.coordTimeSec, route.launchEpochMs ?? 0).posLy);
        times.push(time);
      }
      points.push(last);
      times.push(to);
    }
    activeRouteCurvePtsLy = points;
    activeRoutePointTimesSec = times;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(activeRouteCurvePtsLy.length * 3), 3));
  activeRouteLine = new THREE.Line(
    geom,
    new THREE.LineBasicMaterial({
      color: props.activeRoute.color,
      transparent: true,
      opacity: 0.92,
    }),
  );
  activeRouteLine.frustumCulled = false;
  routeGroup.add(activeRouteLine);
}

// ==================== CLEAN PROJECTED LABELS & RETICLE ====================
function updateGridDistanceLabels(
  camera: THREE.Camera,
  width: number,
  height: number,
  unitLy: number,
) {
  if (!gridGroup.visible || !props.ringBrightness || cockpitActive.value) {
    if (gridDistanceLabels.value.length) gridDistanceLabels.value = [];
    return;
  }

  const labels: typeof gridDistanceLabels.value = [];
  const point = new THREE.Vector3();
  const center = gridGroup.position.clone().project(camera);
  const centerX = (center.x + 1) * width / 2;
  const centerY = (1 - center.y) * height / 2;
  for (const radius of GRID_RING_RADII) {
    const sceneRadius = radius * gridGroup.scale.x;
    let best: { x: number; y: number } | undefined;
    let bestScore = Infinity;
    // Sample vertices of the matching ring and pick a readable point in the viewport.
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 12;
      point.set(Math.cos(angle) * sceneRadius, 0, Math.sin(angle) * sceneRadius).add(gridGroup.position);
      point.project(camera);
      if (point.z < -1 || point.z > 1) continue;
      const x = (point.x + 1) * width / 2;
      const y = (1 - point.y) * height / 2;
      if (x < 65 || x > width - 85 || y < 76 || y > height - 65) continue;
      if (Math.hypot(x - centerX, y - centerY) < 48) continue;
      if (labels.some((label) => Math.abs(label.x - x) < 112 && Math.abs(label.y - y) < 23)) continue;
      const score = Math.hypot(x - width * 0.68, y - height * 0.27);
      if (score < bestScore) {
        best = { x, y };
        bestScore = score;
      }
    }
    if (best) labels.push({ radius, text: formatDistanceLy(sceneRadius * unitLy), ...best });
  }
  gridDistanceLabels.value = labels;
}

function updateProjectedOverlay(unitLy: number) {
  if (!camera || !containerRef.value) return;
  const w = containerRef.value.clientWidth;
  const h = containerRef.value.clientHeight;
  if (w === 0 || h === 0) return;
  updateGridDistanceLabels(camera, w, h, unitLy);

  const tmp = new THREE.Vector3();

  // Selected target reticle
  if (props.selectedBody) {
    icrsToScene(props.selectedBody.posLy, unitLy, tmp);
    const len = tmp.length();
    if (len > 36000) tmp.multiplyScalar(32000 / len);
    const inF = frustum.containsPoint(tmp);
    tmp.project(camera);
    selectedReticle.value = {
      visible: inF && tmp.z >= -1 && tmp.z <= 1,
      x: Math.round((tmp.x * 0.5 + 0.5) * w),
      y: Math.round((-tmp.y * 0.5 + 0.5) * h),
    };
  } else {
    selectedReticle.value = null;
  }

  // Adaptive label candidates based on continuous camDistLy (automatic clutter culling!)
  const candidates: CelestialBody[] = [];
  if (camDistLy < 0.05) {
    // Only show Solar System labels when near Sol, or exoplanet labels when near their host star!
    const distFromSol = Math.hypot(targetIcrsLy[0], targetIcrsLy[1], targetIcrsLy[2]);
    if (distFromSol < 0.1) {
      candidates.push(...props.catalog.solarBodies);
    }
    for (const exo of props.catalog.exoplanets) {
      const d = Math.hypot(
        exo.posLy[0] - targetIcrsLy[0],
        exo.posLy[1] - targetIcrsLy[1],
        exo.posLy[2] - targetIcrsLy[2],
      );
      if (d < camDistLy * 4.5) candidates.push(exo);
    }
  } else if (camDistLy < 120) {
    const sol = props.catalog.solarBodies.find((b) => b.id === 'sol');
    if (sol) candidates.push(sol);
    for (const s of props.catalog.stars) {
      if (s.featured && s.distLy <= camDistLy * 2.2) candidates.push(s);
    }
    for (const d of props.catalog.deepSpaceBodies) {
      if (d.distLy <= camDistLy * 2.2) candidates.push(d);
    }
  } else if (camDistLy < 130_000) {
    const sol = props.catalog.solarBodies.find((b) => b.id === 'sol');
    if (sol) candidates.push(sol);
    for (const s of props.catalog.stars) {
      if (s.featured && s.distLy > 3000 && s.distLy <= camDistLy * 2.5) candidates.push(s);
    }
    for (const d of props.catalog.deepSpaceBodies) {
      const distance =
        d.distLy < 130_000
          ? d.distLy
          : Math.hypot(
              d.posLy[0] - targetIcrsLy[0],
              d.posLy[1] - targetIcrsLy[1],
              d.posLy[2] - targetIcrsLy[2],
            );
      if (distance <= camDistLy * 2.5) candidates.push(d);
    }
  } else {
    const sol = props.catalog.solarBodies.find((b) => b.id === 'sol');
    if (sol) candidates.push(sol);
    for (const d of props.catalog.deepSpaceBodies) {
      if (d.category === 'local_group' || d.category === 'scifi_galaxy' || d.id === 'sgr-a') candidates.push(d);
    }
  }

  const ensure = (b: CelestialBody | null) => {
    if (b && !candidates.some((c) => c.id === b.id)) candidates.push(b);
  };
  const origin = props.showRouteEndpoints ? props.origin : null;
  const destination = props.showRouteEndpoints ? props.destination : null;
  ensure(origin);
  ensure(destination);
  const waypoints = routeWaypoints.value;
  if (!cockpitActive.value) for (const { body } of waypoints.values()) ensure(props.catalog.byId.get(body.id) ?? body);
  ensure(props.selectedBody);
  const systemMembers = props.showLabels && props.selectedBody
    ? props.catalog.multipleStarSystems.get(props.selectedBody.id)?.members ?? [] : [];
  for (const star of systemMembers) ensure(star);
  const searchIds = new Set(props.searchMatches.map((body) => body.id));
  if (props.searchTargetId && props.searchTargetId === props.selectedBody?.id) searchIds.add(props.searchTargetId);
  for (const body of props.searchMatches) ensure(body);
  if (catalogGalaxyPoints?.visible && props.showLabels) {
    const galaxies = camDistLy >= 50_000_000 ? distantGalaxyLabels.value : props.catalog.galaxies;
    let count = 0;
    for (const body of galaxies) {
      if (camDistLy < 50_000_000 && body.distLy > LOCAL_GALAXY_MAX_LY) break;
      const distance = Math.hypot(
        body.posLy[0] - targetIcrsLy[0],
        body.posLy[1] - targetIcrsLy[1],
        body.posLy[2] - targetIcrsLy[2],
      );
      if (distance < camDistLy * 0.25 || distance > camDistLy * 1.25) continue;
      ensure(body);
      if (++count >= 40) break;
    }
  }

  candidates.sort((a, b) => {
    const rank = (x: CelestialBody) =>
      x.id === origin?.id || x.id === destination?.id
        ? 100
        : waypoints.has(x.id)
          ? 95
        : x.id === props.selectedBody?.id
          ? 90
          : searchIds.has(x.id)
            ? 80
          : systemMembers.includes(x)
            ? 70
          : x.featured
            ? 50
            : 10;
    return rank(b) - rank(a);
  });

  const labels: ProjectedLabel[] = [];
  const occupied: Array<{ x: number; y: number }> = [];

  for (const body of candidates) {
    const isOrigin = body.id === origin?.id;
    const isDest = body.id === destination?.id;
    const waypoint = cockpitActive.value ? undefined : waypoints.get(body.id)?.index;
    const isRoutePin = isOrigin || isDest || waypoint !== undefined;
    const isSelected = body.id === props.selectedBody?.id;
    const isSystemMember = systemMembers.includes(body);
    const isSearchMatch = searchIds.has(body.id) && !cockpitActive.value;
    if (cockpitActive.value && (isOrigin || isDest)) continue;
    if ((!props.showLabels || !bodyLayerVisible(body)) && !isRoutePin && !isSelected && !isSearchMatch) continue;

    icrsToScene(body.posLy, unitLy, tmp);
    const len = tmp.length();
    if (len > 35000) tmp.multiplyScalar(32000 / len);
    cockpitAberration.observe(tmp, camera);
    if (!frustum.containsPoint(tmp)) continue;
    tmp.project(camera);
    if (tmp.z < -1 || tmp.z > 1) continue;

    const sx = (tmp.x * 0.5 + 0.5) * w;
    let sy = (-tmp.y * 0.5 + 0.5) * h;
    if (cockpitActive.value && Math.abs(sx - w / 2) < 128 && Math.abs(sy - h / 2) < 60) continue;
    if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;

    if (!isRoutePin && !isSelected) {
      const overlaps = () => occupied.some((o) => Math.abs(o.x - sx) < 76 && Math.abs(o.y - sy) < 22);
      if (isSystemMember) {
        while (overlaps()) sy += 24;
        if (sy > h - 16) continue;
      } else if (overlaps()) continue;
    }
    occupied.push({ x: sx, y: sy });

    // Show tiny subpixel dot for planets whose 3D mesh is currently LOD-culled
    const node = planetNodes.find((n) => n.body.id === body.id);
    const showDot =
      Boolean(node && !node.group.visible) ||
      body.category === 'local_group' ||
      body.category === 'galaxy' ||
      body.category === 'scifi_galaxy' ||
      body.category === 'exoplanet' ||
      body.category === 'scifi_planet';

    labels.push({
      id: body.id,
      label: body.zh || body.name,
      color: body.color,
      x: Math.round(sx),
      y: Math.round(sy),
      opacity: isRoutePin || isSelected ? 1 : 0.82,
      isOrigin,
      isDest,
      ...(waypoint !== undefined ? { waypoint } : {}),
      isSelected,
      isSearchMatch,
      showDot,
      body,
    });
    if (labels.length >= 24 && !isRoutePin) break;
  }
  projectedLabels.value = labels;

  // Midpoint flip-and-burn tick
  // Highlight / Flip / Gravity-Assist Flyby Marker (evaluated at its exact sample timestamp in moving frames!)
  if (props.activeRoute?.highlightIndex !== undefined && props.activeRoute.highlightLabel) {
    const hIdx = props.activeRoute.highlightIndex;
    const pt = props.activeRoute.pointsLy[hIdx];
    if (pt) {
      const baseEpochMs = props.activeRoute?.launchEpochMs ?? props.simEpochMs;
      const hTimeSec = props.activeRoute.pointTimesSec?.[hIdx] ?? 0;
      const hEpochMs = baseEpochMs + hTimeSec * 1000;
      const isMovingFrame =
        props.referenceFrame === 'geocentric_equatorial' ||
        props.referenceFrame === 'body_inertial' ||
        props.referenceFrame === 'earth_moon_rotating' ||
        props.referenceFrame === 'sun_earth_rotating' ||
        props.referenceFrame === 'sun_mars_rotating';
      icrsToScene(pt, unitLy, tmp, isMovingFrame ? hEpochMs : props.simEpochMs);
      const inF = frustum.containsPoint(tmp);
      tmp.project(camera);
      midpointLabel.value = {
        visible: inF && tmp.z >= -1 && tmp.z <= 1,
        x: Math.round((tmp.x * 0.5 + 0.5) * w),
        y: Math.round((-tmp.y * 0.5 + 0.5) * h),
        text: props.activeRoute.highlightLabel,
      };
    }
  } else {
    midpointLabel.value = null;
  }

  // Project 3D Maneuver Node Markers along N-body flight plan
  if (props.activeRoute?.maneuverMarkers && props.activeRoute.maneuverMarkers.length > 0) {
    const baseEpochMs = props.activeRoute?.launchEpochMs ?? props.simEpochMs;
    const isMovingFrame =
      props.referenceFrame === 'geocentric_equatorial' ||
      props.referenceFrame === 'body_inertial' ||
      props.referenceFrame === 'earth_moon_rotating' ||
      props.referenceFrame === 'sun_earth_rotating' ||
      props.referenceFrame === 'sun_mars_rotating';
    const mnList: typeof projectedManeuverNodes.value = [];
    for (const mn of props.activeRoute.maneuverMarkers) {
      const tMs = isMovingFrame ? baseEpochMs + mn.tSec * 1000 : props.simEpochMs;
      icrsToScene(mn.posLy, unitLy, tmp, tMs);
      if (!frustum.containsPoint(tmp)) continue;
      tmp.project(camera);
      if (tmp.z < -1 || tmp.z > 1) continue;
      const x = Math.round((tmp.x * 0.5 + 0.5) * w);
      const handleCenterX = THREE.MathUtils.clamp(x, w > 820 ? 446 : 78, w - 78);
      mnList.push({
        id: mn.id,
        index: mn.index,
        deltaVKmS: mn.deltaVKmS,
        x,
        y: Math.round((-tmp.y * 0.5 + 0.5) * h),
        handleOffsetX: handleCenterX - x + 12,
      });
    }
    projectedManeuverNodes.value = mnList;
  } else {
    projectedManeuverNodes.value = [];
  }

  // Target Capture / Rendezvous Intercept Marker at arrival endpoint (hidden in flyby mode, which uses its own flyby encounter badge!)
  const isArrivalFlyby = Boolean(props.activeRoute?.arrivalFlyby || props.activeRoute?.patchedConics?.arrival?.isFlyby);
  if (props.showRouteEndpoints && props.activeRoute && props.activeRoute.mode !== 'nbody_maneuver' && activeRouteCurvePtsLy.length >= 2 && !isArrivalFlyby) {
    const lastIdx = activeRouteCurvePtsLy.length - 1;
    const endPtLy = activeRouteCurvePtsLy[lastIdx]!;
    const baseEpochMs = props.activeRoute?.launchEpochMs ?? props.simEpochMs;
    const arrivalMs = baseEpochMs + props.activeRoute.coordTimeSec * 1000;
    const isMovingFrame =
      props.referenceFrame === 'geocentric_equatorial' ||
      props.referenceFrame === 'body_inertial' ||
      props.referenceFrame === 'earth_moon_rotating' ||
      props.referenceFrame === 'sun_earth_rotating' ||
      props.referenceFrame === 'sun_mars_rotating';
    icrsToScene(endPtLy, unitLy, tmp, isMovingFrame ? arrivalMs : props.simEpochMs);
    const inF = frustum.containsPoint(tmp);
    tmp.project(camera);

    const arrDate = new Date(arrivalMs);
    const arrStr =
      props.activeRoute.coordTimeSec < 365.25 * 86400 * 500
        ? `${arrDate.getUTCFullYear()}-${String(arrDate.getUTCMonth() + 1).padStart(2, '0')}-${String(arrDate.getUTCDate()).padStart(2, '0')}`
        : `+${formatDurationSec(props.activeRoute.coordTimeSec)}`;
    const dvCap = props.activeRoute.hohmannInfo?.arrivalBurnKmS;
    const capText = dvCap
      ? `${props.activeRoute.destination.zh} 交会 (${arrStr} · 制动 ${dvCap.toFixed(2)} km/s)`
      : `${props.activeRoute.destination.zh} 抵达 (${arrStr})`;

    captureMarker.value = {
      visible: inF && tmp.z >= -1 && tmp.z <= 1,
      x: Math.round((tmp.x * 0.5 + 0.5) * w),
      y: Math.round((-tmp.y * 0.5 + 0.5) * h),
      label: capText,
    };
  } else {
    captureMarker.value = null;
  }

  // Project the spacecraft before testing the trajectory against the same pointer position.
  if (props.isNavigating && props.activeRoute && activeRouteCurvePtsLy.length >= 2) {
    const s = sampleRouteAtProgress(props.activeRoute, props.flightProgress, props.navLaunchEpochMs);
    icrsToScene(s.posLy, unitLy, tmp, s.epochMs);
    tmp.project(camera);
    shipMarker.value = {
      visible: tmp.z >= -1 && tmp.z <= 1,
      x: Math.round((tmp.x * 0.5 + 0.5) * w),
      y: Math.round((-tmp.y * 0.5 + 0.5) * h),
    };
  } else {
    shipMarker.value = null;
  }

  // Draw the ship-frame measurement on the map as an overlay, separate from its world-space route.
  const ruler = props.shipFrameRuler;
  shipRuler.value = null;
  if (props.isNavigating && props.relativisticView && !props.cockpitView && ruler && props.liveBeta > 0.03) {
    const start = icrsToScene(ruler.from, unitLy, tmp, ruler.epochMs).project(camera);
    const end = icrsToScene(ruler.to, unitLy, undefined, ruler.epochMs).project(camera);
    if (Math.abs(start.z) <= 1 && Math.abs(end.z) <= 1) {
      const x = (start.x + 1) * w / 2;
      const y = (1 - start.y) * h / 2;
      const dx = (end.x - start.x) * w / 2;
      const dy = (start.y - end.y) * h / 2;
      const length = Math.hypot(dx, dy);
      if (length >= 8) {
        shipRuler.value = {
          x, y, length, angle: Math.atan2(dy, dx), labelX: x + dx * 0.64, labelY: y + dy * 0.64,
        };
      }
    }
  }

  // Interactive Hover Probe along the active trajectory curve
  if (!isDragging && !maneuverDrag && hoverMouse && !isNearSpacecraft(hoverMouse) && activeRouteLine?.visible && props.activeRoute && activeRouteCurvePtsLy.length >= 2) {
    const attr = activeRouteLine.geometry.attributes.position as THREE.BufferAttribute;
    const nPts = activeRouteCurvePtsLy.length;
    const screenPts: Array<{ x: number; y: number; ok: boolean }> = new Array(nPts);
    const firstVisible = activeRouteLine.geometry.drawRange.start;
    for (let i = firstVisible; i < nPts; i++) {
      tmp.set(attr.getX(i), attr.getY(i), attr.getZ(i));
      const inF = frustum.containsPoint(tmp);
      tmp.project(camera);
      screenPts[i] = {
        x: (tmp.x * 0.5 + 0.5) * w,
        y: (-tmp.y * 0.5 + 0.5) * h,
        ok: inF && tmp.z >= -1 && tmp.z <= 1,
      };
    }

    let bestDistSq = 15 * 15; // 15px hover snap radius
    let bestSeg = -1;
    let bestU = 0;
    let bestSx = 0;
    let bestSy = 0;
    const mx = hoverMouse.x;
    const my = hoverMouse.y;

    for (let i = firstVisible; i < nPts - 1; i++) {
      const a = screenPts[i]!;
      const b = screenPts[i + 1]!;
      if (!a.ok || !b.ok) continue;
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const abLenSq = abx * abx + aby * aby;
      let u = 0;
      if (abLenSq > 1e-4) {
        u = Math.max(0, Math.min(1, ((mx - a.x) * abx + (my - a.y) * aby) / abLenSq));
      }
      const px = a.x + abx * u;
      const py = a.y + aby * u;
      const d2 = (mx - px) * (mx - px) + (my - py) * (my - py);
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestSeg = i;
        bestU = u;
        bestSx = px;
        bestSy = py;
      }
    }

    if (bestSeg >= 0) {
      const p0 = activeRouteCurvePtsLy[bestSeg]!;
      const p1 = activeRouteCurvePtsLy[bestSeg + 1]!;
      const posIcrs: Vec3 = [
        p0[0] + (p1[0] - p0[0]) * bestU,
        p0[1] + (p1[1] - p0[1]) * bestU,
        p0[2] + (p1[2] - p0[2]) * bestU,
      ];
      const fracTotal = (bestSeg + bestU) / (nPts - 1);
      const t0 = activeRoutePointTimesSec[bestSeg] ?? fracTotal * props.activeRoute.coordTimeSec;
      const t1 = activeRoutePointTimesSec[bestSeg + 1] ?? t0;
      const tSec = t0 + (t1 - t0) * bestU;

      const baseEpochMs = props.activeRoute?.launchEpochMs ?? props.simEpochMs;
      const sampleMs = baseEpochMs + tSec * 1000;
      const sampleDate = new Date(sampleMs);
      const dateStr =
        tSec < 365.25 * 86400 * 500
          ? `${sampleDate.getUTCFullYear()}-${String(sampleDate.getUTCMonth() + 1).padStart(2, '0')}-${String(sampleDate.getUTCDate()).padStart(2, '0')}`
          : `+${formatDurationSec(tSec)}`;

      // Frame coordinates at that sample point
      const framePos = icrsToFrameLy(posIcrs, sampleMs);
      const coordStr =
        camDistLy < 0.05
          ? `X ${(framePos[0] / AU_IN_LY).toFixed(3)} · Y ${(framePos[1] / AU_IN_LY).toFixed(3)} · Z ${(framePos[2] / AU_IN_LY).toFixed(3)} AU`
          : `X ${framePos[0].toFixed(2)} · Y ${framePos[1].toFixed(2)} · Z ${framePos[2].toFixed(2)} ly`;

      // Distance to Sun & Destination at that instant
      const distSunLy = Math.hypot(posIcrs[0], posIcrs[1], posIcrs[2]);
      const destPosAtT = missionCenterPosition(props.missionCenters, props.activeRoute.destination.id, sampleMs) ??
        (isSolarSystemEphemerisBody(props.activeRoute.destination.id)
        ? getSolarBodyPosAtMs(props.activeRoute.destination.id, sampleMs)
        : props.activeRoute.destination.posLy);
      const distDestLy = Math.hypot(
        posIcrs[0] - destPosAtT[0],
        posIcrs[1] - destPosAtT[1],
        posIcrs[2] - destPosAtT[2],
      );

      const progress = tSec / Math.max(1e-6, props.activeRoute.coordTimeSec);
      const { speedKmS, speedBeta } = sampleRouteAtProgress(props.activeRoute, progress, baseEpochMs);
      const speedBodyId = props.activeRoute.speedReferenceBodyId ??
        props.activeRoute.legs?.findLast((leg) => leg.startSec <= tSec)?.speedReferenceBodyId;
      const speedBody = speedBodyId ? props.catalog.byId.get(speedBodyId) : undefined;

      const tipX = bestSx + 18 + 230 > w ? bestSx - 242 : bestSx + 18;
      const tipY = bestSy + 140 > h ? bestSy - 135 : bestSy - 16;

      curveHover.value = {
        visible: true,
        x: Math.round(bestSx),
        y: Math.round(bestSy),
        tipX: Math.round(Math.max(12, tipX)),
        tipY: Math.round(Math.max(12, tipY)),
        tDays: tSec / 86400,
        pct: (progress * 100).toFixed(1),
        tPlusStr: formatDurationSec(tSec),
        dateStr,
        speedStr: formatSpeed(speedKmS, speedBeta),
        speedLabel: speedBody ? `相对${speedBody.zh}速度` : '瞬时速度',
        destName: props.activeRoute.destination.zh,
        distDestStr: formatDistanceLy(distDestLy),
        distSunStr: formatDistanceLy(distSunLy),
        coordStr,
      };
    } else {
      curveHover.value = null;
    }
  } else {
    curveHover.value = null;
  }

  // Project KSP Patched-Conics Pe / Ap / Flyby node markers
  if (activeConicPeApPoints.length > 0) {
    const projected: typeof conicMarkers.value = [];
    for (const pt of activeConicPeApPoints) {
      icrsToScene(pt.posLy, unitLy, tmp, pt.epochMs);
      tmp.project(camera);
      if (tmp.z < -1 || tmp.z > 1) continue;
      const sx = (tmp.x * 0.5 + 0.5) * w;
      const sy = (-tmp.y * 0.5 + 0.5) * h;
      if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;
      projected.push({
        id: pt.id,
        kind: pt.kind,
        badge: pt.badge,
        label: pt.label,
        x: Math.round(sx),
        y: Math.round(sy),
      });
    }
    conicMarkers.value = projected;
  } else if (conicMarkers.value.length > 0) {
    conicMarkers.value = [];
  }
}

// ==================== MAIN RENDER LOOP ====================
function animate() {
  renderContext = undefined;
  animFrameId = requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());

  // Smooth damped interpolation of Float64 camera state (logarithmic interpolation for camDistLy!)
  const lerpK = Math.min(1, dt * 8.5);
  const prevDist = camDistLy;
  const prevTarget: Vec3 = [...targetFrameLy];

  const logCurr = Math.log(camDistLy);
  const logGoal = Math.log(desiredCamDistLy);
  camDistLy = Math.exp(logCurr + (logGoal - logCurr) * lerpK);

  // Real-time camera tracking:
  // 1) Follow Ship during active navigation when followShipNav is enabled
  // 2) Locked onto focused orbiting body
  // 3) Free / Fixed in active reference frame (never drifts when Earth/planets orbit in Geocentric/Rotating frames!)
  if (props.isNavigating && (props.followShipNav || shipSelected.value) && !props.cockpitView && props.activeRoute && activeRouteCurvePtsLy.length >= 2) {
    const s = sampleRouteAtProgress(props.activeRoute, props.flightProgress, props.navLaunchEpochMs);
    desiredTargetIcrsLy = [...s.posLy];
    targetIcrsLy = shipSelected.value ? [...s.posLy] : [
      targetIcrsLy[0] + (s.posLy[0] - targetIcrsLy[0]) * Math.min(1, dt * 12),
      targetIcrsLy[1] + (s.posLy[1] - targetIcrsLy[1]) * Math.min(1, dt * 12),
      targetIcrsLy[2] + (s.posLy[2] - targetIcrsLy[2]) * Math.min(1, dt * 12),
    ];
    targetFrameLy = icrsToFrameLy(targetIcrsLy, s.epochMs);
  } else if (lockedBody) {
    desiredTargetIcrsLy = [...lockedBody.posLy];
    const err = Math.hypot(
      desiredTargetIcrsLy[0] - targetIcrsLy[0],
      desiredTargetIcrsLy[1] - targetIcrsLy[1],
      desiredTargetIcrsLy[2] - targetIcrsLy[2],
    );
    if (lockSettled || err < camDistLy * 0.015) {
      lockSettled = true;
      targetIcrsLy = [...desiredTargetIcrsLy];
    } else {
      targetIcrsLy = [
        targetIcrsLy[0] + (desiredTargetIcrsLy[0] - targetIcrsLy[0]) * lerpK,
        targetIcrsLy[1] + (desiredTargetIcrsLy[1] - targetIcrsLy[1]) * lerpK,
        targetIcrsLy[2] + (desiredTargetIcrsLy[2] - targetIcrsLy[2]) * lerpK,
      ];
    }
    targetFrameLy = icrsToFrameLy(targetIcrsLy);
  } else {
    const icrsMoving =
      Math.hypot(
        desiredTargetIcrsLy[0] - targetIcrsLy[0],
        desiredTargetIcrsLy[1] - targetIcrsLy[1],
        desiredTargetIcrsLy[2] - targetIcrsLy[2],
      ) >
      camDistLy * 1e-6;
    if (icrsMoving || !props.isNavigating) {
      targetIcrsLy = [
        targetIcrsLy[0] + (desiredTargetIcrsLy[0] - targetIcrsLy[0]) * lerpK,
        targetIcrsLy[1] + (desiredTargetIcrsLy[1] - targetIcrsLy[1]) * lerpK,
        targetIcrsLy[2] + (desiredTargetIcrsLy[2] - targetIcrsLy[2]) * lerpK,
      ];
      targetFrameLy = icrsToFrameLy(targetIcrsLy);
    }
    // When isNavigating && !followShipNav && !lockedBody && not panning: keep targetFrameLy 100% FIXED in active frame!
  }
  yaw += (desiredYaw - yaw) * lerpK;
  pitch += (desiredPitch - pitch) * lerpK;

  if (
    Math.abs(camDistLy - prevDist) / Math.max(1e-12, prevDist) > 1e-4 ||
    Math.hypot(
      targetFrameLy[0] - prevTarget[0],
      targetFrameLy[1] - prevTarget[1],
      targetFrameLy[2] - prevTarget[2],
    ) >
      camDistLy * 1e-4
  ) {
    starBufferDirty = true;
  }

  const unitLy = camDistLy / CAM_SCENE_RADIUS;

  // Sync star size, brightness gain & HDR radiance across ALL stars (catalog, Sun, 3D stars, galaxy clouds)
  const hdrGain = 0.72 + 0.35 * props.starBrightnessGain;
  const exposure = 0.85 + props.starBrightnessGain * 0.25;
  const useBloomPipeline = props.hdrBloomEnabled && Boolean(composer && bloomPass);
  const toneMapChanged = lastBloomPipelineState !== useBloomPipeline;
  lastBloomPipelineState = useBloomPipeline;
  const matToneMapped = !useBloomPipeline;

  if (starfieldMat) {
    starfieldMat.uniforms.uSizeScale!.value = props.starSizeScale;
    starfieldMat.uniforms.uBrightness!.value = props.starBrightnessGain;
    starfieldMat.uniforms.uLegacyBrightness!.value = props.starBrightnessBoost;
    starfieldMat.uniforms.uHdrEnabled!.value = props.hdrEnabled ? 1.0 : 0.0;
    starfieldMat.uniforms.uInlineToneMap!.value = props.hdrEnabled && !useBloomPipeline ? 1.0 : 0.0;
    starfieldMat.uniforms.uExposure!.value = exposure;
  }
  if (milkyWayMat) {
    milkyWayMat.color.setScalar(props.hdrEnabled ? 1.35 * hdrGain : 1.0);
  }
  // Sync Sun HDR radiance
  const solNode = planetNodes[0];
  if (solNode && solNode.body.id === 'sol') {
    const solMat = solNode.sphere.material as THREE.MeshBasicMaterial;
    solMat.color.setScalar(props.hdrEnabled ? 2.6 * hdrGain : 1.0);
    if (toneMapChanged && solMat.toneMapped !== matToneMapped) {
      solMat.toneMapped = matToneMapped;
      solMat.needsUpdate = true;
    }
    if (solNode.corona) {
      solNode.corona.material.color.set('#ffebc2').multiplyScalar(props.hdrEnabled ? 1.55 * hdrGain : 1.0);
      if (toneMapChanged && solNode.corona.material.toneMapped !== matToneMapped) {
        solNode.corona.material.toneMapped = matToneMapped;
        solNode.corona.material.needsUpdate = true;
      }
    }
  }
  // Sync all foreground 3D stars & black hole accretion disks HDR radiance
  for (const m of dynamicBodyModels.values()) {
    if (m.hdrBaseIntensity !== undefined) {
      const scale = props.hdrEnabled ? m.hdrBaseIntensity * hdrGain : 1.0;
      const targetMat = (m.disk ? m.disk.material : m.sphere.material) as THREE.MeshBasicMaterial;
      targetMat.color.setScalar(scale);
      if (targetMat.toneMapped !== matToneMapped) {
        targetMat.toneMapped = matToneMapped;
        targetMat.needsUpdate = true;
      }
      if (m.corona && m.coronaBaseColor) {
        m.corona.material.color
          .copy(m.coronaBaseColor)
          .multiplyScalar(props.hdrEnabled ? 1.55 * hdrGain : 1.0);
        if (m.corona.material.toneMapped !== matToneMapped) {
          m.corona.material.toneMapped = matToneMapped;
          m.corona.material.needsUpdate = true;
        }
      }
    }
  }
  if (renderer) {
    renderer.toneMappingExposure = exposure;
  }

  // The rendering and hit testing share the instantaneous cockpit velocity.
  cockpitAberration.beta.value = 0;
  if (camera) {
    const topDown = props.viewMode === '2d';
    camera.up.set(0, topDown ? 0 : 1, topDown ? -1 : 0);
    const targetFov =
      props.isNavigating && props.relativisticView && props.cockpitView
        ? 50 + effectiveBeta.value * 38
        : 50;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 5);
      camera.updateProjectionMatrix();
    }

    if (props.isNavigating && props.cockpitView && props.activeRoute && activeRouteCurvePtsLy.length >= 2) {
      // Disable body lock so it never fights with cockpit camera
      lockedBody = null;
      lockSettled = false;

      const s = sampleRouteAtProgress(props.activeRoute, props.flightProgress, props.navLaunchEpochMs);
      const nPts = activeRouteCurvePtsLy.length;
      const totalSec = props.activeRoute.coordTimeSec;

      targetIcrsLy = [...s.posLy];
      desiredTargetIcrsLy = [...s.posLy];
      targetFrameLy = icrsToFrameLy(s.posLy, s.epochMs);
      starBufferDirty = true;

      const s0 = icrsToScene(s.p0, unitLy, undefined, s.epochMs);
      const s1 = icrsToScene(s.p1, unitLy, undefined, s.epochMs);
      const dir = s1.sub(s0);
      if (dir.lengthSq() < 1e-10) {
        // Fallback to overall route direction if local segment is degenerate
        const sEnd = icrsToScene(activeRouteCurvePtsLy[nPts - 1]!, unitLy, undefined, props.navLaunchEpochMs + totalSec * 1000);
        dir.copy(sEnd).sub(s0);
      }
      if (dir.lengthSq() < 1e-10) {
        dir.set(1, 0, 0);
      } else {
        dir.normalize();
      }
      camera.position.copy(dir).multiplyScalar(-1.2);
      camera.lookAt(dir.clone().multiplyScalar(100));

      cockpitAberration.beta.value = visualAberrationBeta.value;
    } else {
      // Standard Float64 orbital camera at radius 100 around (0,0,0)
      if (topDown) {
        camera.position.set(0, CAM_SCENE_RADIUS, 0);
      } else {
        const cosP = Math.cos(pitch);
        camera.position.set(
          CAM_SCENE_RADIUS * cosP * Math.cos(yaw),
          CAM_SCENE_RADIUS * Math.sin(pitch),
          CAM_SCENE_RADIUS * cosP * Math.sin(yaw),
        );
      }
      camera.lookAt(0, 0, 0);

    }

    camera.updateMatrixWorld();
    projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreenMatrix);
  }

  updateSkyboxOrientation();
  updateStarfieldPositions(unitLy);
  updateAndromedaImage(unitLy);
  updateGalaxyClouds(unitLy);
  const { visible, culled } = updateSolarSystemFrame(unitLy);
  const dynVisible = updateDynamicBodyModels(unitLy, dt);
  updateGalacticAndHaloOrbits(unitLy);
  renderContext = getFrameContext();
  updateDynamicVectors(unitLy);
  renderContext = undefined;

  if (renderer && scene && camera) {
    if (useBloomPipeline && composer && bloomPass) {
      const reduceBloom = camDistLy > (reducedBloomResolution ? 80_000 : 120_000);
      if (reduceBloom !== reducedBloomResolution && containerRef.value) {
        reducedBloomResolution = reduceBloom;
        resizeBloom(containerRef.value.clientWidth, containerRef.value.clientHeight);
      }
      bloomPass.strength = props.hdrBloomStrength;
      bloomPass.threshold = props.hdrEnabled ? 0.95 : 0.78;
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
    updateProjectedOverlay(unitLy);
  }

  // Throttle telemetry emission to ~8 Hz for bottom dynamic scale bar
  const now = performance.now();
  if (now - lastTelemetryTime > 120) {
    lastTelemetryTime = now;
    emit('camera-telemetry', {
      camDistLy,
      visibleMeshes: visible + dynVisible,
      culledMeshes: culled,
      visibleStars: props.catalog.stars.length,
    });
  }
}

function resizeBloom(width: number, height: number) {
  // Change only the glow buffers. UnrealBloomPass downsamples this size once more.
  const scale = Math.min(window.devicePixelRatio, 1.25) * (reducedBloomResolution ? 0.5 : 1);
  bloomPass?.setSize(Math.max(2, Math.floor(width * scale)), Math.max(2, Math.floor(height * scale)));
}

function handleResize() {
  if (!containerRef.value || !renderer || !camera) return;
  const w = containerRef.value.clientWidth;
  const h = containerRef.value.clientHeight;
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer?.setSize(w, h);
  resizeBloom(w, h);
}

onMounted(() => {
  if (!containerRef.value || !canvasRef.value) return;
  const w = containerRef.value.clientWidth || window.innerWidth;
  const h = containerRef.value.clientHeight || window.innerHeight;

  scene = new THREE.Scene();
  scene.background = new THREE.Color('#03060d');

  camera = new THREE.PerspectiveCamera(50, w / h, 0.05, 65000);

  renderer = new THREE.WebGLRenderer({
    canvas: canvasRef.value,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  // 16-bit HDR scene buffers with independently sized bloom targets.
  const hdrTarget = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    samples: 0,
  });
  composer = new EffectComposer(renderer, hdrTarget);
  composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
    props.hdrBloomStrength, // strength
    0.52, // radius
    0.95, // true HDR threshold (>0.95 linear radiance blooms; SDR planets/orbits stay razor-sharp)
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // Real Solar Directional Lighting + Dynamic Host-Star Lighting (for Exoplanet Systems!) + Ambient Fill
  sunLight = new THREE.PointLight('#fff6e5', 3.4, 0, 0);
  scene.add(sunLight);
  localStarLight = new THREE.PointLight('#fff4e0', 0, 0, 0);
  scene.add(localStarLight);
  scene.add(new THREE.AmbientLight('#4b5d7a', 0.42));

  buildSkybox();
  buildStaticGrid();
  buildSolarSystemNodes();
  buildGalaxyCloudsOnce();
  rebuildCatalogGalaxyPoints();
  andromedaImage = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 24, 24), new THREE.MeshBasicMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }));
  andromedaImage.matrixAutoUpdate = false;
  andromedaImage.visible = false;
  cockpitAberration.attach(andromedaImage);
  scene.add(andromedaImage);

  scene.add(
    gridGroup,
    orbitsGroup,
    exoOrbitsGroup,
    galacticOrbitsGroup,
    solarRootGroup,
    dynamicBodiesGroup,
    wormholeGroup,
    gateGroup,
    ...fields.map((f) => f.points),
    routeGroup,
  );

  // Selected-body highlighted Principia orbit line
  const selGeom = new THREE.BufferGeometry();
  selGeom.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(SELECTED_ORBIT_SAMPLES * 3), 3),
  );
  selectedOrbitLine = new THREE.Line(
    selGeom,
    new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.92 }),
  );
  selectedOrbitLine.frustumCulled = false;
  selectedOrbitLine.visible = false;
  scene.add(selectedOrbitLine);

  // Parked spacecraft circular orbit ring around origin body
  const parkGeom = new THREE.BufferGeometry();
  parkGeom.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array((PARKING_ORBIT_SAMPLES + 1) * 3), 3),
  );
  parkingOrbitLine = new THREE.Line(
    parkGeom,
    new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.9 }),
  );
  parkingOrbitLine.frustumCulled = false;
  parkingOrbitLine.visible = false;
  scene.add(parkingOrbitLine);

  // Pre-allocated KSP Patched-Conics lines (Departure Parking/Escape & Arrival Capture/Hyperbola)
  const makeConicLine = (samples: number, color: string, opacity: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((samples + 1) * 3), 3));
    const l = new THREE.Line(
      g,
      new THREE.LineBasicMaterial({ color, transparent: true, opacity }),
    );
    l.frustumCulled = false;
    l.visible = false;
    scene!.add(l);
    return l;
  };
  depOrbitLine = makeConicLine(CONIC_ELLIPSE_SAMPLES, '#38bdf8', 0.92);
  depHyperbolaLine = makeConicLine(CONIC_HYPER_SAMPLES, '#fb923c', 0.88);
  arrOrbitLine = makeConicLine(CONIC_ELLIPSE_SAMPLES, '#10b981', 0.92);
  arrHyperbolaLine = makeConicLine(CONIC_HYPER_SAMPLES, '#f59e0b', 0.88);

  rebuildStarCatalogBuffers();
  rebuildWormholeLines();
  rebuildRouteLine();

  window.addEventListener('resize', handleResize);
  window.addEventListener('pointerdown', resetGestureClick, true);
  window.addEventListener('click', suppressGestureClick, true);
  clock = new THREE.Clock();
  animate();
});

onBeforeUnmount(() => {
  clearGates();
  for (const { points } of fields) {
    points.geometry.dispose();
    points.material.dispose();
  }
  for (const line of waypointOrbitLines) {
    line.geometry.dispose();
    (line.material as THREE.Material).dispose();
  }
  cancelLongPress();
  cancelAnimationFrame(animFrameId);
  window.removeEventListener('resize', handleResize);
  window.removeEventListener('pointerdown', resetGestureClick, true);
  window.removeEventListener('click', suppressGestureClick, true);
  andromedaImage?.geometry.dispose();
  andromedaImage?.material.dispose();
  for (const texture of messierTextures.values()) texture.dispose();
  messierTextures.clear();
  catalogGalaxyPoints?.geometry.dispose();
  catalogGalaxyPoints?.material.dispose();
  composer?.dispose();
  renderer?.dispose();
});

watch(
  () => [props.catalog, props.referenceFrame, props.customFrameOriginId],
  () => {
    rebuildStarCatalogBuffers();
    rebuildWormholeLines();
  },
);

watch(() => props.catalog.galaxies, rebuildCatalogGalaxyPoints);
watch(() => props.wormholes, rebuildWormholeLines);

// When time ticks in a rotating reference frame, update starfield orientation smoothly!
watch(
  () => props.simEpochMs,
  () => {
    if (
      props.referenceFrame === 'earth_moon_rotating' ||
      props.referenceFrame === 'sun_earth_rotating' ||
      props.referenceFrame === 'sun_mars_rotating'
    ) {
      const ctx = getFrameContext();
      for (let i = 0; i < props.catalog.stars.length; i++) {
        const transformed = transformToFrame(props.catalog.stars[i]!.posLy, props.referenceFrame, ctx);
        starFrameCache[i] = transformed.every(Number.isFinite) ? transformed : [0, 0, 0];
      }
      starBufferDirty = true;
    }
  },
);

watch(
  () => props.viewMode,
  () => {
    if (pressedPointer !== null) suppressClick = true;
    clearMapDrag();
    activeTouches.clear();
    lastPinchDist = 0;
  },
);

watch(
  () => props.activeRoute,
  () => {
    rebuildRouteLine();
  },
);
</script>

<style scoped lang="scss">
.star-map-root {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #03060d;
  user-select: none;
  -webkit-touch-callout: none;
  touch-action: none;
  cursor: grab;

  &:active {
    cursor: grabbing;
  }
}

.star-map-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.labels-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.grid-distance-label {
  position: absolute;
  transform: translate(-50%, -50%);
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(5, 11, 22, 0.82);
  color: #cbd5e1;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  pointer-events: none;
}

.target-reticle {
  position: absolute;
  top: 0;
  left: 0;
  width: 28px;
  height: 28px;
  margin-left: -14px;
  margin-top: -14px;
  border: 1.5px solid rgba(255, 255, 255, 0.85);
  border-radius: 50%;
  box-shadow: 0 0 0 1px rgba(22, 119, 255, 0.65);
  pointer-events: none;
  z-index: 15;
}

/* Clean, minimal astronomical text labels (no bulky bordered pills!) */
.map-label {
  position: absolute;
  top: 0;
  left: 0;
  margin-left: 7px;
  margin-top: -9px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: rgba(241, 245, 249, 0.92);
  font-size: 11.5px;
  font-weight: 500;
  letter-spacing: 0.01em;
  white-space: nowrap;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.85);
  pointer-events: auto;
  cursor: pointer;

  &:hover {
    color: #ffffff;
    z-index: 25;
  }

  &.is-selected {
    color: #93c5fd;
    font-weight: 600;
    z-index: 24;
  }

  &.is-search-match:not(.is-origin, .is-dest) {
    margin-left: -10px;
    margin-top: -20px;
    padding: 2px 7px 2px 0;
    border-radius: 8px;
    background: #12375b;
    color: #e8f5ff;
    opacity: 1;
    z-index: 23;
  }

  &.is-search-match.is-selected:not(.is-origin, .is-dest) {
    background: #086ac4;
    z-index: 25;
  }

  &.is-origin,
  &.is-waypoint,
  &.is-dest {
    margin-left: -10px;
    margin-top: -12px;
    padding: 2px 8px 2px 3px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.95);
    color: #111827;
    font-weight: 600;
    font-size: 12px;
    text-shadow: none;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
    z-index: 26;
  }

  &.is-midpoint {
    pointer-events: none;
    color: #bae6fd;
    font-size: 11px;
    z-index: 20;
  }
}

.map-pin {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  font-size: 10.5px;
  font-weight: 700;
  color: #ffffff;

  &.origin {
    background: #10b981;
  }
  &.dest {
    background: #ef4444;
  }
  &.waypoint {
    background: #2563eb;
  }
}

.subpixel-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 6px currentColor;
}

.mid-diamond {
  width: 7px;
  height: 7px;
  background: #38bdf8;
  transform: rotate(45deg);
  display: inline-block;
}

/* 3D KSP Maneuver Node Pin */
.maneuver-node-pin {
  position: absolute;
  top: 0;
  left: 0;
  margin-left: -12px;
  margin-top: -12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px 2px 3px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.88);
  border: 1.5px solid #38bdf8;
  color: #f8fafc;
  font-size: 11px;
  font-weight: 600;
  pointer-events: auto;
  cursor: pointer;
  z-index: 28;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);

  &.active {
    background: #1677ff;
    border-color: #ffffff;
    z-index: 32;
  }
}

.mn-num {
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
  font-size: 10px;
}

.mn-dv {
  white-space: nowrap;
}

.mn-handles {
  position: absolute;
  top: calc(100% + 4px);
  left: 50%;
  display: flex;
  gap: 4px;
  transform: translateX(-50%);
  white-space: nowrap;

  button {
    min-width: 40px;
    min-height: 32px;
    border: 1px solid currentColor;
    border-radius: 6px;
    background: #0f172a;
    cursor: ew-resize;
    touch-action: none;
  }

  .mn-prograde { color: #86efac; }
  .mn-normal { color: #d8b4fe; }
  .mn-radial { color: #67e8f9; }
}

.mn-drag-value {
  position: absolute;
  top: calc(100% + 4px);
  left: 50%;
  padding: 2px 6px;
  border-radius: 4px;
  background: #0f172a;
  transform: translateX(-50%);
}

.ct-hint {
  margin-top: 5px;
  padding-top: 4px;
  border-top: 1px dashed #e5e7eb;
  font-size: 10.5px;
  color: #1677ff;
  font-weight: 500;
}

/* Target Capture / Rendezvous Intercept Marker */
.capture-marker {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 23;
}

.capture-ring {
  position: absolute;
  left: -9px;
  top: -9px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1.5px dashed #f59e0b;
  box-shadow: 0 0 8px rgba(245, 158, 11, 0.55);
}

.capture-tag {
  position: absolute;
  left: 13px;
  top: -11px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px 2px 3px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.86);
  border: 1px solid rgba(245, 158, 11, 0.55);
  color: #fef3c7;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  backdrop-filter: blur(6px);
}

.capture-badge {
  padding: 0 5px;
  border-radius: 4px;
  background: #f59e0b;
  color: #111827;
  font-size: 10px;
  font-weight: 700;
}

/* Interactive Curve Hover Probe & Telemetry Card */
.curve-probe-dot {
  position: absolute;
  top: 0;
  left: 0;
  width: 10px;
  height: 10px;
  margin-left: -5px;
  margin-top: -5px;
  border-radius: 50%;
  background: #ffffff;
  border: 2px solid #1677ff;
  box-shadow: 0 0 10px rgba(22, 119, 255, 0.85);
  pointer-events: none;
  z-index: 38;
}

.curve-tooltip {
  position: absolute;
  top: 0;
  left: 0;
  width: 228px;
  padding: 9px 11px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.96);
  color: #111827;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
  pointer-events: none;
  z-index: 40;
}

.ct-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 5px;
  margin-bottom: 5px;
  border-bottom: 1px solid #e5e7eb;
}

.ct-title {
  font-size: 12px;
  font-weight: 700;
  color: #111827;
}

.ct-date {
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #6b7280;
}

.ct-row {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  color: #6b7280;
  line-height: 1.65;

  strong {
    color: #111827;
    font-weight: 600;
  }

  .ct-blue {
    color: #1677ff;
  }
}

.ct-coord {
  margin-top: 5px;
  padding-top: 5px;
  border-top: 1px solid #f3f4f6;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
  color: #4b5563;
}

.conic-badge {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: center;
  margin-left: 8px;
  margin-top: -12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px 2px 3px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  background: rgba(15, 23, 42, 0.86);
  color: #f8fafc;
  border: 1px solid rgba(148, 163, 184, 0.35);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
  pointer-events: none;
}
.conic-badge .cb-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 800;
  color: #ffffff;
}
.conic-badge.cb-pe {
  border-color: rgba(16, 185, 129, 0.65);
}
.conic-badge.cb-pe .cb-tag {
  background: #10b981;
}
.conic-badge.cb-ap {
  border-color: rgba(56, 189, 248, 0.65);
}
.conic-badge.cb-ap .cb-tag {
  background: #0284c7;
}
.conic-badge.cb-flyby {
  border-color: rgba(192, 132, 252, 0.7);
}
.conic-badge.cb-flyby .cb-tag {
  background: #9333ea;
}
.conic-badge.cb-dep {
  border-color: rgba(251, 146, 60, 0.7);
}
.conic-badge.cb-dep .cb-tag {
  background: #ea580c;
}

.ship-frame-ruler,
.ship-frame-ruler-label {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
}

.ship-frame-ruler {
  border-top: 2px dashed #7dd3fc;
  transform-origin: left center;
}

.ship-frame-ruler-label {
  z-index: 35;
  margin: 6px 0 0 4px;
  padding: 1px 4px;
  border-radius: 3px;
  background: #0f172a;
  color: #bae6fd;
  font-size: 11px;
  white-space: nowrap;
}

.ship-marker {
  position: absolute;
  top: 0;
  left: 0;
  margin-left: -8px;
  margin-top: -8px;
  width: 16px;
  height: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 41;
  pointer-events: auto;
  cursor: pointer;
  border: 0;
  padding: 0;
  background: transparent;
  overflow: visible;

  &::before {
    content: '';
    position: absolute;
    inset: -16px;
    border-radius: 50%;
    clip-path: circle(50%);
  }

  &.ship-selected .ship-arrow {
    border-bottom-color: #fde68a;
  }
}

.ship-label {
  position: absolute;
  left: 20px;
  white-space: nowrap;
  color: #fde68a;
  text-shadow: 0 1px 4px #000;
  font-size: 12px;
  pointer-events: none;
}

.ship-arrow {
  width: 0;
  height: 0;
  border-left: 6px solid transparent;
  border-right: 6px solid transparent;
  border-bottom: 12px solid #ffffff;
  filter: drop-shadow(0 0 5px #1677ff);
}

.relativistic-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 18;
}

.cockpit-reticle {
  position: absolute;
  z-index: 18;
  top: 50%;
  left: 50%;
  pointer-events: none;
  transform: translate(-50%, -50%);
  width: 132px;
  height: 132px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.reticle-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1px solid rgba(147, 197, 253, 0.45);
  transition: transform 0.12s linear;
}

.reticle-cross-h {
  position: absolute;
  width: 20px;
  height: 1px;
  background: rgba(147, 197, 253, 0.55);
}

.reticle-cross-v {
  position: absolute;
  width: 1px;
  height: 20px;
  background: rgba(147, 197, 253, 0.55);
}

</style>

