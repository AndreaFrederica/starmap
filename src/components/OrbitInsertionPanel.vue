<template>
  <div class="param-panel">
    <div class="param-title-row q-mt-sm">
      <span>出发轨道近心点</span>
      <strong>{{ formatDistanceLy(departureParkingAltitude / lyInKm) }} · e={{ originOrbitEcc.toFixed(2) }}</strong>
    </div>
    <q-slider v-model="departureParkingAltitude" :min="departureParkingScale ? 0.001 : 150"
      :max="departureParkingScale ? departureParkingScale * 1.4 : 36000" :step="departureParkingScale ? 0.001 : 50" color="cyan-7" dense />
    <div v-if="!departureParkingScale" class="nbody-quick-row q-mb-xs">
      <button class="nbody-preset" :class="{ active: originOrbitEcc < 0.05 && originOrbitAltKm <= 400 }"
        @click="originOrbitAltKm = 200; originOrbitEcc = 0">LEO 200km 圆轨</button>
      <button class="nbody-preset" :class="{ active: originOrbitEcc >= 0.55 }"
        @click="originOrbitAltKm = 300; originOrbitEcc = 0.7">HEEO 高椭圆 e=0.7</button>
    </div>
    <q-slider v-model="originOrbitEcc" :min="0" :max="0.85" :step="0.05" color="cyan-7" dense />
    <div class="param-title-row q-mt-xs">
      <span>出发点火位置 (真近点角 ν)</span>
      <strong>{{ originBurnAnomalyDeg === 0 ? '0° (近心点 Pe)' : originBurnAnomalyDeg === 180 ? '180° (远心点 Ap)' : `${originBurnAnomalyDeg}°` }}</strong>
    </div>
    <q-slider v-model="originBurnAnomalyDeg" :min="0" :max="360" :step="15" color="cyan-7" dense />

    <div class="param-title-row q-mt-sm">
      <span>目标轨道捕获方式</span>
      <span class="param-muted">
        {{ targetCaptureMode === 'auto' ? '自动推荐' : targetCaptureMode === 'circular' ? '圆轨停泊'
          : targetCaptureMode === 'elliptical' ? `椭圆 e=${targetOrbitEcc.toFixed(2)}`
          : targetCaptureMode === 'aerobrake' ? '推进制动（旧气动设定）' : '飞掠不制动' }}
      </span>
    </div>
    <div class="seg-group q-mt-xs">
      <button class="seg-btn" :class="{ active: targetCaptureMode === 'auto' }" @click="targetCaptureMode = 'auto'">自动</button>
      <button class="seg-btn" :class="{ active: targetCaptureMode === 'circular' }" @click="targetCaptureMode = 'circular'">圆轨</button>
      <button class="seg-btn" :class="{ active: targetCaptureMode === 'elliptical' }" @click="targetCaptureMode = 'elliptical'">椭圆</button>
      <button class="seg-btn" :class="{ active: targetCaptureMode === 'flyby' }" @click="targetCaptureMode = 'flyby'">飞掠</button>
    </div>

    <template v-if="targetCaptureMode !== 'flyby' && (targetCaptureMode !== 'auto' || arrivalParkingScale)">
      <div class="param-title-row q-mt-xs">
        <span>目标近心点高度</span>
        <strong>{{ formatDistanceLy(arrivalParkingAltitude / lyInKm) }}</strong>
      </div>
      <q-slider v-model="arrivalParkingAltitude" :min="arrivalParkingScale ? 0.001 : 100"
        :max="arrivalParkingScale ? arrivalParkingScale * 1.4 : 50000" :step="arrivalParkingScale ? 0.001 : 100" color="indigo-6" dense />
    </template>

    <template v-if="targetCaptureMode === 'elliptical'">
      <div class="param-title-row q-mt-xs"><span>目标轨道偏心率 (e)</span><strong>{{ targetOrbitEcc.toFixed(2) }}</strong></div>
      <q-slider v-model="targetOrbitEcc" :min="0.05" :max="0.95" :step="0.05" color="indigo-6" dense />
    </template>
  </div>

  <div class="param-panel">
    <q-expansion-item dense :label="propulsionMode === 'nbody_maneuver' ? '多体出发轨道面' : '出发与到达轨道面'" class="q-mt-sm">
      <div v-for="(orbit, side) in parkingOrientations" v-show="side === 'departure' || targetCaptureMode !== 'flyby'" :key="side" class="q-mb-sm">
        <template v-if="side === 'departure' || propulsionMode !== 'nbody_maneuver'">
          <q-toggle v-model="orbit.manual" dense :label="side === 'departure' ? '指定出发轨道面' : '指定到达轨道面'" />
          <div v-if="orbit.manual" class="row q-col-gutter-xs q-mt-xs">
            <div v-for="(label, index) in parkingAngleLabels" :key="label" class="col-6">
              <q-input :model-value="orbit.angles[index]" @update:model-value="(value) => setParkingAngle(orbit.angles, index, value)"
                dense outlined type="number" min="0" :max="index === 0 ? 180 : 360" step="any" :label="label" />
            </div>
          </div>
        </template>
      </div>
      <div class="text-caption">轨道角度以 J2000 黄道面为基准。启用手动轨道面后，真近点角指定该端的点火位置。</div>
    </q-expansion-item>
  </div>
</template>

<script setup lang="ts">
import type { ParkingOrientation, PropulsionMode } from '@/types/astronomy';

const departureParkingAltitude = defineModel<number>('departureParkingAltitude', { required: true });
const originOrbitEcc = defineModel<number>('originOrbitEcc', { required: true });
const originOrbitAltKm = defineModel<number>('originOrbitAltKm', { required: true });
const originBurnAnomalyDeg = defineModel<number>('originBurnAnomalyDeg', { required: true });
const targetCaptureMode = defineModel<'auto' | 'circular' | 'elliptical' | 'aerobrake' | 'flyby'>('targetCaptureMode', { required: true });
const targetOrbitEcc = defineModel<number>('targetOrbitEcc', { required: true });
const arrivalParkingAltitude = defineModel<number>('arrivalParkingAltitude', { required: true });

defineProps<{
  propulsionMode: PropulsionMode;
  departureParkingScale: number | undefined;
  arrivalParkingScale: number | undefined;
  parkingOrientations: Record<'departure' | 'arrival', { manual: boolean; angles: ParkingOrientation }>;
  parkingAngleLabels: readonly string[];
  setParkingAngle: (angles: ParkingOrientation, index: number, value: string | number | null) => void;
  formatDistanceLy: (d: number) => string;
  lyInKm: number;
}>();
</script>


<style scoped lang="scss">
.param-panel { margin: 0 14px 10px; padding: 10px 12px; background: #f9fafb; border-radius: 8px; font-size: 12px; color: #374151; }
.param-title-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.param-muted { color: #6b7280; font-size: 11.5px; }
.seg-group { display: flex; gap: 4px; }
.seg-btn { flex: 1; border: 1px solid #e5e7eb; background: #fff; color: #4b5563; border-radius: 6px; padding: 6px 4px; font-size: 11.5px; cursor: pointer; &.active { border-color: #1677ff; color: #1677ff; background: #eff6ff; } }
.nbody-quick-row { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.nbody-preset { border: 1px solid #e5e7eb; background: #fff; color: #4b5563; border-radius: 6px; padding: 4px 7px; font-size: 10.5px; cursor: pointer; &.active { border-color: #1677ff; color: #1677ff; background: #eff6ff; } }
</style>
