<template>
  <q-dialog
    :model-value="modelValue"
    position="left"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <div class="leaderboard-panel">
      <div class="lb-head">
        <div class="lb-title-row">
          <q-icon name="emoji_events" size="22px" color="amber-8" />
          <span class="lb-title">扫星榜 · 星际社区</span>
        </div>
        <button class="lb-close" @click="$emit('update:modelValue', false)">
          <q-icon name="close" size="18px" />
        </button>
      </div>

      <div class="lb-tabs">
        <button
          v-for="t in tabs"
          :key="t.id"
          class="lb-tab"
          :class="{ active: activeTab === t.id }"
          @click="switchTab(t.id)"
        >
          {{ t.label }}
          <span v-if="t.id === 'favorites' && favoriteIds.length > 0" class="lb-count">
            {{ favoriteIds.length }}
          </span>
        </button>
      </div>

      <div class="lb-sub">
        {{ tabSubtitle }}
      </div>
      <div v-if="loadError" class="lb-empty" role="alert">{{ loadError }}</div>

      <!-- Rankings (Hot / Likes / Views) -->
      <div v-if="activeTab === 'hot' || activeTab === 'likes' || activeTab === 'views'" class="lb-list">
        <div v-if="loading" class="lb-empty">正在读取 Cloudflare D1 实时榜单...</div>
        <div
          v-for="(item, idx) in mergedRankings"
          :key="item.body_id"
          class="lb-row"
          @click="onFly(item.body_id)"
        >
          <span class="lb-rank" :class="idx === 0 ? 'r1' : idx === 1 ? 'r2' : idx === 2 ? 'r3' : ''">
            {{ idx + 1 }}
          </span>
          <span class="lb-cat-badge" :class="catBadgeClass(item.category)">
            {{ catBadgeChar(item.category) }}
          </span>
          <div class="lb-info">
            <div class="lb-name">{{ item.body_name }}</div>
            <div class="lb-meta">
              {{ item.subtitle }}
              <span v-if="item.metricText" class="lb-metric"> · {{ item.metricText }}</span>
            </div>
          </div>
          <button class="lb-route-btn" @click.stop="onRoute(item.body_id)">
            <q-icon name="near_me" size="13px" />
            <span>路线</span>
          </button>
        </div>
        <div class="lb-footnote">
          榜单由 Cloudflare D1 边缘数据库实时统计；数据不足的位置由编辑精选补齐，真实导航与点赞越多，编辑精选越少。
        </div>
      </div>

      <!-- Favorites -->
      <div v-else-if="activeTab === 'favorites'" class="lb-list">
        <div v-if="favoriteBodies.length === 0" class="lb-empty">
          还没有收藏天体哦，点击任意星体卡片上的「★ 收藏」即可加入星际书签。
        </div>
        <div
          v-for="b in favoriteBodies"
          :key="b.id"
          class="lb-row"
          @click="onFly(b.id)"
        >
          <span class="lb-cat-badge" :class="catBadgeClass(b.category)">
            {{ catBadgeChar(b.category) }}
          </span>
          <div class="lb-info">
            <div class="lb-name">{{ b.zh }}</div>
            <div class="lb-meta">{{ b.name }}</div>
          </div>
          <button class="lb-route-btn" @click.stop="onRoute(b.id)">
            <q-icon name="near_me" size="13px" />
            <span>路线</span>
          </button>
          <button
            class="lb-del-btn"
            title="取消收藏"
            @click.stop="$emit('toggle-favorite', b.id)"
          >
            <q-icon name="star" size="16px" color="amber-8" />
          </button>
        </div>
      </div>

      <!-- Recent Cosmic Comments -->
      <div v-else class="lb-list">
        <div v-if="loading" class="lb-empty">正在加载最新星际打卡...</div>
        <div v-else-if="recentComments.length === 0 && !loadError" class="lb-empty">
          还没有星际旅行者留言，选中任意星球写下第一条打卡日志吧！
        </div>
        <div
          v-for="c in recentComments"
          :key="c.id"
          class="lb-comment-card"
          @click="onFly(c.body_id)"
        >
          <div class="lcc-top">
            <span class="lcc-body">{{ c.body_name }}</span>
            <span class="lcc-stars">{{ '★'.repeat(c.rating) }}</span>
          </div>
          <div class="lcc-content">{{ c.content }}</div>
          <div class="lcc-foot">
            <span>{{ c.author }}</span>
            <span v-if="c.ship_name" class="lcc-ship">🚀 {{ c.ship_name }}</span>
            <span class="lcc-time">{{ formatRelTime(c.created_at) }}</span>
          </div>
        </div>
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { CelestialBody } from '@/types/astronomy';
import {
  fetchRankings,
  fetchRecentComments,
  type BodyComment,
  type BodyStat,
  type RankingTab,
} from '@/services/communityApi';

type PanelTab = RankingTab | 'favorites' | 'recent';

const props = defineProps<{
  modelValue: boolean;
  allBodies: CelestialBody[];
  favoriteIds: string[];
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void;
  (e: 'fly-to', bodyId: string): void;
  (e: 'route-to', bodyId: string): void;
  (e: 'toggle-favorite', bodyId: string): void;
}>();

const tabs: Array<{ id: PanelTab; label: string }> = [
  { id: 'hot', label: '热门目的地' },
  { id: 'likes', label: '最多点赞' },
  { id: 'views', label: '人气围观' },
  { id: 'favorites', label: '我的收藏' },
  { id: 'recent', label: '最新打卡' },
];

const activeTab = ref<PanelTab>('hot');
const loading = ref(false);
const loadError = ref('');
const rankItems = ref<BodyStat[]>([]);
const recentComments = ref<BodyComment[]>([]);

const EDITOR_PICKS: Array<{ body_id: string; body_name: string; category: string; subtitle: string }> = [
  { body_id: 'mars', body_name: '火星', category: 'planet', subtitle: '行星 · 太阳系' },
  { body_id: 'moon', body_name: '月球', category: 'moon', subtitle: '卫星 · 地月系' },
  { body_id: 'europa', body_name: '木卫二 (Europa)', category: 'moon', subtitle: '冰海卫星 · 木星系' },
  { body_id: 'gargantua', body_name: '卡冈图雅黑洞', category: 'black_hole', subtitle: '黑洞 · 《星际穿越》' },
  { body_id: 'miller-planet', body_name: '米勒星球', category: 'scifi_planet', subtitle: '海洋行星 · 1h=7年' },
  { body_id: 'unity-stellaris', body_name: '联合星 / Unity', category: 'scifi_planet', subtitle: '《群星》人类联邦母星' },
  { body_id: 'kerbin', body_name: '坎巴拉星 (Kerbin)', category: 'scifi_planet', subtitle: 'KSP 坎巴拉星系' },
  { body_id: 'sgr-a', body_name: '人马座 A*', category: 'black_hole', subtitle: '超大质量黑洞 · 银心' },
  { body_id: 'hyg-32349', body_name: '天狼星 (Sirius)', category: 'nearby_star', subtitle: '恒星 · 8.6 光年' },
  { body_id: 'andromeda', body_name: '仙女座星系 (M31)', category: 'local_group', subtitle: '星系 · 本星系群' },
];

const tabSubtitle = computed(() => {
  if (activeTab.value === 'hot') return '最近大家导航去得最多的宇宙目的地';
  if (activeTab.value === 'likes') return '收获最多星际旅行者点赞的宝藏天体';
  if (activeTab.value === 'views') return '最近被放大围观最频繁的热门星体';
  if (activeTab.value === 'favorites') return '本地持久化的私人星际书签列表';
  return '来自 Cloudflare D1 的全宇宙最新游客打卡日志';
});

const bodyById = computed(() => {
  const m = new Map<string, CelestialBody>();
  for (const b of props.allBodies) m.set(b.id, b);
  return m;
});

const favoriteBodies = computed(() =>
  props.favoriteIds
    .map((id) => bodyById.value.get(id))
    .filter((b): b is CelestialBody => Boolean(b)),
);

const mergedRankings = computed(() => {
  const out: Array<{
    body_id: string;
    body_name: string;
    category: string;
    subtitle: string;
    metricText: string;
  }> = [];
  const seen = new Set<string>();

  for (const r of rankItems.value) {
    const b = bodyById.value.get(r.body_id);
    const val =
      activeTab.value === 'likes'
        ? r.like_count
        : activeTab.value === 'views'
          ? r.view_count
          : r.nav_count;
    if (val <= 0) continue;
    seen.add(r.body_id);
    out.push({
      body_id: r.body_id,
      body_name: b?.zh ?? r.body_name,
      category: b?.category ?? r.category,
      subtitle: catSubtitle(b?.category ?? r.category),
      metricText:
        activeTab.value === 'likes'
          ? `${r.like_count} 赞`
          : activeTab.value === 'views'
            ? `${r.view_count} 围观`
            : `${r.nav_count} 次导航`,
    });
  }

  for (const pick of EDITOR_PICKS) {
    if (out.length >= 10) break;
    if (seen.has(pick.body_id)) continue;
    seen.add(pick.body_id);
    out.push({
      ...pick,
      metricText: '编辑精选',
    });
  }
  return out;
});

function catBadgeChar(cat: string): string {
  if (cat === 'planet' || cat === 'dwarf_planet' || cat === 'exoplanet' || cat === 'scifi_planet') return '行';
  if (cat === 'moon') return '卫';
  if (cat === 'black_hole') return '洞';
  if (cat === 'nebula') return '云';
  if (cat === 'local_group' || cat === 'scifi_galaxy') return '河';
  return '恒';
}

function catBadgeClass(cat: string): string {
  if (cat === 'planet' || cat === 'dwarf_planet' || cat === 'exoplanet' || cat === 'scifi_planet') return 'c-planet';
  if (cat === 'moon') return 'c-moon';
  if (cat === 'black_hole') return 'c-bh';
  if (cat === 'nebula') return 'c-neb';
  if (cat === 'local_group' || cat === 'scifi_galaxy') return 'c-gal';
  return 'c-star';
}

function catSubtitle(cat: string): string {
  if (cat === 'planet') return '行星 · 太阳系';
  if (cat === 'moon') return '卫星 · 太阳系';
  if (cat === 'dwarf_planet') return '矮行星 · 太阳系';
  if (cat === 'black_hole') return '黑洞 · 极端引力';
  if (cat === 'nebula') return '星云 · 银河系';
  if (cat === 'local_group') return '河外星系 · 本星系群';
  if (cat === 'scifi_galaxy') return '科幻星系';
  if (cat === 'scifi_planet') return '科幻/游戏行星';
  if (cat === 'exoplanet') return '系外行星';
  return '恒星 · 银河星表';
}

function formatRelTime(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins} 分钟前`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} 小时前`;
  const days = Math.floor(hrs / 24);
  return `${days} 天前`;
}

async function loadTabData() {
  const tab = activeTab.value;
  loadError.value = '';
  if (tab === 'favorites') {
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    if (tab === 'recent') {
      const comments = await fetchRecentComments(24);
      if (activeTab.value === tab) recentComments.value = comments;
    } else {
      const rankings = await fetchRankings(tab, 15);
      if (activeTab.value === tab) rankItems.value = rankings;
    }
  } catch (err) {
    if (activeTab.value === tab) {
      if (tab === 'recent') recentComments.value = [];
      else rankItems.value = [];
      loadError.value = err instanceof Error ? err.message : '榜单加载失败';
    }
  } finally {
    if (activeTab.value === tab) loading.value = false;
  }
}

function switchTab(tab: PanelTab) {
  activeTab.value = tab;
  void loadTabData();
}

function onFly(bodyId: string) {
  emit('fly-to', bodyId);
  emit('update:modelValue', false);
}

function onRoute(bodyId: string) {
  emit('route-to', bodyId);
  emit('update:modelValue', false);
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) void loadTabData();
  },
);
</script>

<style scoped lang="scss">
.leaderboard-panel {
  width: 390px;
  max-width: 94vw;
  height: 100vh;
  max-height: 100vh;
  background: #ffffff;
  color: #0f172a;
  display: flex;
  flex-direction: column;
  padding: 16px 18px;
  box-shadow: 0 12px 36px rgba(15, 23, 42, 0.25);
}

.lb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.lb-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.lb-title {
  font-size: 17px;
  font-weight: 700;
  color: #0f172a;
}

.lb-close {
  border: none;
  background: #f1f5f9;
  color: #475569;
  width: 30px;
  height: 30px;
  border-radius: 999px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.lb-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.lb-tab {
  border: none;
  background: #f1f5f9;
  color: #475569;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: all 0.15s;

  &.active {
    background: #0f172a;
    color: #ffffff;
  }
}

.lb-count {
  background: #f59e0b;
  color: #fff;
  border-radius: 999px;
  padding: 0 5px;
  font-size: 10px;
  line-height: 15px;
}

.lb-sub {
  font-size: 12px;
  color: #64748b;
  margin-bottom: 10px;
}

.lb-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.lb-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 6px;
  border-bottom: 1px solid #f1f5f9;
  cursor: pointer;
  border-radius: 8px;
  transition: background 0.14s;

  &:hover {
    background: #f8fafc;
  }
}

.lb-rank {
  width: 22px;
  text-align: center;
  font-size: 14px;
  font-weight: 800;
  font-style: italic;
  color: #94a3b8;

  &.r1 {
    color: #ef4444;
  }
  &.r2 {
    color: #f97316;
  }
  &.r3 {
    color: #eab308;
  }
}

.lb-cat-badge {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  flex-shrink: 0;

  &.c-planet {
    background: #e0f2fe;
    color: #0284c7;
  }
  &.c-moon {
    background: #f1f5f9;
    color: #475569;
  }
  &.c-star {
    background: #fef3c7;
    color: #d97706;
  }
  &.c-bh {
    background: #e2e8f0;
    color: #0f172a;
  }
  &.c-neb {
    background: #fce7f3;
    color: #db2777;
  }
  &.c-gal {
    background: #ede9fe;
    color: #7c3aed;
  }
}

.lb-info {
  flex: 1;
  min-width: 0;
}

.lb-name {
  font-size: 14px;
  font-weight: 600;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lb-meta {
  font-size: 11px;
  color: #64748b;
  margin-top: 2px;
}

.lb-metric {
  color: #1677ff;
  font-weight: 600;
}

.lb-route-btn {
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #1677ff;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex-shrink: 0;

  &:hover {
    background: #1677ff;
    color: #ffffff;
    border-color: #1677ff;
  }
}

.lb-del-btn {
  border: none;
  background: transparent;
  cursor: pointer;
  padding: 4px;
}

.lb-empty {
  padding: 28px 12px;
  text-align: center;
  font-size: 13px;
  color: #94a3b8;
}

.lb-footnote {
  margin-top: 12px;
  padding: 8px 4px;
  font-size: 11px;
  line-height: 1.5;
  color: #94a3b8;
}

.lb-comment-card {
  padding: 10px 12px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  margin-bottom: 8px;
  cursor: pointer;

  &:hover {
    border-color: #93c5fd;
  }
}

.lcc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.lcc-body {
  font-size: 13px;
  font-weight: 700;
  color: #1677ff;
}

.lcc-stars {
  font-size: 11px;
  color: #f59e0b;
}

.lcc-content {
  font-size: 12.5px;
  color: #1e293b;
  line-height: 1.45;
  margin-bottom: 6px;
}

.lcc-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: #64748b;
}

.lcc-ship {
  color: #0284c7;
}

.lcc-time {
  margin-left: auto;
}
</style>
