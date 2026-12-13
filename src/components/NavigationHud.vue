<template>
  <div v-if="historicalMission" class="param-panel">
    <div class="param-title-row">
      <strong>{{ historicalMission.name }}</strong>
      <q-btn flat dense icon="close" aria-label="退出任务回放" @click="$emit('clear-mission')" />
    </div>
    <div class="param-muted">{{ historicalMission.summary }} · {{ isCloudMission ? '用户星历' : 'NASA/JPL Horizons' }}</div>
    <q-list dense class="q-mt-sm">
      <q-item v-for="event in historicalMission.events" :key="event.date" clickable @click="$emit('jump-event', event)">
        <q-item-section>{{ event.title }}</q-item-section>
        <q-item-section side>{{ event.date }}<small v-if="event.altitudeKm !== undefined">约 {{ event.altitudeKm.toLocaleString() }} km</small></q-item-section>
      </q-item>
    </q-list>
    <q-btn flat dense color="primary" label="查看全程航迹" @click="$emit('mission-overview')" />
    <q-btn flat dense color="primary" label="聚焦航天器" @click="$emit('focus-spacecraft')" />
    <q-btn v-if="historicalMission.id === 'cassini'" flat dense color="primary" label="查看绕土星轨道" @click="$emit('saturn-tour')" />
  </div>
  <div v-else-if="isNavigating && activeRoute" class="navigation-hud">
    <div class="nav-header-banner">
      <q-icon :name="currentNavStepIcon" size="26px" color="white" />
      <div class="nav-header-text">
        <div class="nav-step-title">{{ currentNavStep?.label ?? '巡航中' }}</div>
        <div class="nav-step-sub">{{ currentNavStep?.detail }}</div>
      </div>
    </div>

    <div class="nav-section">
      <div class="progress-row">
        <span>时间进度 {{ (flightProgress * 100).toFixed(1) }}%</span>
        <span>剩余航程 {{ formatDistanceLy(liveNavMetrics?.remainingLy ?? 0) }}</span>
      </div>
      <input class="nav-timeline" type="range" min="0" max="100000" step="1"
        :value="Math.round(flightProgress * 100000)"
        aria-label="模拟导航时间进度" :aria-valuetext="`${(flightProgress * 100).toFixed(1)}%`"
        @input="$emit('seek', $event)" />

      <div class="metric-grid q-mt-md">
        <div class="metric-box"><div class="metric-k">瞬时航速</div><div class="metric-v primary">{{ formatSpeed(liveSpeedKmS, liveSpeedBeta) }}</div></div>
        <div class="metric-box"><div class="metric-k">洛伦兹因子 / 尺缩</div><div class="metric-v">γ = {{ liveGamma.toFixed(2) }} ({{ (1 / Math.max(1, liveGamma)).toFixed(3) }}×)</div></div>
        <div class="metric-box"><div class="metric-k">船上固有时已过</div><div class="metric-v">{{ formatDurationSec(liveNavMetrics?.properTimeSec ?? 0) }}</div></div>
        <div class="metric-box"><div class="metric-k">地球参考系已过</div><div class="metric-v">{{ formatDurationSec(activeRoute.coordTimeSec * flightProgress) }}</div></div>
        <div v-if="relativisticView && liveNavMetrics?.shipFrameRemainder" class="metric-box span-2">
          <div class="metric-k">船系本段余距</div>
          <div class="metric-v success">{{ formatDistanceLy(liveNavMetrics.shipFrameRemainder.distanceLy) }}</div>
        </div>
      </div>

      <div class="nav-toggle-row">
        <button class="seg-btn" :class="{ active: followShipNav && !cockpitView }" @click="$emit('toggle-follow')">
          {{ followShipNav && !cockpitView ? '跟随飞船中' : '固定视角' }}
        </button>
        <button class="seg-btn" :class="{ active: cockpitView }" @click="$emit('toggle-cockpit')">
          {{ cockpitView ? '舱窗第一人称' : '驾驶舱视角' }}
        </button>
        <button class="seg-btn" :class="{ active: relativisticView }" @click="relativisticView = !relativisticView">相对论</button>
      </div>

      <div class="nav-action-row">
        <button class="btn-outline" type="button" aria-label="重播导航" title="从出发时刻重新播放" @click="$emit('replay')">
          <q-icon name="replay" size="18px" />重播
        </button>
        <button class="btn-danger" type="button" @click="$emit('stop')">退出导航</button>
        <button class="btn-outline" type="button" aria-label="语音播报" :aria-pressed="voiceEnabled" @click="voiceEnabled = !voiceEnabled">
          <q-icon :name="voiceEnabled ? 'volume_up' : 'volume_off'" size="18px" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { useStarMapStore } from '@/stores/starmap-store';
import type { HistoricalMission, MissionEvent } from '@/data/historicalMissions';
import type { RoutePlan } from '@/types/astronomy';

defineProps<{
  historicalMission: HistoricalMission | null;
  isCloudMission: boolean;
  isNavigating: boolean;
  activeRoute: RoutePlan | null;
  currentNavStep: { label: string; detail: string } | null;
  currentNavStepIcon: string;
  flightProgress: number;
  liveNavMetrics: { remainingLy: number; properTimeSec: number; shipFrameRemainder?: { distanceLy: number } | null } | null;
  liveSpeedKmS: number;
  liveSpeedBeta: number;
  liveGamma: number;
  followShipNav: boolean;
  formatDistanceLy: (d: number) => string;
  formatSpeed: (v: number, beta?: number) => string;
  formatDurationSec: (s: number) => string;
}>();
defineEmits<{
  'clear-mission': [];
  'jump-event': [event: MissionEvent];
  'mission-overview': [];
  'focus-spacecraft': [];
  'saturn-tour': [];
  seek: [event: Event];
  'toggle-follow': [];
  'toggle-cockpit': [];
  replay: [];
  stop: [];
}>();

const store = useStarMapStore();
const { relativisticView, cockpitView, voiceEnabled } = storeToRefs(store);
</script>

<style scoped lang="scss">
.param-panel { margin: 0 14px 10px; padding: 10px 12px; background: #f9fafb; border-radius: 8px; font-size: 12px; color: #374151; }
.param-title-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.param-muted { color: #6b7280; font-size: 11.5px; }
.navigation-hud { min-width: 0; padding: 12px 14px; }
.nav-header-banner { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; padding: 12px; border-radius: 10px; background: linear-gradient(135deg, #1677ff, #0958d9); color: #fff; }
.nav-header-banner > .q-icon { flex: none; }
.nav-header-text { min-width: 0; overflow-wrap: anywhere; }
.nav-step-title { font-size: 14px; font-weight: 700; }
.nav-step-sub { margin-top: 2px; font-size: 11.5px; opacity: 0.85; }
.progress-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 8px; font-size: 11.5px; color: #4b5563; }
.nav-timeline { display: block; width: 100%; height: 24px; margin: 4px 0 0; accent-color: #1677ff; cursor: pointer; }
.metric-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.metric-box { padding: 7px 8px; border-radius: 7px; background: #f8fafc; border: 1px solid #f1f5f9; }
.metric-box.span-2 { grid-column: span 2; }
.metric-k { font-size: 10.5px; color: #6b7280; }
.metric-v { margin-top: 2px; font-size: 12.5px; font-weight: 600; color: #111827; overflow-wrap: anywhere; &.primary { color: #1677ff; } &.success { color: #059669; } }
.nav-toggle-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: 12px; }
.seg-btn { border: 1px solid #e5e7eb; background: #fff; color: #4b5563; border-radius: 7px; padding: 6px 8px; font-size: 11.5px; cursor: pointer; &.active { border-color: #1677ff; color: #1677ff; background: #eff6ff; } }
.nav-action-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: stretch; gap: 8px; margin-top: 12px; }
.nav-action-row button { min-width: 0; }
</style>
