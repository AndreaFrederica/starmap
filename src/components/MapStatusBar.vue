<template>
  <div class="bottom-status-bar">
    <div class="time-warp-controls">
      <button class="tw-btn" :aria-label="playbackPaused ? '继续播放' : '暂停播放'" :title="playbackPaused ? '继续播放' : '暂停播放'" @click="$emit('toggle-playback')">
        <q-icon :name="playbackPaused ? 'play_arrow' : 'pause'" size="16px" />
      </button>
      <button class="tw-date" type="button" aria-label="选择模拟日期和时间" @click="$emit('open-calendar')">
        {{ formattedSimDate }}
        <q-icon name="event" size="14px" />
      </button>
      <TimeWarpControl v-if="isNavigating" v-model="simSpeed" :rates="navigationRates" label="导航倍速"
        :title="activeRoute ? `全程播放约 ${formatDurationSec(navigationPlaybackSeconds(activeRoute.coordTimeSec) / simSpeed)}` : '导航倍速'" />
      <TimeWarpControl v-else :model-value="timeWarpSecPerSec" :rates="clockRates" label="星图时钟倍率" @update:model-value="$emit('set-time-warp', $event)" />
      <button class="tw-btn" title="重置为当前现实时间" @click="$emit('reset-time')">
        <q-icon name="restart_alt" size="15px" />
      </button>
    </div>
    <span class="status-sep" />
    <div class="scale-readout">
      <span class="scale-bar-line" />
      <span class="scale-val">{{ formatDistanceLy(cameraDistanceLy) }}</span>
    </div>
    <span class="status-sep" />
    <span class="status-meta">实体 {{ visibleMeshes }} / 裁剪 {{ culledMeshes }}</span>
  </div>
</template>

<script setup lang="ts">
import TimeWarpControl from '@/components/TimeWarpControl.vue';
import type { RoutePlan } from '@/types/astronomy';
import type { TimeRate } from '@/physics/timeRates';

defineProps<{
  playbackPaused: boolean;
  formattedSimDate: string;
  isNavigating: boolean;
  timeWarpSecPerSec: number;
  navigationRates: readonly TimeRate[];
  clockRates: readonly TimeRate[];
  cameraDistanceLy: number;
  visibleMeshes: number;
  culledMeshes: number;
  activeRoute: RoutePlan | null;
  formatDistanceLy: (d: number) => string;
  formatDurationSec: (s: number) => string;
  navigationPlaybackSeconds: (coordTimeSec: number) => number;
}>();
defineEmits<{
  'toggle-playback': [];
  'open-calendar': [];
  'set-time-warp': [value: number];
  'reset-time': [];
}>();
const simSpeed = defineModel<number>('simSpeed', { required: true });
</script>

<style scoped lang="scss">
.bottom-status-bar {
  position: absolute; bottom: 16px; left: 380px; max-width: calc(100vw - 700px); z-index: 28;
  display: inline-flex; align-items: center; gap: 8px; padding: 7px 12px;
  background: rgba(17, 24, 39, 0.82); color: #e5e7eb; border-radius: 9px;
  font-size: 11px; backdrop-filter: blur(8px);
}
.time-warp-controls { display: flex; align-items: center; gap: 5px; }
.tw-btn {
  border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.08); color: #e5e7eb;
  width: 24px; height: 24px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
}
.tw-date {
  border: 1px solid rgba(255,255,255,0.16); background: transparent; color: #e5e7eb;
  padding: 4px 7px; border-radius: 6px; font-size: 11px; cursor: pointer; display: inline-flex; gap: 4px; align-items: center;
}
.status-sep { width: 1px; height: 18px; background: rgba(255,255,255,0.15); }
.scale-readout { display: flex; align-items: center; gap: 6px; }
.scale-bar-line { width: 42px; height: 2px; background: #93c5fd; border-radius: 1px; }
.scale-val { color: #dbeafe; font-variant-numeric: tabular-nums; }
.status-meta { color: #9ca3af; white-space: nowrap; }
</style>

