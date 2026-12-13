<template>
  <div class="param-panel">
    <div class="param-title-row">
      <span>停泊轨道 ({{ originBodyZh || '地球' }})</span>
      <strong>{{ parkingAltKm }} km · 相位 {{ burnPhaseDeg }}°</strong>
    </div>
    <div class="nbody-dual-sliders">
      <q-slider v-model="parkingAltKm" :min="200" :max="25000" :step="200" color="grey-7" dense />
      <q-slider v-model="burnPhaseDeg" :min="0" :max="360" :step="2" color="grey-7" dense />
    </div>

    <div class="node-list-bar">
      <button
        v-for="(node, idx) in orderedManeuverNodes"
        :key="node.id"
        class="node-pill"
        :class="{ active: node.id === activeManeuverNodeId }"
        @click="activeManeuverNodeId = node.id"
      >
        #{{ idx + 1 }} {{ node.label }}
      </button>
      <button class="node-add-btn" @click="$emit('add-node')">+ 添加节点</button>
    </div>

    <div v-if="activeManeuverNode" class="active-node-editor">
      <div class="param-title-row">
        <span>点火时刻 (T+ 天)</span>
        <strong>T + {{ activeManeuverNode.tDays.toFixed(1) }} 天</strong>
      </div>
      <q-slider
        :model-value="activeManeuverNode.tDays"
        @update:model-value="(v) => $emit('update-node', { tDays: Number(v) })"
        :min="0"
        :max="horizonDays"
        :step="0.001"
        color="primary"
        dense
      />

      <div class="param-title-row">
        <span class="handle-lbl pro">顺行 / 逆行 (Prograde)</span>
        <strong
          >{{ activeManeuverNode.progradeKmS >= 0 ? '+' : ''
          }}{{ activeManeuverNode.progradeKmS.toFixed(2) }} km/s</strong
        >
      </div>
      <q-slider
        :model-value="activeManeuverNode.progradeKmS"
        @update:model-value="(v) => $emit('update-node', { progradeKmS: Number(v) })"
        :min="-6"
        :max="12"
        :step="0.05"
        color="green-7"
        dense
      />

      <div class="param-title-row">
        <span class="handle-lbl norm">法向 / 反法向 (Normal)</span>
        <strong
          >{{ activeManeuverNode.normalKmS >= 0 ? '+' : ''
          }}{{ activeManeuverNode.normalKmS.toFixed(2) }} km/s</strong
        >
      </div>
      <q-slider
        :model-value="activeManeuverNode.normalKmS"
        @update:model-value="(v) => $emit('update-node', { normalKmS: Number(v) })"
        :min="-5"
        :max="5"
        :step="0.05"
        color="purple-6"
        dense
      />

      <div class="param-title-row">
        <span class="handle-lbl rad">径向向外 / 向内 (Radial)</span>
        <strong
          >{{ activeManeuverNode.radialKmS >= 0 ? '+' : ''
          }}{{ activeManeuverNode.radialKmS.toFixed(2) }} km/s</strong
        >
      </div>
      <q-slider
        :model-value="activeManeuverNode.radialKmS"
        @update:model-value="(v) => $emit('update-node', { radialKmS: Number(v) })"
        :min="-5"
        :max="5"
        :step="0.05"
        color="cyan-7"
        dense
      />

      <div class="node-footer-actions">
        <button class="nbody-preset" @click="$emit('zero-node')">本节点归零</button>
        <button v-if="nodeCount > 1" class="nbody-preset danger" @click="$emit('remove-node')">
          删除节点
        </button>
      </div>
    </div>

    <div class="param-title-row q-mt-sm">
      <span>局部积分误差容差</span>
      <strong>{{ Number((10 ** toleranceLog).toPrecision(3)) }} m</strong>
    </div>
    <q-slider
      v-model="toleranceLog"
      aria-label="局部积分误差容差"
      :min="-3"
      :max="3"
      :step="0.25"
      dense
    />
    <div class="param-title-row">
      <span>积分步长上限</span>
      <strong>{{ formatDurationSec(maxStepSec) }}</strong>
    </div>
    <q-slider v-model="stepLog" aria-label="积分步长上限" :min="0" :max="5.8" :step="0.1" dense />
    <div v-if="pending" class="param-muted" role="status">正在更新多体轨道…</div>
    <div v-else-if="error" class="text-negative" role="alert">{{ error }}</div>

    <div class="param-title-row q-mt-xs">
      <span>多体推演时长</span>
      <div class="horizon-pills">
        <button
          v-for="d in [7, 30, 180, 365, 900]"
          :key="d"
          class="h-chip"
          :class="{ active: horizonDays === d }"
          @click="horizonDays = d"
        >
          {{ d >= 365 ? `${(d / 365).toFixed(0)}年` : `${d}天` }}
        </button>
      </div>
    </div>

    <div class="nbody-quick-row">
      <button class="nbody-preset" @click="$emit('experiment', 'lunar')">地月 2 节点</button>
      <button class="nbody-preset" @click="$emit('experiment', 'mars')">地火 3 节点</button>
      <button class="nbody-preset" @click="$emit('experiment', 'jupiter')">木星 2 节点</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ManeuverNodeSpec } from '@/types/astronomy';

const activeManeuverNodeId = defineModel<string>('activeManeuverNodeId', { required: true });
const horizonDays = defineModel<number>('horizonDays', { required: true });
const toleranceLog = defineModel<number>('toleranceLog', { required: true });
const stepLog = defineModel<number>('stepLog', { required: true });
const parkingAltKm = defineModel<number>('parkingAltKm', { required: true });
const burnPhaseDeg = defineModel<number>('burnPhaseDeg', { required: true });

interface EditableNode extends ManeuverNodeSpec { id: string; label: string; tDays: number; progradeKmS: number; normalKmS: number; radialKmS: number }
defineProps<{
  originBodyZh: string;
  orderedManeuverNodes: readonly EditableNode[];
  activeManeuverNode: EditableNode | null;
  nodeCount: number;
  maxStepSec: number;
  pending: boolean;
  error: string;
  formatDurationSec: (s: number) => string;
}>();
defineEmits<{
  'add-node': [];
  'update-node': [patch: Partial<EditableNode>];
  'zero-node': [];
  'remove-node': [];
  experiment: ['lunar' | 'mars' | 'jupiter'];
}>();
</script>

<style scoped lang="scss">
.param-panel {
  margin: 0 14px 10px;
  padding: 10px 12px;
  background: #f9fafb;
  border-radius: 8px;
  font-size: 12px;
  color: #374151;
}
\n.param-muted {
  color: #6b7280;
  font-size: 11px;
}
\n.nbody-dual-sliders {
  display: grid;
  gap: 2px;
}
\n.node-list-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin: 6px 0;
}
.node-pill {
  border: 1px solid #e5e7eb;
  background: #fff;
  color: #4b5563;
  border-radius: 999px;
  padding: 4px 8px;
  font-size: 10.5px;
  cursor: pointer;
  &.active {
    border-color: #1677ff;
    color: #1677ff;
    background: #eff6ff;
  }
}
.node-add-btn {
  border: 1px dashed #93c5fd;
  background: #f8fbff;
  color: #1677ff;
  border-radius: 999px;
  padding: 4px 8px;
  font-size: 10.5px;
  cursor: pointer;
}
.active-node-editor {
  margin-top: 4px;
}
.param-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 3px;
  font-size: 11.5px;
  color: #374151;
}
.param-muted {
  color: #6b7280;
  font-size: 11px;
}
.handle-lbl {
  font-weight: 600;
}
.node-footer-actions {
  display: flex;
  gap: 5px;
  margin-top: 6px;
}
.nbody-quick-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 5px;
}
.nbody-preset {
  border: 1px solid #e5e7eb;
  background: #fff;
  color: #4b5563;
  border-radius: 6px;
  padding: 4px 7px;
  font-size: 10.5px;
  cursor: pointer;
  &.danger {
    color: #dc2626;
    border-color: #fecaca;
  }
}
.horizon-pills {
  display: flex;
  gap: 3px;
}
.h-chip {
  border: 1px solid #e5e7eb;
  background: #fff;
  color: #4b5563;
  border-radius: 5px;
  padding: 3px 6px;
  font-size: 10px;
  cursor: pointer;
  &.active {
    border-color: #1677ff;
    color: #1677ff;
    background: #eff6ff;
  }
}
</style>



