<template>
  <q-dialog :model-value="open" @update:model-value="emit('update:open', $event)">
    <q-card class="calendar-card">
      <q-card-section class="row items-center justify-between q-py-sm">
        <div class="text-h6">模拟时间 · UTC</div>
        <q-btn flat round dense icon="close" aria-label="关闭日历" v-close-popup />
      </q-card-section>
      <div class="calendar-grid">
        <q-form class="calendar-fields" @submit="apply">
          <q-date v-model="date" mask="YYYY-MM-DD" :locale="zhCN.date" minimal flat class="full-width" />
          <div class="calendar-inputs q-px-md">
            <q-input
              v-model="date"
              outlined
              dense
              label="UTC 日期"
              type="date"
              required
            />
            <q-input
              v-model="time"
              outlined
              dense
              label="UTC 时间"
              type="time"
              step="1"
              required
            />
          </div>
          <div class="q-px-md q-py-sm row items-center justify-end">
            <span v-if="invalid" role="alert" class="text-negative q-mr-sm">请选择有效时间</span>
            <q-btn type="submit" color="primary" unelevated label="跳转时间" />
          </div>
        </q-form>
        <q-card-section class="mission-list">
          <div class="text-subtitle1 q-mb-xs">历史航天任务</div>
          <q-list separator>
            <q-item
              v-for="mission in HISTORICAL_MISSIONS"
              :key="mission.id"
              clickable
              :active="activeMission?.id === mission.id"
              :disable="pending"
              @click="emit('mission', mission)"
            >
              <q-item-section>
                <q-item-label>{{ mission.name }}</q-item-label>
                <q-item-label caption>{{ mission.summary }}</q-item-label>
              </q-item-section>
              <q-item-section side><q-icon name="chevron_right" /></q-item-section>
            </q-item>
          </q-list>
          <q-linear-progress v-if="pending" indeterminate class="q-mt-sm" />
          <div v-if="error" role="alert" class="text-negative q-mt-sm">{{ error }}</div>
          <template v-if="activeMission">
            <div class="text-caption q-mt-md">任务事件 · UTC 日期</div>
            <q-list dense>
              <q-item
                v-for="event in activeMission.events"
                :key="event.date"
                clickable
                @click="emit('event', event)"
              >
                <q-item-section>{{ event.title }}</q-item-section>
                <q-item-section side>{{ event.date }}</q-item-section>
              </q-item>
            </q-list>
            <q-btn flat dense color="primary" label="退出任务回放" @click="emit('clear')" />
          </template>
        </q-card-section>
      </div>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import zhCN from 'quasar/lang/zh-CN';
import {
  HISTORICAL_MISSIONS,
  type HistoricalMission,
  type MissionEvent,
} from '@/data/historicalMissions';

const props = defineProps<{
  open: boolean;
  epochMs: number;
  activeMission: HistoricalMission | null;
  pending: boolean;
  error: string;
}>();
const emit = defineEmits<{
  'update:open': [boolean];
  apply: [number];
  mission: [HistoricalMission];
  event: [MissionEvent];
  clear: [];
}>();
const date = ref('');
const time = ref('');
const invalid = ref(false);

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    const iso = new Date(props.epochMs).toISOString();
    date.value = iso.slice(0, 10);
    time.value = iso.slice(11, 19);
    invalid.value = false;
  },
);

function apply() {
  const utc = Date.parse(`${date.value}T${time.value}Z`);
  invalid.value = !Number.isFinite(utc) || new Date(utc).toISOString().slice(0, 10) !== date.value;
  if (!invalid.value) emit('apply', utc);
}
</script>

<style scoped>
.calendar-card {
  width: min(690px, 92vw);
  background: #fff;
  color-scheme: light;
}
.calendar-grid {
  display: grid;
  grid-template-columns: minmax(280px, 1fr) minmax(245px, 1fr);
}
.calendar-fields {
  min-width: 0;
}
.calendar-fields :deep(.q-date) {
  min-width: 0;
}
.calendar-fields :deep(.q-date__calendar-weekdays > div) {
  opacity: 1;
  color: #56647a;
}
.calendar-inputs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 155px), 1fr));
  gap: 8px;
}
.mission-list {
  max-height: min(56dvh, 370px);
  overflow: auto;
}
.mission-list :deep(.q-item__label--caption),
.mission-list :deep(.q-item__section--side) {
  color: #56647a;
}
@media (max-width: 620px) {
  .calendar-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .mission-list {
    max-height: none;
  }
}
</style>
