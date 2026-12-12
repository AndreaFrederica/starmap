<template>
  <q-dialog v-model="open" @hide="cancelSearch">
    <q-card class="window-dialog">
      <q-card-section class="row items-center justify-between">
        <div class="text-h6">发射窗口</div>
        <q-btn flat round dense icon="close" aria-label="关闭发射窗口" v-close-popup />
      </q-card-section>
      <q-card-section class="q-pt-none">
        <div v-if="route" class="text-body2 q-mb-sm">{{ route.stops.map((body) => body.zh).join(' → ') }}</div>
        <form class="window-fields" @submit.prevent="search">
          <q-input v-model="startDate" outlined dense :type="compactWindow ? 'datetime-local' : 'date'" :step="compactWindow ? 1 : undefined" label="从 UTC 时间起" stack-label required />
          <q-select v-model="range" outlined dense :options="compactWindow ? compactRanges : searchRanges" emit-value map-options label="搜索范围" />
          <q-input v-if="!compactWindow && range === 'custom'" v-model.number="customDays" outlined dense type="number"
            label="搜索天数" :min="1" :max="MAX_WINDOW_DAYS" step="1" required />
          <q-btn v-if="pending" outline color="primary" label="停止计算" @click="stopSearch" />
          <q-btn v-else type="submit" color="primary" label="计算窗口" :disable="!route || !startDate || !validDays" />
        </form>
      </q-card-section>
      <q-separator />
      <q-card-section v-if="status" role="status" class="text-grey-8">
        {{ status }}<template v-if="pending && progress > 0"> {{ Math.floor(progress * 100) }}%</template>
        <q-linear-progress v-if="pending" class="q-mt-sm" :indeterminate="progress === 0" :value="progress" />
      </q-card-section>
      <q-list v-if="windows.length" separator class="window-results" aria-label="候选发射窗口">
        <q-item v-for="candidate in windows" :key="candidate.launchMs">
          <q-item-section>
            <q-item-label>{{ date(candidate.launchMs) }} 出发 · {{ date(candidate.arrivalMs) }} 抵达</q-item-label>
            <q-item-label caption>出发 {{ formatDeltaV(candidate.departureDv) }} · 制动 {{ formatDeltaV(candidate.arrivalDv) }}</q-item-label>
            <q-item-label :class="candidate.feasible ? 'text-positive' : 'text-negative'">
              总 Δv {{ formatDeltaV(candidate.totalDv) }} · {{ candidate.feasible ? '预算内' : '超出预算' }}
            </q-item-label>
          </q-item-section>
          <q-item-section side><q-btn outline color="primary" label="采用" @click="choose(candidate)" /></q-item-section>
        </q-item>
      </q-list>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { MAX_WINDOW_DAYS, WINDOW_DAY_MS, windowStepMs, type DepartureWindow, type WindowRoute } from '@/planning/hohmannWindows';
import { searchHohmannWindows } from '@/planning/hohmannWindowSearch';
import { formatDeltaV } from '@/physics/format';

const props = defineProps<{ route: WindowRoute | null; epochMs: number }>();
const emit = defineEmits<{ choose: [epochMs: number] }>();
const open = defineModel<boolean>({ required: true });
const searchRanges = [
  { label: '未来 90 天', value: 90 }, { label: '未来 1 年', value: 365 },
  { label: '未来 2 年', value: 730 }, { label: '未来 4 年', value: 1460 },
  { label: '未来 10 年', value: 3652 }, { label: '未来 25 年', value: 9131 },
  { label: '未来 50 年', value: 18262 }, { label: '自定义', value: 'custom' },
];
const startDate = ref('');
const compactWindow = computed(() => windowStepMs(props.route) < WINDOW_DAY_MS);
const compactRanges = [
  { label: '未来 22 分钟', value: 440 },
  { label: '未来 1 小时', value: 1200 },
];
const range = ref<number | 'custom'>(730);
const customDays = ref<number | string>(3652);
const days = computed(() => range.value === 'custom' ? Number(customDays.value) : range.value);
const validDays = computed(() => Number.isInteger(days.value) && days.value >= 1 && days.value <= MAX_WINDOW_DAYS);
const pending = ref(false);
const progress = ref(0);
const windows = ref<DepartureWindow[]>([]);
const status = ref('');
let searchController: AbortController | undefined;

const date = (epoch: number) => {
  const iso = new Date(epoch).toISOString();
  if (compactWindow.value) return iso.slice(0, 19).replace('T', ' ');
  return iso.slice(0, iso.indexOf('T'));
};

function cancelSearch() {
  searchController?.abort();
  searchController = undefined;
  pending.value = false;
}

function stopSearch() {
  cancelSearch();
  status.value = windows.value.length ? '已停止引力辅助搜索，以下为直达候选。' : '已停止计算。';
}

async function search() {
  cancelSearch();
  windows.value = [];
  const start = Date.parse(compactWindow.value ? `${startDate.value}Z` : `${startDate.value}T00:00:00.000Z`);
  if (!props.route || !Number.isFinite(start) || !validDays.value) return;
  pending.value = true;
  progress.value = 0;
  status.value = '正在计算发射窗口…';
  const controller = new AbortController();
  searchController = controller;
  try {
    // The route includes Vue proxies, so snapshot it before handing it to the workers.
    const route = JSON.parse(JSON.stringify(props.route)) as WindowRoute;
    const results = await searchHohmannWindows(route, start, days.value, controller.signal,
      (fraction) => { progress.value = fraction; },
      (preview) => {
        windows.value = preview;
        status.value = '正在搜索引力辅助，已显示直达候选。';
      },
    );
    if (controller.signal.aborted) return;
    windows.value = results;
    status.value = results.length ? '' : '范围内没有找到可用转移。';
  } catch {
    if (!controller.signal.aborted) status.value = '计算失败，请重新计算。';
  } finally {
    if (searchController === controller) cancelSearch();
  }
}

function choose(candidate: DepartureWindow) {
  open.value = false;
  emit('choose', candidate.launchMs);
}

watch(open, async (visible) => {
  if (!visible) {
    cancelSearch();
    return;
  }
  if (compactWindow.value && !compactRanges.some(({ value }) => value === range.value)) range.value = 440;
  if (!compactWindow.value && compactRanges.some(({ value }) => value === range.value)) range.value = 730;
  startDate.value = compactWindow.value ? new Date(props.epochMs).toISOString().slice(0, 19) : date(props.epochMs);
  await nextTick();
  if (open.value) await search();
});
watch([startDate, days], () => {
  if (!open.value) return;
  cancelSearch();
  windows.value = [];
  status.value = '点击「计算窗口」更新结果。';
});
onBeforeUnmount(cancelSearch);
</script>

<style scoped>
.window-dialog { width: 620px; }
.window-fields { display: flex; flex-wrap: wrap; gap: 8px; }
.window-fields > .q-field { flex: 1 1 155px; }
.window-results { max-height: min(50vh, 460px); overflow-y: auto; }
</style>
