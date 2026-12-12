<template>
  <q-dialog v-model="open">
    <q-card class="catalog-query column no-wrap">
      <q-card-section class="row items-center justify-between">
        <div class="text-h6">星表导览</div>
        <q-btn flat round dense icon="close" aria-label="关闭星表导览" v-close-popup />
      </q-card-section>
      <q-card-section class="q-pt-none">
        <div class="row q-gutter-xs" aria-label="浏览目录">
          <q-btn v-for="item in collections" :key="item.value" dense no-caps :unelevated="collection === item.value"
            :flat="collection !== item.value" color="primary" :label="item.label" @click="collection = item.value" />
        </div>
        <div v-if="collection === 'fiction'" class="row items-center q-mt-xs q-gutter-x-sm">
          <span class="text-caption">补充作品、恒星系或星球设定</span>
          <q-btn flat dense no-caps color="primary" icon-right="open_in_new" label="GitHub PR 投稿指南"
            :href="catalogContribution.guide" target="_blank" rel="noopener noreferrer" />
        </div>
        <q-input v-model="keyword" class="q-mt-sm" debounce="180" outlined dense type="search" label="在当前目录中查找" />
        <div class="catalog-filters q-mt-sm" v-if="collection !== 'featured'">
          <q-select v-if="collection === 'fiction'" v-model="work" :options="workOptions" emit-value map-options outlined dense label="作品" />
          <q-select v-model="category" :options="categories" emit-value map-options outlined dense label="类型" />
          <q-input v-model="maxDistance" type="number" min="0" outlined dense label="最远距离（光年）" />
          <q-select v-model="sort" :options="sortOptions" emit-value map-options outlined dense label="排序" />
        </div>
      </q-card-section>
      <q-separator />
      <q-list separator class="catalog-results">
        <q-item v-if="loading" class="text-grey-7">正在加载星表…</q-item>
        <q-item v-else-if="!results.length" class="text-grey-7">当前条件没有匹配的天体</q-item>
        <q-item v-for="body in visibleResults" :key="body.id" clickable @click="choose(body)">
          <q-item-section avatar><q-icon name="place" color="primary" /></q-item-section>
          <q-item-section>
            <q-item-label>{{ body.zh }}</q-item-label>
            <q-item-label caption v-if="body.fiction">{{ body.fiction.work }} · {{ body.fiction.kind === 'system' ? '恒星系' : '星球' }}</q-item-label>
            <q-item-label caption v-else>{{ body.messier?.type ?? categoryLabel(body.category) }}<template v-if="body.kind"> · {{ kindLabel(body.kind) }}</template><template v-if="body.con"> · {{ body.con }}</template></q-item-label>
            <q-item-label v-for="entry in referencesFor(body)" :key="entry.id" caption>{{ entry.zh }} · {{ entry.work }}</q-item-label>
          </q-item-section>
          <q-item-section side>{{ formatDistanceLy(body.distLy) }}</q-item-section>
        </q-item>
      </q-list>
      <q-separator />
      <q-card-actions class="row items-center justify-between q-px-md">
        <span role="status">{{ results.length.toLocaleString('zh-CN') }} 个结果</span>
        <div class="row items-center">
          <q-btn flat dense round icon="chevron_left" aria-label="上一页" :disable="page <= 1" @click="page--" />
          <span>{{ page }} / {{ pageCount }}</span>
          <q-btn flat dense round icon="chevron_right" aria-label="下一页" :disable="page >= pageCount" @click="page++" />
        </div>
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { BodyCatalog } from '@/data/bodyCatalog';
import type { BodyCategory, BodyKind, CelestialBody } from '@/types/astronomy';
import { formatDistanceLy } from '@/physics/format';
import { catalogContribution } from '@/data/catalogContribution';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{
  catalog: BodyCatalog;
  loading: boolean;
  categoryLabel: (category: BodyCategory) => string;
}>();
const emit = defineEmits<{ select: [body: CelestialBody] }>();

const KIND_LABELS: Record<BodyKind, string> = {
  star: '恒星', gas_giant: '气态巨行星', planet: '行星', dwarf_planet: '矮行星',
  moon: '卫星', asteroid: '小行星', ring: '环带', station: '空间站', object: '特殊天体',
};
function kindLabel(kind: BodyKind) { return KIND_LABELS[kind]; }

const collections = [
  { label: '精选天体', value: 'featured' },
  { label: '太阳系', value: 'solarBodies' },
  { label: '恒星目录', value: 'stars' },
  { label: '科幻宇宙', value: 'fiction' },
  { label: '系外与科幻行星', value: 'exoplanets' },
  { label: '梅西耶', value: 'messier' },
  { label: '河外星系目录', value: 'galaxies' },
  { label: '全部星表', value: 'all' },
] as const;
const sortOptions = [
  { label: '匹配度', value: 'match' },
  { label: '距离从近到远', value: 'near' },
  { label: '距离从远到近', value: 'far' },
] as const;

const keyword = ref('');
const work = ref('');
const collection = ref<(typeof collections)[number]['value']>('featured');
const category = ref<BodyCategory | 'all'>('all');
const maxDistance = ref('');
const sort = ref<(typeof sortOptions)[number]['value']>('match');
const page = ref(1);
const pageSize = 24;

const fictionBodies = computed(() => props.catalog.bodies.filter((body) => body.fiction || props.catalog.fictionByBody.has(body.id)));
function referencesFor(body: CelestialBody) {
  if (collection.value !== 'fiction') return [];
  return (props.catalog.fictionByBody.get(body.id) ?? []).filter((entry) => !work.value || entry.work === work.value);
}
const workOptions = computed(() => [
  { label: '全部作品', value: '' },
  ...[...new Set(fictionBodies.value.flatMap((body) => [
    body.fiction?.work, ...(props.catalog.fictionByBody.get(body.id) ?? []).map((entry) => entry.work),
  ]).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
    .map((value) => ({ label: value, value })),
]);

const collectionBodies = computed(() => {
  if (collection.value === 'featured') {
    const ids = ['earth', 'saturn', 'sirius', 'proxima-centauri', 'orion-nebula', 'm78-nebula', 'land-of-light', 'jarilo-vi-hsr', 'talos-ii-endfield', 'andromeda', 'triangulum', 'whirlpool-m51', 'm87'];
    return ids.flatMap((id) => {
      const body = props.catalog.byId.get(id);
      return body ? [body] : [];
    });
  }
  if (collection.value === 'messier') return props.catalog.bodies.filter((body) => body.messier);
  if (collection.value === 'fiction') return fictionBodies.value.filter((body) =>
    !work.value || body.fiction?.work === work.value || referencesFor(body).length > 0);
  return collection.value === 'all' ? props.catalog.bodies : props.catalog[collection.value];
});
const categories = computed(() => [
  { label: '所有类型', value: 'all' },
  ...[...new Set(collectionBodies.value.map((body) => body.category))].map((value) => ({
    label: props.categoryLabel(value), value,
  })),
]);
const collectionIds = computed(() => new Set(collectionBodies.value.map((body) => body.id)));

const results = computed(() => {
  if (!open.value || props.loading) return [];
  if (collection.value === 'featured' && !keyword.value.trim()) return collectionBodies.value;
  const limit = maxDistance.value === '' ? Infinity : Number(maxDistance.value);
  const matches = props.catalog.query(keyword.value, (body) =>
    (collection.value === 'all' || collectionIds.value.has(body.id)) &&
    (category.value === 'all' || body.category === category.value) && body.distLy <= limit,
  );
  if (sort.value === 'far') matches.sort((a, b) => b.distLy - a.distLy);
  else if (sort.value === 'near' || (!keyword.value.trim() && collection.value !== 'fiction')) matches.sort((a, b) => a.distLy - b.distLy);
  return matches;
});
const pageCount = computed(() => Math.max(1, Math.ceil(results.value.length / pageSize)));
const visibleResults = computed(() => results.value.slice((page.value - 1) * pageSize, page.value * pageSize));

watch(collection, () => {
  category.value = 'all';
  maxDistance.value = '';
  sort.value = 'match';
  work.value = '';
});
watch(work, () => { category.value = 'all'; });
watch([keyword, collection, work, category, maxDistance, sort], () => { page.value = 1; });
watch(pageCount, (count) => { page.value = Math.min(page.value, count); });

function choose(body: CelestialBody) {
  open.value = false;
  emit('select', body);
}
</script>

<style scoped>
.catalog-query {
  width: min(680px, 100%);
  max-height: min(760px, calc(100dvh - 48px));
}

.catalog-filters {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.catalog-results {
  min-height: 50px;
  overflow-y: auto;
  flex: 1 1 auto;
}
</style>
