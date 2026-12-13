<template>
  <div class="mode-tab-bar">
    <button v-for="m in propulsionModes" :key="m.id" class="mode-tab" :class="{ active: propulsionMode === m.id }" @click="propulsionMode = m.id">
      {{ m.label }}
    </button>
  </div>

  <div class="od-section">
    <div class="od-inputs">
      <div class="od-line" @click.stop="$emit('focus-search', 'origin')">
        <span class="dot-pin origin">起</span>
        <span class="od-text">{{ originBody?.zh || '选择起点' }}</span>
        <span class="od-sub">{{ originBody ? formatDistanceLy(originBody.distLy) : '' }}</span>
      </div>
      <div class="od-sep" />
      <template v-if="propulsionMode !== 'nbody_maneuver'">
        <q-toggle v-if="rangeLimited && !waypoints.length" v-model="autoWaypoints"
          dense size="sm" color="primary" label="自动途经点" class="q-my-xs" />
        <div v-for="(body, index) in automaticStops" :key="body.id" class="waypoint-row">
          <span class="waypoint-number">{{ index + 1 }}</span>
          <span class="od-text" :title="body.zh">{{ body.zh }}</span>
          <span class="param-muted">自动</span>
        </div>
        <div v-for="(stop, index) in resolvedWaypoints" :key="stop.index">
          <div class="waypoint-row">
            <span class="waypoint-number">{{ index + 1 }}</span>
            <span class="od-text" :title="stop.body.zh">{{ stop.body.zh }}</span>
            <button type="button" :disabled="index === 0" :aria-label="`上移途经点 ${index + 1}`" @click="$emit('move-waypoint', index, -1)"><q-icon name="keyboard_arrow_up" /></button>
            <button type="button" :disabled="index === resolvedWaypoints.length - 1" :aria-label="`下移途经点 ${index + 1}`" @click="$emit('move-waypoint', index, 1)"><q-icon name="keyboard_arrow_down" /></button>
            <button type="button" :aria-label="`移除途经点 ${index + 1}`" @click="$emit('remove-waypoint', stop.index)"><q-icon name="close" /></button>
          </div>
          <label v-if="waypointRefuelAvailable" class="waypoint-refuel">
            <q-icon name="local_gas_station" size="16px" />
            <span>可供补给</span>
            <NonnegativeNumberInput :model-value="waypoints[stop.index]?.refuelTons ?? 0"
              :aria-label="`${stop.body.zh}第 ${index + 1} 站补给量（吨）`"
              @update:model-value="$emit('refuel', stop.index, $event)" />
            <span>吨</span>
          </label>
        </div>
        <div v-if="resolvedWaypoints.length && !waypointRefuelAvailable" class="param-muted">
          途经点补给适用于单级载具，星舰可选无补给或 LEO 油库起航。
        </div>
        <button type="button" class="waypoint-add" @click.stop="$emit('focus-search', 'waypoint')"><q-icon name="add" /> 添加途经点</button>
      </template>
      <div class="od-line" @click.stop="$emit('focus-search', 'destination')">
        <span class="dot-pin dest">终</span>
        <span class="od-text">{{ destBody?.zh || '选择终点' }}</span>
        <span class="od-sub">{{ destBody ? formatDistanceLy(destBody.distLy) : '' }}</span>
      </div>
    </div>
    <button class="swap-btn" title="交换起终点" @click="$emit('swap')"><q-icon name="swap_vert" size="20px" /></button>
  </div>

  <div class="preset-row">
    <button v-for="p in routePresets" :key="p.label" class="preset-tag" @click="$emit('apply-preset', p)">{{ p.label }}</button>
  </div>

  <div class="ship-selector-row" @click="$emit('open-ship')">
    <div class="ship-info">
      <div class="ship-title">{{ selectedShip.zh }}</div>
      <div class="ship-meta">可用 Δv <strong>{{ formatDeltaV(shipAvailableDv) }}</strong> · 巡航 {{ selectedShip.cruiseAccelG }}g</div>
    </div>
    <span class="ship-action">更换 <q-icon name="chevron_right" size="16px" /></span>
  </div>

  <div v-if="selectedShip.orbitalDepot" class="param-panel">
    <div class="param-title-row">
      <span>油库星舰在轨补给</span>
      <span class="param-muted">
        {{ depotRefuelMode === 'none' ? '单发残余推进剂'
          : depotRefuelMode === 'leo_depot' ? `需约 ${selectedShip.orbitalDepot.tankerFlightsLeo} 次油轮加注`
          : `HEEO 二次补给 (+${selectedShip.orbitalDepot.heeoBonusDvKmS} km/s)` }}
      </span>
    </div>
    <div class="seg-group q-mt-xs">
      <button class="seg-btn" :class="{ active: depotRefuelMode === 'none' }" @click="depotRefuelMode = 'none'">无补给</button>
      <button class="seg-btn" :class="{ active: depotRefuelMode === 'leo_depot' }" @click="depotRefuelMode = 'leo_depot'">LEO 油库满油</button>
      <button class="seg-btn" :class="{ active: depotRefuelMode === 'heeo_depot' }" @click="depotRefuelMode = 'heeo_depot'">HEEO 二次补给</button>
    </div>
    <div class="param-title-row q-mt-sm">
      <span>{{ selectedShip.kickStage ? '上面级终端有效载荷' : '有效载荷' }}</span>
      <strong>{{ starshipPayloadTons }} t</strong>
    </div>
    <q-slider v-model="starshipPayloadTons" :min="0" :max="selectedShip.orbitalDepot.maxPayloadTons"
      :step="selectedShip.kickStage ? 5 : 10" color="primary" dense />
    <div v-if="selectedShip.kickStage" class="param-muted q-mt-xs">
      内置一次性三级：{{ selectedShip.kickStage.name }}（Isp {{ selectedShip.kickStage.ispSec }}s）
    </div>
  </div>
</template>

<script setup lang="ts">
import NonnegativeNumberInput from '@/components/NonnegativeNumberInput.vue';
import type { CelestialBody, PropulsionMode, ReferenceFrameId } from '@/types/astronomy';
import type { ShipSpec } from '@/types/astronomy';

export interface RoutePreset {
  label: string;
  originMatch: string;
  destMatch: string;
  shipId: string;
  mode: PropulsionMode;
  frame?: ReferenceFrameId;
  waypoints?: { bodyId: string; refuelTons: number }[];
  coastSpeedKmS?: number;
}

const propulsionMode = defineModel<PropulsionMode>('propulsionMode', { required: true });
const autoWaypoints = defineModel<boolean>('autoWaypoints', { required: true });
const depotRefuelMode = defineModel<'none' | 'leo_depot' | 'heeo_depot'>('depotRefuelMode', { required: true });
const starshipPayloadTons = defineModel<number>('starshipPayloadTons', { required: true });

defineProps<{
  propulsionModes: readonly { id: PropulsionMode; label: string }[];
  originBody: CelestialBody | null;
  destBody: CelestialBody | null;
  resolvedWaypoints: readonly { index: number; body: CelestialBody }[];
  waypoints: readonly { refuelTons: number }[];
  rangeLimited: boolean;
  automaticStops: readonly CelestialBody[];
  waypointRefuelAvailable: boolean;
  routePresets: readonly RoutePreset[];
  selectedShip: ShipSpec;
  shipAvailableDv: number;
  formatDistanceLy: (d: number) => string;
  formatDeltaV: (d: number) => string;
}>();
defineEmits<{
  'focus-search': [target: 'origin' | 'destination' | 'waypoint'];
  'move-waypoint': [index: number, delta: 1 | -1];
  'remove-waypoint': [index: number];
  refuel: [index: number, tons: number];
  swap: [];
  'apply-preset': [preset: RoutePreset];
  'open-ship': [];
}>();
</script>

<style scoped lang="scss">
.mode-tab-bar { display: flex; gap: 3px; padding: 8px 14px 4px; flex-wrap: wrap; }
.mode-tab { border: 1px solid #e5e7eb; background: #fff; color: #4b5563; border-radius: 7px; padding: 5px 9px; font-size: 11.5px; cursor: pointer; &.active { border-color: #1677ff; color: #1677ff; background: #eff6ff; font-weight: 600; } }
.od-section { display: flex; align-items: center; gap: 6px; margin: 6px 14px; }
.od-inputs { flex: 1; min-width: 0; border: 1px solid #e5e7eb; border-radius: 9px; padding: 4px 8px; background: #fff; }
.od-line { display: flex; align-items: center; gap: 7px; padding: 6px 2px; cursor: pointer; }
.dot-pin { width: 18px; height: 18px; border-radius: 50%; color: #fff; font-size: 10px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; &.origin { background: #16a34a; } &.dest { background: #dc2626; } }
.od-text { flex: 1; min-width: 0; font-size: 12.5px; color: #111827; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.od-sub { font-size: 10.5px; color: #6b7280; white-space: nowrap; }
.od-sep { height: 1px; background: #f1f5f9; margin: 0 4px; }
.waypoint-row { display: flex; align-items: center; gap: 5px; padding: 4px 2px; font-size: 12px; color: #374151; button { border: 0; background: transparent; color: #6b7280; cursor: pointer; } }
.waypoint-number { width: 16px; height: 16px; border-radius: 50%; background: #eff6ff; color: #1677ff; font-size: 10px; display: inline-flex; align-items: center; justify-content: center; }
.waypoint-refuel { display: flex; align-items: center; gap: 4px; padding: 2px 4px 6px 22px; font-size: 11px; color: #4b5563; }
.waypoint-add { border: 0; background: transparent; color: #1677ff; font-size: 11.5px; cursor: pointer; padding: 4px 2px; }
.swap-btn { border: 1px solid #e5e7eb; background: #fff; color: #4b5563; border-radius: 8px; width: 34px; height: 64px; cursor: pointer; }
.preset-row { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 14px; }
.preset-tag { border: 1px solid #e5e7eb; background: #fff; color: #4b5563; border-radius: 999px; padding: 4px 8px; font-size: 10.5px; cursor: pointer; &:hover { border-color: #1677ff; color: #1677ff; } }
.ship-selector-row { display: flex; align-items: center; justify-content: space-between; margin: 6px 14px; padding: 8px 10px; border: 1px solid #e5e7eb; border-radius: 9px; background: #fff; cursor: pointer; }
.ship-title { font-size: 12.5px; font-weight: 700; color: #111827; }
.ship-meta { margin-top: 2px; font-size: 10.5px; color: #6b7280; }
.ship-action { color: #1677ff; font-size: 11px; display: inline-flex; align-items: center; }
.param-panel { margin: 0 14px 10px; padding: 10px 12px; background: #f9fafb; border-radius: 8px; font-size: 12px; color: #374151; }
.param-title-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.param-muted { color: #6b7280; font-size: 11px; }
.seg-group { display: flex; gap: 4px; }
.seg-btn { flex: 1; border: 1px solid #e5e7eb; background: #fff; color: #4b5563; border-radius: 6px; padding: 6px 4px; font-size: 11px; cursor: pointer; &.active { border-color: #1677ff; color: #1677ff; background: #eff6ff; } }
</style>

