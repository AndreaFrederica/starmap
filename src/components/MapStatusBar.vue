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
  position: absolute;
  bottom: 16px;
  left: 380px;
  max-width: calc(100vw - 700px);
  z-index: 28;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 5px 12px;
  background: rgba(255, 255, 255, 0.94);
  border-radius: 10px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.2);
  font-size: 12px;
  color: #374151;
  white-space: nowrap;
  overflow: hidden;
}
.time-warp-controls { display: inline-flex; align-items: center; gap: 6px; }
.tw-btn {
  border: none;
  background: #f3f4f6;
  color: #1f2937;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  &:hover { background: #e5e7eb; color: #1677ff; }
}
.tw-date {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: transparent;
  cursor: pointer;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  font-weight: 600;
  color: #111827;
}
.status-sep { width: 1px; height: 18px; background: #e5e7eb; }
.scale-readout { display: inline-flex; align-items: center; gap: 7px; }
.scale-bar-line {
  width: 44px;
  height: 6px;
  border-left: 1.5px solid #111827;
  border-right: 1.5px solid #111827;
  border-bottom: 1.5px solid #111827;
}
.scale-val { font-weight: 600; font-variant-numeric: tabular-nums; color: #111827; }
.status-meta { color: #6b7280; white-space: nowrap; }
@media (max-width: 820px), (pointer: coarse) and (max-height: 540px) {
  .bottom-status-bar {
    left: var(--map-left, 8px);
    right: var(--map-right, 8px);
    bottom: var(--map-bottom, 8px);
    max-width: none;
    justify-content: space-between;
    padding: 0 8px;
    height: 50px;
    font-size: 11px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .bottom-status-bar::-webkit-scrollbar { display: none; }
  .status-meta, .status-sep { display: none !important; }\n  .bottom-status-bar { justify-content: flex-start; gap: 6px; }
  .tw-btn { min-height: 44px; min-width: 44px; }
}
</style>

