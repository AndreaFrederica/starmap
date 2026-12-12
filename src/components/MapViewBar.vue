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
  position: absolute;
  top: 16px;
  left: 380px;
  right: 16px;
  z-index: 30;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  pointer-events: none;
}
.cat-pill-group { display: flex; flex-wrap: wrap; gap: 6px; pointer-events: auto; }
.white-pill {
  border: none;
  background: rgba(255, 255, 255, 0.94);
  color: #1f2937;
  font-size: 12.5px;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: 999px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
  &:hover { background: #ffffff; color: #1677ff; }
}
.frame-card {
  position: relative;
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 6px 4px 12px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 999px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.2);
}
.more-btn { display: inline-flex; align-items: center; gap: 2px; }
.frame-dropdown {
  position: absolute;
  top: 42px;
  right: 0;
  width: 310px;
  max-height: 400px;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26);
  padding: 8px;
  z-index: 60;
}
.frame-drop-title { font-size: 11px; font-weight: 600; color: #9ca3af; padding: 4px 8px 6px; }
.frame-drop-row {
  padding: 7px 10px;
  border-radius: 8px;
  cursor: pointer;
  &:hover { background: #f3f4f6; }
  &.active { background: #eff6ff; .fd-name { color: #1677ff; } }
}
.fd-name { font-size: 13px; font-weight: 600; color: #111827; }
.fd-desc { font-size: 11px; color: #6b7280; margin-top: 2px; line-height: 1.4; }
.frame-label { font-size: 12px; font-weight: 600; color: #6b7280; }
.frame-seg { display: flex; gap: 2px; }
.frame-item {
  border: none;
  background: transparent;
  color: #374151;
  font-size: 12px;
  padding: 4px 9px;
  border-radius: 999px;
  cursor: pointer;
  &:hover { background: #f3f4f6; }
  &.active { background: #1677ff; color: #ffffff; font-weight: 500; }
}
@media (max-width: 820px), (pointer: coarse) and (max-height: 540px) {
  .top-bar-right {
    top: calc(var(--map-top, 8px) + 54px);
    left: var(--map-left, 8px);
    right: var(--map-right, 8px);
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
  }
  .cat-pill-group {
    flex: 1 1 auto;
    min-width: 0;
    width: 100%;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .cat-pill-group::-webkit-scrollbar { display: none; }
  .white-pill { min-height: 40px; padding: 4px 10px; font-size: 12px; white-space: nowrap; flex-shrink: 0; }
  .frame-card { flex: 0 0 auto; padding: 0 4px; }
  .frame-label, .frame-item:not(.more-btn) { display: none; }
  .frame-item { min-height: 40px; padding: 4px 6px; font-size: 11.5px; white-space: nowrap; flex-shrink: 0; }
  .frame-dropdown {
    top: calc(100% + 4px);
    right: 0;
    width: min(310px, calc(100vw - var(--map-left, 8px) - var(--map-right, 8px)));
    max-height: min(52dvh, 400px);
    overscroll-behavior: contain;
  }
}
</style>



