<template>
  <div class="inspector-card">
    <div class="insp-head">
      <div>
        <div class="insp-name">{{ body.zh }}</div>
        <div v-if="body.zh !== body.name" class="insp-en">{{ body.name }}</div>
      </div>
      <div class="insp-head-actions">
        <button
          class="insp-icon-btn"
          :class="{ active: isFavorite(body.id) }"
          :title="isFavorite(body.id) ? '取消收藏' : '收藏此天体'"
          @click="$emit('favorite', body.id)"
        >
          <q-icon :name="isFavorite(body.id) ? 'star' : 'star_border'" size="17px" />
        </button>
        <button class="insp-icon-btn like-btn" title="点赞这个天体（计入扫星榜）" @click="$emit('like')">
          <q-icon name="thumb_up" size="15px" />
          <span v-if="likes > 0">{{ likes }}</span>
        </button>
        <button class="close-x" @click="$emit('close')">
          <q-icon name="close" size="18px" />
        </button>
      </div>
    </div>
    <div class="insp-quick-actions" role="group" aria-label="天体快捷操作">
      <button type="button" class="btn-outline map-btn-compact" @click="$emit('focus', body)">
        <q-icon name="my_location" size="16px" /> 快速聚焦
      </button>
      <button type="button" class="btn-outline map-btn-compact" :disabled="body.id === originId"
        @click="$emit('endpoint', 'origin', body)">
        <q-icon name="trip_origin" size="16px" /> {{ body.id === originId ? '当前起点' : '设为起点' }}
      </button>
      <button v-if="canAddWaypoint" type="button" class="btn-outline map-btn-compact" :disabled="waypointIsLast"
        @click="$emit('endpoint', 'waypoint', body)">
        <q-icon name="add_location_alt" size="16px" /> {{ waypointIsLast ? '已添加途经点' : '添加途经点' }}
      </button>
      <button type="button" class="btn-primary map-btn-compact" :disabled="body.id === destId"
        @click="$emit('endpoint', 'destination', body)">
        <q-icon name="flag" size="16px" /> {{ body.id === destId ? '当前终点' : '设为终点' }}
      </button>
    </div>
    <figure v-if="body.messier?.imageUrl" class="messier-observation">
      <img :src="body.messier.imageUrl" :alt="`M${body.messier.number} 的哈勃观测影像`" />
      <figcaption>
        <a :href="body.messier.sourceUrl" target="_blank" rel="noopener noreferrer">影像来源</a>
        · {{ body.messier.credit }}
      </figcaption>
    </figure>
    <div v-if="body.note" class="insp-note">{{ body.note }}</div>
    <div v-if="multipleSystem" class="q-mt-sm">
      <div class="text-caption">{{ multipleSystem.name }} · HYG 星表位置</div>
      <div class="insp-btns insp-btns--fiction">
        <button type="button" class="btn-outline map-btn-compact" @click="$emit('focus-system', multipleSystem.members)">聚焦整个系统</button>
        <button v-for="member in multipleSystem.members" :key="member.id" type="button" class="btn-outline map-btn-compact"
          :disabled="member.id === body.id" @click="$emit('open-place', member)">{{ member.zh }}</button>
      </div>
    </div>
    <div v-if="body.fiction || references.length || relatedBodies.length" class="q-mt-sm">
      <div v-if="body.fiction" class="text-caption">
        《{{ body.fiction.work }}》
        · <a :href="body.fiction.source" target="_blank" rel="noopener noreferrer">作品资料</a>
      </div>
      <div v-for="entry in body.fictionParameters" :key="entry.parameter" class="text-caption">
        <strong>{{ entry.parameter }}</strong> · {{ fictionParameterLabels[entry.level] }} · {{ entry.detail }}
        <a :href="entry.source" target="_blank" rel="noopener noreferrer">参数来源</a>
      </div>
      <div v-if="body.fiction" class="text-caption">
        {{ body.fiction.kind === 'system' ? '银河坐标按星图示意。' : '未标注来源的轨道与物理参数按星图模型近似。' }}
      </div>
      <div v-for="entry in visibleReferences" :key="entry.id" class="q-mb-sm text-caption">
        <strong>{{ entry.zh }}</strong> · 《{{ entry.work }}》
        · <a :href="entry.source" target="_blank" rel="noopener noreferrer">设定来源</a>
        <div>{{ entry.note }}</div>
      </div>
      <button v-if="references.length > 2" type="button" class="insp-list-toggle" @click="showAllReferences = !showAllReferences">
        {{ showAllReferences ? '收起设定条目' : `展开其余 ${references.length - 2} 条设定` }}
      </button>
      <div v-if="relatedBodies.length" class="insp-btns insp-btns--fiction">
        <button v-for="item in visibleRelated" :key="item.id" type="button" class="btn-outline map-btn-compact"
          @click="$emit('open-place', item)">{{ item.zh }}</button>
      </div>
      <button v-if="relatedBodies.length > 6" type="button" class="insp-list-toggle" @click="showAllRelated = !showAllRelated">
        {{ showAllRelated ? '收起关联天体' : `展开其余 ${relatedBodies.length - 6} 个关联天体` }}
      </button>
    </div>
    <div class="insp-tags">
      <span>{{ body.messier?.type ?? categoryLabel(body.category) }}</span>
      <span>{{ bodyLocation(body) }}</span>
      <template v-if="body.fiction">
        <span v-if="body.orbit?.radiusKm || body.radiusKm">半径 {{ formatDistanceLy((body.orbit?.radiusKm ?? body.radiusKm ?? 0) / lyInKm) }}</span>
        <span v-if="body.orbit">
          {{ body.orbit.fixed ? '距母体中心' : '轨道半长轴' }} {{ formatDistanceLy(body.orbit.aAU * auInLy) }}
        </span>
      </template>
      <span v-if="bodyMassLabel(body)">{{ bodyMassLabel(body) }}</span>
      <span v-if="body.massSource">{{ bodyMassSourceLabel(body.massSource) }}</span>
      <span v-if="body.spect">{{ body.spect }}</span>
      <span v-if="body.mag !== undefined">星等 {{ body.mag.toFixed(2) }}</span>
    </div>
    <div class="insp-coord">
      {{ frameShortLabel }}: ({{ frameCoord[0] }}, {{ frameCoord[1] }}, {{ frameCoord[2] }})
    </div>
    <div class="insp-btns">
      <button class="btn-outline map-btn-compact" type="button" @click="$emit('open-editor')">在编辑器中复制</button>
      <button class="btn-outline map-btn-compact" type="button" @click="$emit('set-origin', body)">设为原点</button>
    </div>

    <slot name="comments" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { BodyCategory, CelestialBody } from '@/types/astronomy';

const props = defineProps<{
  body: CelestialBody;
  likes: number;
  isFavorite: (id: string) => boolean;
  canAddWaypoint: boolean;
  originId: string;
  destId: string;
  waypointIsLast: boolean;
  multipleSystem?: { name: string; members: CelestialBody[] } | undefined;
  references: readonly { id: string; zh: string; work: string; source: string; note: string }[];
  relatedBodies: readonly CelestialBody[];
  fictionParameterLabels: Record<string, string>;
  categoryLabel: (category: BodyCategory) => string;
  bodyLocation: (body: CelestialBody) => string;
  bodyMassLabel: (body: CelestialBody) => string;
  bodyMassSourceLabel: (source: NonNullable<CelestialBody['massSource']>) => string;
  formatDistanceLy: (d: number) => string;
  lyInKm: number;
  auInLy: number;
  frameShortLabel: string;
  frameCoord: readonly (string | number)[];
}>();
defineEmits<{
  close: [];
  focus: [body: CelestialBody];
  like: [];
  favorite: [id: string];
  endpoint: [kind: 'origin' | 'waypoint' | 'destination', body: CelestialBody];
  'open-place': [body: CelestialBody];
  'focus-system': [members: CelestialBody[]];
  'open-editor': [];
  'set-origin': [body: CelestialBody];
}>();

const showAllReferences = ref(false);
const showAllRelated = ref(false);
const visibleReferences = computed(() => showAllReferences.value ? props.references : props.references.slice(0, 2));
const visibleRelated = computed(() => showAllRelated.value ? props.relatedBodies : props.relatedBodies.slice(0, 6));
watch(() => props.body.id, () => {
  showAllReferences.value = false;
  showAllRelated.value = false;
});
</script>

<style scoped lang="scss">
.inspector-card {
  position: absolute;
  transition: box-shadow 180ms ease;
  right: 76px;
  bottom: 72px;
  width: 296px;
  max-height: calc(100dvh - 170px);
  overflow-y: auto;
  overscroll-behavior: contain;
  z-index: 31;
  padding: 14px;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.26);
}
.insp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.insp-name { font-size: 18px; font-weight: 700; line-height: 1.25; color: #111827; }
.insp-en { margin-top: 2px; font-size: 12px; color: #6b7280; }
.insp-head-actions { display: flex; align-items: center; gap: 4px; }
.insp-icon-btn {
  border: 1px solid #e2e8f0; background: #f8fafc; color: #64748b;
  height: 26px; min-width: 26px; border-radius: 7px; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; padding: 0 5px;
  &.active { color: #d97706; border-color: #fcd34d; background: #fffbeb; }
}
.like-btn { gap: 2px; font-size: 11px; }
.close-x { border: 0; background: transparent; color: #94a3b8; cursor: pointer; }
.insp-quick-actions {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin: 10px 0;
  button { display: flex; align-items: center; justify-content: center; gap: 5px; min-height: 34px; }
  button:disabled { opacity: 0.55; cursor: default; }
}
.insp-note { margin-top: 8px; font-size: 12px; line-height: 1.5; color: #4b5563; }
.insp-tags {
  display: flex; flex-wrap: wrap; gap: 5px; margin-top: 9px;
  span { padding: 3px 7px; border-radius: 6px; background: #f1f5f9; color: #475569; font-size: 11px; }
}
.insp-coord { margin-top: 8px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: #6b7280; }
.insp-btns {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 10px;
  &.insp-btns--fiction {
    grid-template-columns: repeat(auto-fit, minmax(116px, 1fr));
    max-height: 240px; overflow-y: auto; overscroll-behavior: contain;
    .map-btn-compact { min-width: 0; height: auto; min-height: 30px; padding: 7px 6px; line-height: 1.25; white-space: normal; overflow-wrap: anywhere; text-align: center; }
  }
}
.insp-list-toggle {
  display: block; width: 100%; margin: 6px 0 2px; padding: 5px 0; border: 0; background: transparent;
  color: #1677ff; font-size: 12px; text-align: center; cursor: pointer;
  &:hover { text-decoration: underline; }
}
.messier-observation { margin: 8px 0; img { width: 100%; border-radius: 8px; } figcaption { font-size: 10px; color: #6b7280; } }
.inspector-slide-enter-active,
.inspector-slide-leave-active {
  transition: opacity 220ms ease, transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: bottom right;
}
.inspector-slide-enter-from,
.inspector-slide-leave-to {
  opacity: 0;
  transform: translateY(18px) scale(0.97);
}

@media (max-width: 820px), (pointer: coarse) and (max-height: 540px) {
  .inspector-card {
    left: var(--map-left, 8px);
    right: calc(var(--map-right, 8px) + 54px);
    bottom: calc(var(--map-bottom, 8px) + 58px);
    width: auto;
    max-height: 48dvh;
  }
}
</style>



