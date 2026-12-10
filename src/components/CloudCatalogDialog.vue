<template>
  <q-dialog v-model="open">
    <q-card class="cloud-editor">
      <q-card-section class="row items-center justify-between">
        <div class="text-h6">云端星表编辑器</div>
        <q-btn flat round dense icon="close" aria-label="关闭云端星表编辑器" v-close-popup />
      </q-card-section>
      <q-card-section class="q-pt-none q-pb-sm">
        <div class="text-caption">在这里预览和共享社区条目。想把设定加入内置星表，可以向 GitHub 仓库提交 PR。</div>
        <div class="row q-gutter-x-sm">
          <q-btn flat dense no-caps color="primary" icon-right="open_in_new" label="投稿指南"
            :href="catalogContribution.guide" target="_blank" rel="noopener noreferrer" />
          <q-btn flat dense no-caps color="primary" icon-right="open_in_new" label="GitHub 仓库"
            :href="catalogContribution.repository" target="_blank" rel="noopener noreferrer" />
        </div>
      </q-card-section>
      <q-tabs v-model="tab" dense align="left" active-color="primary">
        <q-tab name="public" label="公开星表" />
        <q-tab name="mine" label="我的上传" :disable="!username" />
        <q-tab name="edit" label="编辑条目" />
      </q-tabs>
      <q-separator />
      <q-card-section v-if="quota" class="q-py-sm text-caption">
        已用 {{ quota.count }} / {{ CLOUD_ENTRY_LIMIT }} 条 · {{ kib(quota.bytes) }} / {{ kib(CLOUD_STORAGE_BYTES) }} KiB
      </q-card-section>
      <q-banner v-if="message || loadError" class="bg-blue-1" role="status">{{ message || loadError }}</q-banner>
      <q-card-section v-if="tab === 'edit'">
        <div class="row q-gutter-sm q-mb-sm">
          <q-btn v-for="option in templates" :key="option.kind" outline dense color="primary" :label="option.label"
            @click="useTemplate(option.kind)" />
          <q-btn v-if="source" outline dense color="primary" label="复制当前对象或航线" @click="edit(source)" />
          <q-btn outline dense color="primary" label="复制当前航线或回放" @click="copyRoute" />
        </div>
        <q-select v-if="kind === 'wormhole' || kind === 'hyperlane'" outlined dense :options="wormholes" option-label="zh" :model-value="null"
          label="从已有航道复制" class="q-mb-sm" @update:model-value="copyWormhole" />
        <q-input v-model="draftTitle" outlined dense label="名称" maxlength="100" class="q-mb-sm" />
        <q-input v-model="draftNote" outlined dense autogrow label="介绍" maxlength="2000" class="q-mb-sm" />
        <q-select v-if="kind === 'body'" v-model="bodyCategory" :options="CLOUD_BODY_TYPES" map-options emit-value
          outlined dense label="天体类型" class="q-mb-sm" />
        <div class="text-caption q-mb-xs">{{ fieldHelp[kind] }}</div>
        <div v-if="kind === 'wormhole' || kind === 'hyperlane'" class="column q-gutter-sm">
          <q-input v-model.trim="linkFromId" outlined dense label="起点天体编号" />
          <q-input v-model.trim="linkToId" outlined dense label="终点天体编号" />
          <q-input v-model.number="linkTransitSeconds" outlined dense type="number" min="0.001" step="any" label="通行时间（秒）" />
          <q-input v-if="kind === 'wormhole'" v-model.number="linkRadiusKm" outlined dense type="number" min="0.001" step="any" label="喉部半径（km）" />
        </div>
        <q-input v-else v-model="content" outlined type="textarea" input-class="cloud-json" label="参数（JSON）" spellcheck="false" />
        <div class="row q-gutter-sm q-mt-xs items-center">
          <q-btn outline color="primary" label="预览到星图" :disable="busy" @click="preview" />
          <q-btn v-if="username" color="primary" :label="editingId ? '保存公开条目' : '上传到公开星表'" :loading="busy" @click="save" />
          <q-btn v-else flat color="primary" label="登录后上传" @click="emit('login')" />
        </div>
      </q-card-section>
      <template v-else>
        <q-list separator>
          <q-item v-if="!entries.length"><q-item-section>{{ loading ? '正在读取…' : '暂无条目' }}</q-item-section></q-item>
          <q-item v-for="entry in entries" :key="entry.id">
            <q-item-section>
              <q-item-label>{{ entry.draft.title }}</q-item-label>
              <q-item-label caption>{{ labels[entry.draft.kind] }} · {{ entry.author }} · {{ entry.id }}</q-item-label>
              <q-item-label v-if="entry.draft.note" caption lines="2">{{ entry.draft.note }}</q-item-label>
            </q-item-section>
            <q-item-section side>
              <div class="row q-gutter-xs">
                <q-btn flat dense color="primary" label="载入" @click="emit('load', entry)" />
                <q-btn flat dense color="primary" :label="entry.mine ? '编辑' : '复制'" @click="edit(entry.draft, entry.mine ? entry.id : undefined)" />
                <q-btn v-if="entry.mine" flat dense color="negative" label="删除" :disable="busy" @click="remove(entry)" />
              </div>
            </q-item-section>
          </q-item>
        </q-list>
        <q-card-actions align="right">
          <q-btn flat label="上一页" :disable="loading || page === 0" @click="page--" />
          <span>{{ page + 1 }}</span>
          <q-btn flat label="下一页" :disable="loading || !more" @click="page++" />
        </q-card-actions>
      </template>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { CLOUD_BODY_TYPES, CLOUD_ENTRY_LIMIT, CLOUD_STORAGE_BYTES, parseCatalogDraft,
  type CatalogDraft, type CloudBodyType, type CloudEntry, type CloudQuota } from '@/data/cloudCatalog';
import { fetchCloudCatalog, writeCloudEntry } from '@/services/communityApi';
import { catalogContribution } from '@/data/catalogContribution';
import type { WormholeLink } from '@/types/astronomy';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ username?: string | undefined; source: CatalogDraft | null; routeSource: () => CatalogDraft | null;
  wormholes: WormholeLink[]; loadError: string }>();
const emit = defineEmits<{ login: []; load: [entry: CloudEntry]; preview: [draft: CatalogDraft]; remove: [id: string] }>();
const labels = { body: '天体', wormhole: '虫洞', hyperlane: '超空间航道', route: '规划航线', ephemeris: '采样星历' };
const templates = [
  { kind: 'body', label: '新建天体' }, { kind: 'wormhole', label: '新建虫洞航道' },
  { kind: 'hyperlane', label: '新建超空间航道' },
  { kind: 'route', label: '新建规划航线' }, { kind: 'ephemeris', label: '新建采样星历' },
] as const;
const fieldHelp = {
  body: 'posLy 是 J2000 日心赤道直角坐标，单位为光年。行星的 orbit 可复制已有天体取得模板。',
  wormhole: '填写两端天体编号、通行秒数和喉部半径（km）。',
  hyperlane: '填写两端天体编号及通行秒数。航道可双向使用。',
  route: 'query 使用分享航线的参数。startEpochMs 是出发时间（Unix 毫秒）。复制多体规划时会带上 nbody 设置与机动节点。',
  ephemeris: '每行为 [相对秒, x, y, z, vx, vy, vz]。日心赤道 J2000，位置 km，速度 km/s。',
};
const tab = ref<'public' | 'mine' | 'edit'>('public');
const page = ref(0);
const entries = ref<CloudEntry[]>([]);
const quota = ref<CloudQuota | null>(null);
const more = ref(false);
const loading = ref(false);
const busy = ref(false);
const message = ref('');
const editingId = ref<string>();
const kind = ref<CatalogDraft['kind']>('body');
const draftTitle = ref('');
const draftNote = ref('');
const bodyCategory = ref<CloudBodyType>('exoplanet_host');
const content = ref('');
const linkFromId = ref('');
const linkToId = ref('');
const linkTransitSeconds = ref<number | string>(60);
const linkRadiusKm = ref<number | string>(100);
let request = 0;

function kib(bytes: number) {
  return (bytes / 1024).toFixed(1);
}

function edit(draft: CatalogDraft, id?: string) {
  const { kind: entryKind, title, note, ...fields } = draft;
  editingId.value = id;
  kind.value = entryKind;
  draftTitle.value = title;
  draftNote.value = note;
  if (draft.kind === 'body') bodyCategory.value = draft.category;
  if (draft.kind === 'wormhole' || draft.kind === 'hyperlane') {
    linkFromId.value = draft.fromId;
    linkToId.value = draft.toId;
    linkTransitSeconds.value = draft.transitSeconds;
    linkRadiusKm.value = draft.kind === 'wormhole' ? draft.throatRadiusKm : 100;
  }
  content.value = JSON.stringify(fields, null, 2);
  message.value = '';
  tab.value = 'edit';
}

function useTemplate(entryKind: CatalogDraft['kind']) {
  const base = { title: '', note: '' };
  const ends = { fromId: 'earth', toId: 'mars' };
  switch (entryKind) {
    case 'body': edit({ ...base, kind: entryKind, category: 'exoplanet_host', posLy: [10, 5, 2], color: '#e8bd76', aliases: [] }); break;
    case 'wormhole': edit({ ...base, ...ends, kind: entryKind, transitSeconds: 60, throatRadiusKm: 100 }); break;
    case 'hyperlane': edit({ ...base, fromId: 'sol', toId: 'hyg-71456', kind: entryKind, transitSeconds: 86400 }); break;
    case 'route': edit({ ...base, kind: entryKind, query: 'from=earth&to=mars&mode=hohmann', startEpochMs: Date.now() }); break;
    case 'ephemeris': edit({ ...base, ...ends, kind: entryKind, startEpochMs: Date.now(),
      samples: [[0, 149597870, 0, 0, 0, 30, 0], [86400, 149597870, 2592000, 0, 0, 30, 0]] }); break;
  }
}

function draft() {
  if (kind.value === 'wormhole' || kind.value === 'hyperlane') {
    return parseCatalogDraft({ kind: kind.value, title: draftTitle.value, note: draftNote.value,
      fromId: linkFromId.value, toId: linkToId.value, transitSeconds: Number(linkTransitSeconds.value),
      throatRadiusKm: Number(linkRadiusKm.value) });
  }
  const fields = JSON.parse(content.value) as Record<string, unknown>;
  return parseCatalogDraft({ ...fields, kind: kind.value, title: draftTitle.value, note: draftNote.value,
    ...(kind.value === 'body' ? { category: bodyCategory.value } : {}) });
}

function preview() {
  try {
    message.value = '';
    emit('preview', draft());
  } catch (error) {
    message.value = error instanceof Error ? error.message : '参数无效';
  }
}

function copyRoute() {
  const route = props.routeSource();
  if (route) edit(route);
}

function copyWormhole(link: WormholeLink) {
  const fields = { title: link.zh, note: link.note, fromId: link.fromId, toId: link.toId, transitSeconds: link.transitSeconds };
  edit(link.kind === 'hyperlane' ? { ...fields, kind: 'hyperlane' } :
    { ...fields, kind: 'wormhole', throatRadiusKm: link.throatRadiusKm });
}

async function refresh() {
  if (!open.value || tab.value === 'edit') return;
  const current = ++request;
  loading.value = true;
  try {
    const result = await fetchCloudCatalog(page.value, tab.value === 'mine');
    if (current !== request) return;
    entries.value = result.entries;
    quota.value = result.quota;
    more.value = result.more;
  } catch (error) {
    if (current === request) message.value = error instanceof Error ? error.message : '无法读取云端星表';
  } finally {
    if (current === request) loading.value = false;
  }
}

async function save() {
  if (!props.username || busy.value) return;
  busy.value = true;
  try {
    const value = draft();
    const result = await writeCloudEntry({ action: 'save', draft: value, ...(editingId.value ? { id: editingId.value } : {}) });
    editingId.value = result.entry?.id;
    page.value = 0;
    tab.value = 'mine';
    message.value = '条目已保存到公开星表。';
  } catch (error) {
    message.value = error instanceof Error ? error.message : '上传失败';
  } finally {
    busy.value = false;
  }
}

async function remove(entry: CloudEntry) {
  if (!window.confirm(`删除「${entry.draft.title}」？`)) return;
  busy.value = true;
  try {
    await writeCloudEntry({ action: 'delete', id: entry.id });
    emit('remove', entry.id);
    message.value = '条目已删除。';
    if (entries.value.length === 1 && page.value > 0) page.value--;
    else await refresh();
  } catch (error) {
    message.value = error instanceof Error ? error.message : '删除失败';
  } finally {
    busy.value = false;
  }
}

watch(tab, () => { page.value = 0; });
watch([open, tab, page, () => props.username], () => { void refresh(); });
watch(open, (visible) => {
  if (visible && !content.value) {
    const previousTab = tab.value;
    useTemplate('body');
    tab.value = previousTab;
  }
  if (!visible) request++;
});
watch(() => props.username, (username) => {
  if (!username && tab.value === 'mine') tab.value = 'public';
});
</script>

<style scoped>
.cloud-editor { width: min(760px, 100%); }
.cloud-editor :deep(.cloud-json) { min-height: 200px; font-family: monospace; }
</style>
