<template>
  <div
    class="right-map-tools"
    :class="{ 'has-inspector': inspectorOpen, 'is-collapsed': compactLayout && !mobileToolsOpen }"
  >
    <button
      v-if="compactLayout"
      class="tool-item"
      :class="{ active: mobileToolsOpen }"
      :aria-expanded="mobileToolsOpen"
      aria-controls="mobile-map-tool-group"
      aria-label="地图工具"
      @click="$emit('toggle-mobile-tools')"
    >
      <q-icon name="tune" size="20px" />
      <span>工具</span>
    </button>
    <div id="mobile-map-tool-group" class="tool-group" :class="{ 'is-open': mobileToolsOpen }">
      <button
        v-if="compactLayout"
        class="tool-item tool-collapse-item"
        aria-label="收起地图工具"
        title="收起工具"
        @click="$emit('toggle-mobile-tools')"
      >
        <q-icon name="chevron_right" size="20px" /><span>收起</span>
      </button>
      <button class="tool-item" aria-label="云端星表编辑器" @click="$emit('open', 'cloud')">
        <q-icon name="edit" size="18px" /><span>编辑</span>
      </button>
      <button class="tool-item" aria-label="图层设置" @click="$emit('open', 'layers')">
        <q-icon name="layers" size="18px" /><span>图层</span>
      </button>
      <button class="tool-item" aria-label="星表导览" @click="$emit('open', 'catalog')">
        <q-icon name="manage_search" size="18px" /><span>星表</span>
      </button>
      <button
        v-if="compactLayout"
        class="tool-item"
        aria-label="梅西耶目录"
        @click="$emit('open', 'messier')"
      >
        <q-icon name="collections" size="18px" /><span>梅西耶</span>
      </button>
      <button
        class="tool-item"
        title="扫星榜 · 热门目的地 · 收藏 · 最新打卡"
        @click="$emit('open', 'leaderboard')"
      >
        <q-icon name="emoji_events" size="18px" color="amber-8" /><span>榜单</span>
      </button>
      <button
        class="tool-item"
        :class="{ active: communityAccount }"
        :title="communityAccount ? `已登录为 ${communityAccount.username}` : '登录或注册账号'"
        @click="$emit('open', 'account')"
      >
        <q-icon name="account_circle" size="18px" /><span>账号</span>
      </button>
      <div class="tool-divider" />
      <button
        class="tool-item"
        :class="{ active: viewMode === '2d' }"
        :title="
          viewMode === '2d' ? '2D 俯视 · 拖拽平移，点击切回 3D' : '3D 视角 · 拖拽旋转，点击切换 2D'
        "
        :aria-pressed="viewMode === '2d'"
        @click="$emit('toggle-view')"
      >
        <q-icon :name="viewMode === '2d' ? 'map' : 'view_in_ar'" size="18px" />
        <span>{{ viewMode === '2d' ? '2D' : '3D' }}</span>
      </button>
      <div class="tool-divider" />
      <button
        class="tool-item"
        :class="{ active: showOrbits }"
        title="显示/隐藏行星轨道"
        @click="showOrbits = !showOrbits"
      >
        <q-icon name="track_changes" size="18px" /><span>轨道</span>
      </button>
      <button
        class="tool-item"
        :class="{ active: showGrid }"
        title="显示/隐藏参考系网格"
        @click="showGrid = !showGrid"
      >
        <q-icon name="grid_on" size="18px" /><span>网格</span>
      </button>
      <button
        class="tool-item"
        :class="{ active: showWormholes }"
        title="显示/隐藏科幻航道"
        @click="showWormholes = !showWormholes"
      >
        <q-icon name="hub" size="18px" /><span>航道</span>
      </button>
      <button
        class="tool-item"
        :class="{ active: showLabels }"
        title="显示/隐藏天体标注"
        @click="showLabels = !showLabels"
      >
        <q-icon name="label" size="18px" /><span>标注</span>
      </button>
      <button
        class="tool-item"
        :class="{ active: showRouteEndpoints }"
        type="button"
        aria-label="显示航线标记"
        :aria-pressed="showRouteEndpoints"
        title="显示/隐藏起点和终点"
        @click="showRouteEndpoints = !showRouteEndpoints"
      >
        <q-icon name="flag" size="18px" /><span>起终点</span>
      </button>
      <button
        class="tool-item"
        :class="{ active: displayPopoverOpen }"
        title="调节星体大小与亮度增益"
        @click.stop="displayPopoverOpen = !displayPopoverOpen"
      >
        <q-icon name="tune" size="18px" /><span>显示</span>
      </button>
      <div class="tool-divider" />
      <button class="tool-item" title="放大" @click="$emit('zoom', 0.6)">
        <q-icon name="add" size="20px" />
      </button>
      <button class="tool-item" title="缩小" @click="$emit('zoom', 1.65)">
        <q-icon name="remove" size="20px" />
      </button>
      <button class="tool-item" title="居中航线" @click="$emit('center-route')">
        <q-icon name="my_location" size="18px" />
      </button>
      <div class="tool-divider" />
      <button class="tool-item" title="重置所有已保存设置" @click="$emit('reset-settings')">
        <q-icon name="settings_backup_restore" size="17px" /><span>重置</span>
      </button>
    </div>

    <div v-if="displayPopoverOpen" class="display-popover" @click.stop>
      <div class="dp-head">
        <span>显示与亮度增益</span>
        <button class="dp-reset" @click="$emit('reset-display')">默认</button>
      </div>
      <div class="dp-row">
        <span>恒星显示大小</span><strong>{{ starSizeScale.toFixed(2) }}×</strong>
      </div>
      <q-slider v-model="starSizeScale" :min="0.5" :max="2.5" :step="0.05" color="primary" dense />
      <div class="dp-row q-mt-xs">
        <span>星体亮度增益</span><strong>{{ starBrightnessGain.toFixed(2) }}×</strong>
      </div>
      <q-slider
        v-model="starBrightnessGain"
        :min="0.4"
        :max="2.5"
        :step="0.05"
        color="amber-8"
        dense
      />
      <div class="dp-row q-mt-xs items-center" title="使用旧版星表亮度，不随观察距离衰减">
        <span>星体亮度增强</span>
        <q-toggle v-model="starBrightnessBoost" aria-label="星体亮度增强" color="amber-8" dense />
      </div>
      <div class="dp-row q-mt-xs">
        <span>距离环亮度</span><strong>{{ ringBrightness.toFixed(2) }}×</strong>
      </div>
      <q-slider v-model="ringBrightness" :min="0" :max="3" :step="0.05" color="cyan-7" dense />
      <div class="dp-row q-mt-xs">
        <span>行星模型放大</span>
        <strong>{{ planetScaleBoost === 1 ? '1× (真实比例)' : `${planetScaleBoost}×` }}</strong>
      </div>
      <q-slider v-model="planetScaleBoost" :min="1" :max="50" :step="1" color="indigo-6" dense />
      <div class="dp-row q-mt-sm items-center">
        <span>HDR 高动态亮度</span><q-toggle v-model="hdrEnabled" color="primary" dense />
      </div>
      <div class="dp-row items-center">
        <span>星体辉光 (Bloom · 较耗性能)</span
        ><q-toggle v-model="hdrBloomEnabled" color="amber-8" dense />
      </div>
      <template v-if="hdrBloomEnabled">
        <div class="dp-row">
          <span>辉光强度</span><strong>{{ hdrBloomStrength.toFixed(2) }}</strong>
        </div>
        <q-slider
          v-model="hdrBloomStrength"
          :min="0"
          :max="1.5"
          :step="0.05"
          color="amber-8"
          dense
        />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useStarMapStore } from '@/stores/starmap-store';
import type { CommunityAccount } from '@/services/communityApi';

defineProps<{
  compactLayout: boolean;
  mobileToolsOpen: boolean;
  communityAccount: CommunityAccount | null;
  inspectorOpen?: boolean;
}>();
defineEmits<{
  'toggle-mobile-tools': [];
  open: [name: 'cloud' | 'layers' | 'catalog' | 'messier' | 'leaderboard' | 'account'];
  'toggle-view': [];
  zoom: [factor: number];
  'center-route': [];
  'reset-settings': [];
  'reset-display': [];
}>();

const store = useStarMapStore();
const {
  viewMode,
  showOrbits,
  showGrid,
  showWormholes,
  showLabels,
  showRouteEndpoints,
  starSizeScale,
  starBrightnessGain,
  starBrightnessBoost,
  planetScaleBoost,
  hdrEnabled,
  hdrBloomEnabled,
  hdrBloomStrength,
  ringBrightness,
} = storeToRefs(store);
const displayPopoverOpen = ref(false);
</script>

<style scoped lang="scss">
.right-map-tools {
  position: absolute;
  right: 16px;
  top: 96px;
  bottom: 84px;
  z-index: 40;
  display: flex;
  flex-direction: column;
  padding: 4px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 10px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.22);
  overflow: visible;
}
.tool-group {
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  scrollbar-width: none;
  > * {
    flex-shrink: 0;
  }
  &::-webkit-scrollbar {
    display: none;
  }
}
.tool-item {
  width: 42px;
  padding: 7px 2px;
  border: none;
  background: transparent;
  color: #4b5563;
  border-radius: 7px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 10.5px;
  cursor: pointer;
  &:hover {
    background: #f3f4f6;
    color: #111827;
  }
  &.active {
    color: #1677ff;
    background: #eff6ff;
    font-weight: 600;
  }
}
.tool-divider {
  height: 1px;
  background: #e5e7eb;
  margin: 3px 6px;
}
.display-popover {
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  position: absolute;
  right: 54px;
  top: 50%;
  transform: translateY(-50%);
  width: 224px;
  padding: 12px 14px;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.28);
  border: 1px solid #e5e7eb;
  z-index: 65;
}
.dp-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: #111827;
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid #f0f2f5;
}
.dp-reset {
  border: none;
  background: #f3f4f6;
  color: #4b5563;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 5px;
  cursor: pointer;
  &:hover {
    color: #1677ff;
    background: #eff6ff;
  }
}
.dp-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #4b5563;
  strong {
    color: #111827;
  }
}
@media (max-width: 820px), (pointer: coarse) and (max-height: 540px) {
  .right-map-tools {
    right: var(--map-right, 8px);
    top: calc(var(--map-top, 8px) + 102px);
    bottom: auto;
    max-height: calc(100dvh - 160px);
    grid-template-columns: none;
    padding: 3px;
  }
  .right-map-tools > .tool-item:first-child {
    display: flex;
  }
  .right-map-tools {
    transition: right 220ms ease, width 220ms ease, border-radius 220ms ease, padding 220ms ease;
  }
  .right-map-tools.is-collapsed {
    right: 0;
    width: 26px;
    padding: 3px 2px 3px 0;
    border-radius: 11px 0 0 11px;
    box-shadow: -3px 4px 14px rgba(0, 0, 0, 0.2);
  }
  .right-map-tools.is-collapsed > .tool-item:first-child {
    width: 24px;
    min-height: 64px;
    padding: 6px 0;
    gap: 3px;
  }
  .right-map-tools.is-collapsed > .tool-item:first-child span {
    writing-mode: vertical-rl;
    letter-spacing: 1px;
  }
  .tool-group {
    display: flex;
    max-height: 0;
    opacity: 0;
    transform: translateX(8px);
    visibility: hidden;
    pointer-events: none;
    overflow: hidden;
    transition: max-height 220ms ease, opacity 160ms ease, transform 220ms ease, visibility 0s linear 220ms;
  }
  .tool-group.is-open {
    max-height: calc(100dvh - var(--map-top, 8px) - var(--map-bottom, 8px) - 158px);
    opacity: 1;
    transform: translateX(0);
    visibility: visible;
    pointer-events: auto;
    transition-delay: 0s;
  }
  .tool-collapse-item {
    color: #64748b;
    border-bottom: 1px solid #e5e7eb;
    border-radius: 7px 7px 0 0;
  }
  .tool-divider {
    display: none;
  }
  .tool-item {
    width: 44px;
    min-height: 44px;
    justify-content: center;
    padding: 4px 2px;
    font-size: 9.5px;
  }
  .display-popover {
    top: 0;
    right: calc(100% + 6px);
    transform: none;
    width: min(260px, calc(100vw - var(--map-left, 8px) - var(--map-right, 8px) - 56px));
    max-height: calc(100dvh - var(--map-top, 8px) - var(--map-bottom, 8px) - 158px);
    overflow: auto;
    overscroll-behavior: contain;
  }
}
</style>
