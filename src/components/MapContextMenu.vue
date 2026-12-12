<template>
  <button v-if="menu?.touch" class="context-backdrop" aria-label="关闭地图菜单" @click="$emit('close')" />
  <div
    v-if="menu"
    ref="root"
    class="ksp-context-menu"
    :class="{ 'touch-menu': menu.touch }"
    :style="{ left: `${menu.x}px`, top: `${menu.y}px` }"
    @click.stop
  >
    <div class="ctx-header">
      <div class="ctx-name">{{ menu.body?.zh ?? spacecraftTitle }}</div>
      <button v-if="menu.touch" class="ctx-close" aria-label="关闭地图菜单" @click="$emit('close')">
        <q-icon name="close" size="20px" />
      </button>
      <div class="ctx-sub">
        {{ menu.body ? `${categoryLabel(menu.body.category)} · ${formatDistanceLy(menu.body.distLy)}` : '航天器' }}
      </div>
    </div>

    <template v-if="!menu.body">
      <button class="ctx-item" @click="$emit('focus-spacecraft')">
        <q-icon name="center_focus_strong" size="16px" color="primary" />
        <span>聚焦航天器</span>
      </button>
      <button v-if="isNavigating" class="ctx-item" @click="$emit('cockpit')">
        <q-icon name="visibility" size="16px" color="primary" />
        <span>切换到第一人称</span>
      </button>
      <button class="ctx-item" @click="$emit('route')">
        <q-icon name="route" size="16px" color="primary" />
        <span>查看全程航迹</span>
      </button>
    </template>
    <template v-else>
      <button class="ctx-item" @click="$emit('focus')">
        <q-icon name="center_focus_strong" size="16px" color="primary" />
        <span>聚焦视角 (飞往 1:1)</span>
      </button>
      <button class="ctx-item" @click="$emit('set-dest')">
        <q-icon name="flag" size="16px" color="red-6" />
        <span>设为目标 (终点)</span>
      </button>
      <button class="ctx-item" @click="$emit('set-origin')">
        <q-icon name="flight_takeoff" size="16px" color="green-7" />
        <span>设为出发地 (起点)</span>
      </button>
      <button v-if="canAddWaypoint" class="ctx-item" :disabled="isLastRouteStop(menu.body)" @click="$emit('waypoint', menu.body)">
        <q-icon name="add_location_alt" size="16px" color="primary" />
        <span>{{ isLastRouteStop(menu.body) ? '已在路线中' : '添加途经点' }}</span>
      </button>
      <button class="ctx-item" @click="$emit('inspect')">
        <q-icon name="track_changes" size="16px" color="grey-7" />
        <span>显示轨道与星体详情</span>
      </button>
      <button class="ctx-item" @click="$emit('frame-origin')">
        <q-icon name="my_location" size="16px" color="deep-purple-6" />
        <span>设为惯性坐标系原点 (0,0,0)</span>
      </button>
      <button class="ctx-item" @click="$emit('toggle-favorite')">
        <q-icon :name="isFavorite(menu.body.id) ? 'star' : 'star_border'" size="16px" color="amber-8" />
        <span>{{ isFavorite(menu.body.id) ? '取消收藏' : '收藏此天体' }}</span>
      </button>

      <template v-if="frameShortcut">
        <div class="ctx-divider" />
        <button class="ctx-item" @click="$emit('switch-frame', frameShortcut.id)">
          <q-icon name="public" size="16px" color="indigo-6" />
          <span>切换至「{{ frameShortcut.label }}」</span>
        </button>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { BodyCategory, CelestialBody, ReferenceFrameId } from '@/types/astronomy';

export interface ContextMenuState {
  x: number;
  y: number;
  touch: boolean;
  body: CelestialBody | null;
}

defineProps<{
  menu: ContextMenuState | null;
  spacecraftTitle: string;
  isNavigating: boolean;
  canAddWaypoint: boolean;
  isLastRouteStop: (body: CelestialBody) => boolean;
  isFavorite: (id: string) => boolean;
  categoryLabel: (category: BodyCategory) => string;
  formatDistanceLy: (distance: number) => string;
  frameShortcut?: { id: ReferenceFrameId; label: string } | null;
}>();
defineEmits<{
  close: [];
  'focus-spacecraft': [];
  cockpit: [];
  route: [];
  focus: [];
  'set-dest': [];
  'set-origin': [];
  waypoint: [body: CelestialBody];
  inspect: [];
  'frame-origin': [];
  'toggle-favorite': [];
  'switch-frame': [id: ReferenceFrameId];
}>();

const root = ref<HTMLElement | null>(null);
defineExpose({ root });
</script>

<style scoped lang="scss">
.context-backdrop {
  position: fixed; inset: 0; z-index: 80; border: 0; background: rgba(0, 0, 0, 0.18);
}
.ksp-context-menu {
  position: fixed;
  z-index: 81;
  min-width: 210px;
  padding: 6px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #ffffff;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
}
.ctx-header { padding: 6px 8px 8px; border-bottom: 1px solid #f1f5f9; }
.ctx-name { font-size: 13px; font-weight: 700; color: #111827; }
.ctx-sub { margin-top: 2px; font-size: 11px; color: #6b7280; }
.ctx-close { position: absolute; right: 8px; top: 8px; border: 0; background: transparent; color: #94a3b8; }
.ctx-item {
  display: flex; align-items: center; gap: 8px; width: 100%; padding: 8px;
  border: 0; border-radius: 7px; background: transparent; color: #1f2937;
  font-size: 12.5px; text-align: left; cursor: pointer;
  &:hover { background: #f8fafc; }
  &:disabled { opacity: 0.5; cursor: default; }
}
.ctx-divider { height: 1px; margin: 5px 4px; background: #f1f5f9; }
</style>
