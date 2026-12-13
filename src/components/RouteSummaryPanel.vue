<template>
  <div v-if="route" class="route-result">
    <div v-if="route.legs" class="param-muted">{{ route.subtitle }}</div>
    <div v-else-if="route.speedReferenceBodyId === 'sgr-a' && route.mode === 'hohmann'" class="param-muted">{{ route.subtitle }}</div>
    <div v-if="orbitPreviews.length" class="row q-gutter-xs q-mb-sm" aria-label="预估轨道">
      <q-btn v-for="(orbit, index) in orbitPreviews" :key="index" flat dense no-caps color="primary"
        :label="`${orbit.bodyZh} · ${orbit.isFlyby ? '预估飞掠' : '预估轨道'}`"
        @click="$emit('focus-orbit', orbit)" />
    </div>
    <div class="result-head">
      <div>
        <div class="result-time">{{ formatDurationSec(route.properTimeSec) }}</div>
        <div class="result-sub">
          {{ formatDistanceLy(route.legs ? route.pathDistanceLy : route.directDistanceLy) }}
          <template v-if="route.peakGamma > 1.02"> · 地球耗时 {{ formatDurationSec(route.coordTimeSec) }}</template>
        </div>
      </div>
      <span class="status-tag" :class="route.feasible ? 'ok' : 'warn'">{{ route.feasible ? 'Δv 充裕' : '超包线' }}</span>
    </div>

    <div class="dv-block">
      <div class="dv-row">
        <span>
          {{ route.peakGamma > 1.02 && (route.mode === 'constant_accel' || route.mode === 'accel_coast_decel') ? '相对论 Δv（快度预算）' : '所需 Δv' }}
          <strong>{{ formatDeltaV(route.requiredDeltaVKmS) }}</strong>
        </span>
        <span :class="route.feasible ? 'txt-ok' : 'txt-warn'">
          {{ route.itineraryFuel ? '最高单段 ' : '' }}{{ Math.min(999, Math.round(route.deltaVUtilization * 100)) }}%
        </span>
      </div>
      <div class="dv-bar">
        <div class="dv-bar-fill" :class="route.feasible ? 'ok' : 'warn'" :style="{ width: `${Math.min(100, route.deltaVUtilization * 100)}%` }" />
      </div>
      <div class="dv-caption">
        {{ route.feasibilityNote }} · {{ route.speedReferenceBodyId ? `相对${speedReferenceName}峰值`
          : route.mode === 'hohmann' && route.legs?.length ? '各航段峰值的最大值' : '峰值' }}
        {{ formatSpeed(route.peakVelKmS, route.peakBeta) }}
      </div>
      <div v-if="route.mode === 'hohmann' && route.hohmannInfo" class="dv-caption">
        出发点火 {{ formatDeltaV(route.hohmannInfo.departureBurnKmS) }} · 抵达制动 {{ formatDeltaV(route.hohmannInfo.arrivalBurnKmS) }}
        <br />按当前出发日期和飞行时间求解，Δv 随发射窗口变化。
      </div>
      <div v-if="route.sublightMass" class="dv-caption">
        干重 {{ formatMassTons(route.sublightMass.dryTons) }} · 出发湿重 {{ formatMassTons(route.sublightMass.departureTons) }}
        <br />最低出发湿重 {{ formatMassTons(route.sublightMass.minimumDepartureTons) }}
        <br />最低推进剂 {{ formatMassTons(route.propellantNeededTons) }} / 装载 {{ formatMassTons(route.sublightMass.loadedPropellantTons) }}
        <br />
        <template v-if="route.propellantNeededTons > route.sublightMass.loadedPropellantTons">
          缺 {{ formatMassTons(route.propellantNeededTons - route.sublightMass.loadedPropellantTons) }}
        </template>
        <template v-else>抵达余量 {{ formatMassTons(route.sublightMass.arrivalPropellantTons) }}</template>
      </div>
      <div v-if="route.itineraryFuel" class="dv-caption">
        合计补给 {{ formatMassTons(route.itineraryFuel.suppliedTons) }}
        <template v-if="route.itineraryFuel.arrivalTons !== null">
          · 全程消耗 {{ formatMassTons(route.propellantNeededTons) }} · 抵达余量 {{ formatMassTons(route.itineraryFuel.arrivalTons) }}
        </template>
      </div>
    </div>

    <div class="details-toggle" @click="showDetails = !showDetails">
      <span>航段详情与物理说明 ({{ route.steps.length }} 步)</span>
      <q-icon :name="showDetails ? 'expand_less' : 'expand_more'" size="18px" />
    </div>
    <div v-if="showDetails" class="details-body">
      <div v-for="supply in route.itineraryFuel?.stops" :key="supply.waypointIndex" class="note-item">
        {{ supply.bodyName }}补给 · 实际加注 {{ formatMassTons(supply.receivedTons) }} / 可供 {{ formatMassTons(supply.availableTons) }} · 出站燃料 {{ formatMassTons(supply.departureTons) }}
      </div>
      <div v-for="(n, i) in route.notes" :key="`n-${i}`" class="note-item">{{ n }}</div>
      <div v-for="(s, idx) in route.steps" :key="`s-${idx}`" class="step-row">
        <span class="step-idx">{{ idx + 1 }}</span>
        <div>
          <div class="step-name">{{ s.label }}</div>
          <div class="step-desc">{{ s.detail }}</div>
          <div v-if="sublightBurnMass.has(idx)" class="step-desc">最低装载条件下消耗 {{ formatMassTons(sublightBurnMass.get(idx)!) }}</div>
        </div>
      </div>
    </div>

    <div class="nav-action-row q-mt-sm">
      <button class="btn-primary flex-1" :disabled="route.pointsLy.length < 2 || nbodyPending" @click="$emit('start-navigation')">
        <q-icon name="navigation" size="18px" /><span>开始模拟导航</span>
      </button>
      <button class="btn-outline" :title="shareCopied ? '链接已复制到剪贴板' : '生成并复制当前航线分享链接'" @click="$emit('copy-share')">
        <q-icon :name="shareCopied ? 'check' : 'share'" size="17px" />
        <span>{{ shareCopied ? '已复制' : '分享' }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { LocalOrbitConic, RoutePlan } from '@/types/astronomy';

defineProps<{
  route: RoutePlan | null;
  orbitPreviews: readonly LocalOrbitConic[];
  speedReferenceName: string;
  sublightBurnMass: ReadonlyMap<number, number>;
  nbodyPending: boolean;
  shareCopied: boolean;
  formatDurationSec: (s: number) => string;
  formatDistanceLy: (d: number) => string;
  formatDeltaV: (d: number) => string;
  formatSpeed: (v: number, beta?: number) => string;
  formatMassTons: (m: number) => string;
}>();
defineEmits<{
  'focus-orbit': [orbit: LocalOrbitConic];
  'start-navigation': [];
  'copy-share': [];
}>();
const showDetails = ref(false);
</script>

<style scoped lang="scss">
.route-result {
  padding: 12px 14px 14px;
  border-top: 1px solid #f0f2f5;
}

.result-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.result-time {
  font-size: 20px;
  font-weight: 700;
  color: #111827;
  line-height: 1.2;
}

.result-sub {
  font-size: 12px;
  color: #6b7280;
  margin-top: 3px;
}

.status-tag {
  font-size: 11.5px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 5px;
  white-space: nowrap;

  &.ok {
    background: #ecfdf5;
    color: #059669;
  }
  &.warn {
    background: #fef2f2;
    color: #dc2626;
  }
}

.dv-block {
  margin-top: 10px;
  padding: 10px 12px;
  background: #f9fafb;
  border-radius: 8px;
}

.dv-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #374151;
}

.txt-ok {
  color: #059669;
  font-weight: 600;
}

.txt-warn {
  color: #dc2626;
  font-weight: 600;
}

.dv-bar {
  height: 6px;
  background: #e5e7eb;
  border-radius: 999px;
  overflow: hidden;
  margin: 6px 0;
}

.dv-bar-fill {
  height: 100%;
  border-radius: 999px;

  &.ok {
    background: #10b981;
  }
  &.warn {
    background: #ef4444;
  }
}

.dv-caption {
  font-size: 11.5px;
  color: #6b7280;
}

.details-toggle {
  margin-top: 10px;
  padding: 8px 4px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  font-weight: 500;
  color: #374151;
  cursor: pointer;
  border-top: 1px solid #f3f4f6;

  &:hover {
    color: #1677ff;
  }
}

.details-body {
  padding-bottom: 6px;
}

.note-item {
  font-size: 12px;
  color: #1e40af;
  background: #eff6ff;
  padding: 7px 10px;
  border-radius: 6px;
  line-height: 1.45;
  margin-bottom: 8px;
}

.step-row {
  display: flex;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid #f3f4f6;

  &:last-child {
    border-bottom: none;
  }
}

.step-idx {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #eff6ff;
  color: #1677ff;
  font-size: 11px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}

.step-name {
  font-size: 12.5px;
  font-weight: 500;
  color: #111827;
}

.step-desc {
  font-size: 11.5px;
  color: #6b7280;
  margin-top: 2px;
  line-height: 1.4;
}

.dv-row { flex-wrap: wrap; gap: 4px; min-width: 0; }
.dv-row > span { min-width: 0; overflow-wrap: anywhere; }
.result-head { flex-wrap: wrap; }
.nav-action-row { display: flex; flex-wrap: wrap; gap: 8px; }
.nav-action-row button { min-width: 0; }
@media (max-width: 820px), (pointer: coarse) and (max-height: 540px) {
  .route-result { padding: 10px 12px 12px; }
  .result-time { font-size: 18px; }
}
</style>
