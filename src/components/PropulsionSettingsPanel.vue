<template>
  <div
    v-if="propulsionMode === 'constant_accel' || propulsionMode === 'accel_coast_decel'"
    class="param-panel"
  >
    <div class="param-title-row">
      <span>恒定推力加速度</span>
      <strong>{{ accelG.toFixed(2) }} g</strong>
    </div>
    <q-slider v-model="accelG" :min="0.05" :max="10" :step="0.05" color="primary" dense />
    <template v-if="propulsionMode === 'accel_coast_decel'">
      <div class="param-title-row coast-speed-row">
        <label for="coast-speed">目标巡航速度</label>
        <div class="coast-speed-controls">
          <NonnegativeNumberInput
            id="coast-speed"
            :key="unit"
            :model-value="coastSpeed ?? 0"
            @update:model-value="coastSpeed = $event"
            class="coast-speed"
            :max="unit === 'c' ? 1 : cKmS"
            aria-describedby="coast-speed-hint"
          />
          <select v-model="unit" class="coast-speed-unit" aria-label="巡航速度单位">
            <option value="c">c</option>
            <option value="km/s">km/s</option>
          </select>
        </div>
      </div>
      <div id="coast-speed-hint" class="param-muted">
        加速 → 关机滑行 → 减速。留空或填 0 按飞船可用 Δv 自动规划。
      </div>
    </template>
  </div>

  <div v-else-if="propulsionMode === 'jump'" class="param-panel">
    <template v-if="jump">
      <div class="param-title-row">
        <strong>{{ jump.name }}</strong
        ><span>单跳 {{ jump.rangeLy }} 光年</span>
      </div>
      <div class="param-muted">
        充能 {{ jump.chargeDays }} 天 · 跳间冷却 {{ jump.cooldownDays }} 天（模拟值）
      </div>
    </template>
    <span v-else>未安装跃迁引擎 · 可选《群星》泰坦级旗舰</span>
  </div>
  <div v-else-if="propulsionMode === 'warp'" class="param-panel">
    <div v-if="warp" class="param-muted">
      {{ warp.name }} · 单段 {{ warp.rangeLy }} 光年（模拟值）
    </div>
    <div v-if="selectedShip.curvatureSpeedC !== undefined" class="param-title-row">
      <span>曲率推进表观巡航速度</span>
      <strong>{{ selectedShip.curvatureSpeedC }} c</strong>
    </div>
    <template v-else>
      <div class="param-title-row">
        <span>曲速级别 (TNG)</span>
        <strong
          >Warp {{ warpLevel.toFixed(1) }} ({{
            warpFactorToSpeedC(warpLevel).toFixed(0)
          }}
          c)</strong
        >
      </div>
      <q-slider
        v-model="warpLevel"
        :min="1"
        :max="selectedShip.maxWarp ?? 9.9"
        :step="0.01"
        color="primary"
        dense
      />
    </template>
  </div>

  <div v-else-if="propulsionMode === 'hyperspace'" class="param-panel">
    <div class="param-title-row">
      <span>超空间等级 (越小越快)</span>
      <strong>Class {{ hyperClass.toFixed(1) }}</strong>
    </div>
    <q-slider v-model="hyperClass" :min="0.3" :max="4.0" :step="0.1" color="primary" dense />
  </div>
</template>

<script setup lang="ts">
import NonnegativeNumberInput from '@/components/NonnegativeNumberInput.vue';
import type { PropulsionMode } from '@/types/astronomy';
import type { ShipSpec } from '@/types/astronomy';

const accelG = defineModel<number>('accelG', { required: true });
const coastSpeed = defineModel<number | undefined>('coastSpeed', { required: true });
const unit = defineModel<'c' | 'km/s'>('unit', { required: true });
const warpLevel = defineModel<number>('warpLevel', { required: true });
const hyperClass = defineModel<number>('hyperClass', { required: true });

import { computed } from 'vue';
const props = defineProps<{
  propulsionMode: PropulsionMode;
  selectedShip: ShipSpec;
  cKmS: number;
  warpFactorToSpeedC: (level: number) => number;
}>();
const jump = computed(() => props.selectedShip.engines?.find((e) => e.mode === 'jump'));
const warp = computed(() => props.selectedShip.engines?.find((e) => e.mode === 'warp'));
</script>

<style scoped lang="scss">
.param-panel {
  margin: 0 14px 10px;
  padding: 10px 12px;
  background: #f9fafb;
  border-radius: 8px;
  font-size: 12px;
  color: #374151;
}
.param-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.param-muted {
  color: #6b7280;
  font-size: 11px;
}
.coast-speed-controls {
  display: flex;
  align-items: center;
  gap: 4px;
}
.coast-speed-unit {
  border: 1px solid #d1d5db;
  border-radius: 5px;
  padding: 2px 4px;
  font-size: 11px;
}
</style>
