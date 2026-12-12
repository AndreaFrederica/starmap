<template>
  <div class="search-card">
    <q-icon name="search" size="20px" color="grey-6" />
    <input
      ref="input"
      :value="query"
      type="search"
      enterkeyhint="search"
      class="search-input"
      aria-label="搜索星图"
      :placeholder="pickingTarget === 'origin' ? '搜索或点选起点' : pickingTarget === 'destination' ? '搜索或点选终点' : pickingTarget === 'waypoint' ? '搜索或点选途经点' : '搜索天体、星系或科幻作品…'"
      @input="$emit('update:query', ($event.target as HTMLInputElement).value); $emit('update:open', true)"
      @focus="$emit('update:open', true)"
      @keydown.enter.prevent="$emit('open-first')"
    />
    <button v-if="query" type="button" class="clear-btn" aria-label="清空搜索" @click="$emit('clear')">
      <q-icon name="close" size="18px" />
    </button>
    <button type="button" class="collapse-btn search-filter-btn" aria-label="筛选搜索结果"
      :class="{ active: filtersOpen || hasFilters }" :aria-expanded="open && filtersOpen" @click="$emit('toggle-filters')">
      <q-icon name="filter_list" size="20px" />
    </button>
    <button class="collapse-btn" :aria-expanded="!plannerCollapsed" :aria-label="plannerCollapsed ? '展开路线面板' : '收起路线面板'" @click="$emit('toggle-planner')">
      <q-icon :name="compactLayout ? 'route' : plannerCollapsed ? 'expand_more' : 'expand_less'" size="20px" />
    </button>

    <div v-if="open && (filtersOpen || query.trim() || results.length)" class="search-dropdown">
      <div v-if="filtersOpen" class="search-filters">
        <label>类型
          <select :value="category" aria-label="搜索天体类型" @change="$emit('update:category', ($event.target as HTMLSelectElement).value)">
            <option value="all">全部类型</option>
            <option v-for="item in categories" :key="item" :value="item">{{ categoryLabel(item) }}</option>
          </select>
        </label>
        <label>最远距离（光年）
          <input :value="maxDistance" aria-label="搜索最远距离" type="number" min="0" placeholder="不限"
            @input="$emit('update:maxDistance', ($event.target as HTMLInputElement).value)" />
        </label>
        <button v-if="hasFilters" type="button" class="result-action" @click="$emit('reset-filters')">清除筛选</button>
      </div>
      <div v-if="!results.length" class="search-empty" role="status">没有找到匹配的天体</div>
      <div v-for="item in results" :key="item.id" class="search-row"
        @contextmenu.prevent.stop="$emit('context', { body: item, x: $event.clientX, y: $event.clientY, touch: false })">
        <button type="button" class="row-main" @click="$emit('pick', item)">
          <span class="row-dot" :style="{ backgroundColor: item.color }" />
          <span class="row-info">
            <span class="row-name">{{ item.zh }}</span>
            <span v-if="item.zh !== item.name" class="row-en">{{ item.name }}</span>
            <span class="row-meta">{{ bodyLocation(item) }} · {{ categoryLabel(item.category) }}</span>
            <span v-if="item.note" class="row-note">{{ item.note }}</span>
          </span>
        </button>
        <div class="row-actions">
          <button v-if="!pickingTarget" type="button" class="result-action" :class="{ active: isFavorite(item.id) }"
            :aria-pressed="isFavorite(item.id)" :aria-label="isFavorite(item.id) ? `取消收藏 ${item.zh}` : `收藏 ${item.zh}`"
            @click="$emit('favorite', item.id)">
            <q-icon :name="isFavorite(item.id) ? 'star' : 'star_border'" size="17px" /> 收藏
          </button>
          <button v-if="!pickingTarget" type="button" class="result-action" @click="$emit('open-place', item, true)">
            <q-icon name="forum" size="16px" /> 评价
          </button>
          <button v-if="canAddWaypoint" type="button" class="result-action" :disabled="isLastRouteStop(item)"
            @click="$emit('pick-endpoint', 'waypoint', item)">
            {{ isLastRouteStop(item) ? '已在路线中' : '添加途经点' }}
          </button>
          <template v-if="pickingTarget !== 'waypoint'">
            <button type="button" class="result-action" @click="$emit('pick-endpoint', 'origin', item)">设为起点</button>
            <button type="button" class="result-action" @click="$emit('pick-endpoint', 'destination', item)">设为终点</button>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { BodyCategory, CelestialBody } from '@/types/astronomy';

defineProps<{
  query: string;
  open: boolean;
  filtersOpen: boolean;
  category: string;
  maxDistance: string;
  categories: readonly BodyCategory[];
  results: readonly CelestialBody[];
  pickingTarget: 'origin' | 'destination' | 'waypoint' | null;
  canAddWaypoint: boolean;
  hasFilters: boolean;
  isFavorite: (id: string) => boolean;
  isLastRouteStop: (body: CelestialBody) => boolean;
  categoryLabel: (category: BodyCategory) => string;
  bodyLocation: (body: CelestialBody) => string;
  plannerCollapsed: boolean;
  compactLayout: boolean;
}>();
defineEmits<{
  'update:query': [value: string];
  'update:open': [value: boolean];
  'update:category': [value: string];
  'update:maxDistance': [value: string];
  'toggle-filters': [];
  clear: [];
  'reset-filters': [];
  'toggle-planner': [];
  'open-first': [];
  pick: [body: CelestialBody];
  context: [payload: { body: CelestialBody; x: number; y: number; touch: boolean }];
  favorite: [id: string];
  'open-place': [body: CelestialBody, showReviews?: boolean];
  'pick-endpoint': [kind: 'origin' | 'destination' | 'waypoint', body: CelestialBody];
}>();

const input = ref<HTMLInputElement | null>(null);
defineExpose({ input });
</script>

<style scoped lang="scss">
.search-card {
  position: relative;
  pointer-events: auto;
  height: 44px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.22);
}

.search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  font-size: 13.5px;
  color: #111827;
  background: transparent;

  &::placeholder {
    color: #9ca3af;
  }
}

.search-input::-webkit-search-cancel-button {
  display: none;
}

.clear-btn {
  border: 0;
  background: transparent;
  color: #9ca3af;
  cursor: pointer;
}

.collapse-btn {
  border: none;
  background: transparent;
  color: #6b7280;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    background: #f3f4f6;
    color: #111827;
  }
}

.search-dropdown {
  position: absolute;
  top: 50px;
  left: 0;
  right: 0;
  max-height: 340px;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26);
  padding: 6px;
  z-index: 60;
}

.search-filter-btn.active {
  color: #086ac4;
  background: #e6f3ff;
}

.search-filters {
  position: sticky;
  top: 0;
  z-index: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 12px;
  background: white;
  border-bottom: 1px solid #e2e8f0;

  label {
    min-width: 0;
    display: grid;
    gap: 4px;
    color: #475569;
    font-size: 12px;
  }

  input, select {
    width: 100%;
    min-height: 36px;
    padding: 4px 7px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: white;
    color: #1e293b;
    font: inherit;
  }
}

.search-row {
  padding: 4px 6px 8px;
  border-bottom: 1px solid #e2e8f0;

  &:last-child {
    border-bottom: 0;
  }
}

.search-empty {
  padding: 16px;
  color: #475569;
  font-size: 13px;
}

.row-dot {
  flex: 0 0 8px;
  height: 8px;
  margin-top: 6px;
  border-radius: 50%;
}

.row-main {
  display: flex;
  align-items: flex-start;
  width: 100%;
  gap: 9px;
  padding: 8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  text-align: left;
  cursor: pointer;

  &:hover {
    background: #f1f5f9;
  }
}

.row-info {
  display: grid;
  gap: 2px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.row-name {
  font-size: 14px;
  font-weight: 650;
  color: #111827;
}

.row-en,
.row-meta,
.row-note {
  font-size: 12px;
  color: #475569;
}

.row-note {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding-left: 25px;
}

.result-action {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  border: 0;
  min-height: 32px;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 12px;
  color: #334155;
  background: #f1f5f9;
  cursor: pointer;

  &:hover {
    background: #e2e8f0;
  }

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }

  &.active {
    color: #92400e;
    background: #fef3c7;
  }
}
</style>

