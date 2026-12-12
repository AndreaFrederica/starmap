<template>
  <div class="top-bar-right">
    <div class="cat-pill-group">
      <button
        v-for="cat in quickScaleJumps"
        :key="cat.id"
        class="white-pill"
        :title="cat.id === 'extragalactic' || cat.id === 'local_group' ? '点击淡紫色星系点可选中' : undefined"
        @click="$emit('jump', cat)"
      >
        {{ cat.label }}
      </button>
      <button v-if="!compactLayout" class="white-pill" @click="$emit('messier')">梅西耶目录</button>
    </div>

    <div class="frame-card">
      <span class="frame-label">参考系</span>
      <div class="frame-seg">
        <button
          v-for="f in primaryFrames"
          :key="f.id"
          class="frame-item"
          :class="{ active: referenceFrame === f.id }"
          :title="`${f.zh}：${f.description}`"
          @click="$emit('select-frame', f.id)"
        >
          {{ f.shortZh }}
        </button>
        <button class="frame-item more-btn" :class="{ active: secondaryFrameActive }" @click="frameMenuOpen = !frameMenuOpen">
          {{ compactLayout || secondaryFrameActive ? currentFrameShortLabel : '更多' }}
          <q-icon name="expand_more" size="14px" />
        </button>
      </div>

      <div v-if="frameMenuOpen" class="frame-dropdown">
        <div class="frame-drop-title">惯性参考系 / 银河系</div>
        <div
          v-for="f in frames"
          :key="f.id"
          class="frame-drop-row"
          :class="{ active: referenceFrame === f.id }"
          @click="$emit('select-frame', f.id); frameMenuOpen = false"
        >
          <div class="fd-name">{{ f.zh }}</div>
          <div class="fd-desc">{{ f.description }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { ReferenceFrameId } from '@/types/astronomy';

defineProps<{
  quickScaleJumps: readonly { id: string; label: string }[];
  primaryFrames: readonly { id: ReferenceFrameId; zh: string; shortZh: string; description: string }[];
  frames: readonly { id: ReferenceFrameId; zh: string; description: string }[];
  referenceFrame: ReferenceFrameId;
  compactLayout: boolean;
  currentFrameShortLabel: string;
  secondaryFrameActive: boolean;
}>();
defineEmits<{
  jump: [cat: { id: string; label: string }];
  messier: [];
  'select-frame': [id: ReferenceFrameId];
}>();
const frameMenuOpen = ref(false);
</script>

<style scoped lang="scss">
.top-bar-right {
  position: absolute; top: 16px; right: 16px; z-index: 29;
  display: flex; align-items: flex-start; gap: 10px; max-width: calc(100vw - 360px);
}
.cat-pill-group { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; }
.white-pill {
  border: 1px solid #e5e7eb; background: rgba(255,255,255,0.94); color: #374151;
  border-radius: 999px; padding: 6px 12px; font-size: 12px; cursor: pointer;
  &:hover { border-color: #1677ff; color: #1677ff; }
}
.frame-card {
  position: relative; display: flex; align-items: center; gap: 8px; padding: 6px 8px;
  background: rgba(255,255,255,0.95); border: 1px solid #e5e7eb; border-radius: 10px;
}
.frame-label { font-size: 11px; color: #6b7280; white-space: nowrap; }
.frame-seg { display: flex; gap: 4px; }
.frame-item {
  border: 1px solid #e5e7eb; background: #fff; color: #4b5563; border-radius: 6px;
  padding: 4px 7px; font-size: 11px; cursor: pointer;
  &.active { border-color: #1677ff; color: #1677ff; background: #eff6ff; }
  &.more-btn { display: inline-flex; align-items: center; gap: 2px; }
}
.frame-dropdown {
  position: absolute; right: 0; top: calc(100% + 6px); width: 260px; padding: 8px;
  background: #fff; border: 1px solid #e5e7eb; border-radius: 10px;
  box-shadow: 0 8px 24px rgba(0,0,0,0.2); z-index: 70;
}
.frame-drop-title { font-size: 11px; color: #6b7280; padding: 4px 6px 6px; }
.frame-drop-row { padding: 6px 8px; border-radius: 6px; cursor: pointer; &:hover { background: #f8fafc; } &.active { background: #eff6ff; } }
.fd-name { font-size: 12px; color: #111827; font-weight: 600; }
.fd-desc { font-size: 11px; color: #6b7280; }
</style>
