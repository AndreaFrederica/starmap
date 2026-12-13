<template>
  <q-dialog :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
    <q-card class="ship-dialog-card">
      <div class="dialog-header">
        <div>
          <div class="dialog-title">选择航天器</div>
          <div class="dialog-sub">基于齐奥尔科夫斯基 / 相对论火箭方程实时核算各舰船可用 Δv</div>
        </div>
        <q-btn flat round dense icon="close" color="grey-7" v-close-popup />
      </div>

      <div class="era-tabs">
        <button
          v-for="tab in eraTabs"
          :key="tab.value"
          class="era-pill"
          :class="{ active: activeEra === tab.value }"
          @click="activeEra = tab.value"
        >
          {{ tab.label }}
        </button>
      </div>

      <div class="ship-grid">
        <div
          v-for="ship in filteredShips"
          :key="ship.id"
          class="ship-card"
          :class="{ selected: ship.id === selectedShipId }"
          @click="selectShip(ship)"
        >
          <div class="ship-card-top">
            <div class="ship-zh">{{ ship.zh }}</div>
            <span class="ship-badge">{{ ship.badge }}</span>
          </div>

          <div class="ship-franchise">{{ ship.franchise }} · {{ ship.tagline }}</div>
          <div class="ship-desc">{{ ship.description }}</div>

          <div class="ship-specs-row">
            <div class="spec-item">
              <span class="spec-label">可用 Δv</span>
              <span class="spec-val text-blue">{{ formatDeltaV(computeShipDeltaVKmS(ship)) }}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">干重 / 推进剂</span>
              <span class="spec-val">{{ formatMass(ship.dryMassTons) }} / {{ formatMass(ship.propellantMassTons) }}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">速度上限 / 过载</span>
              <span class="spec-val">
                {{ formatSpeed(ship.maxSublightBeta * 299792.458, ship.maxSublightBeta) }}
                <template v-if="ship.maxWarp"> · W{{ ship.maxWarp }}</template>
                <template v-else-if="ship.hyperdriveClass"> · C{{ ship.hyperdriveClass }}</template>
                · {{ ship.cruiseAccelG }}g
              </span>
            </div>
          </div>

          <div class="ship-modes">
            <span v-for="m in ship.supportedModes" :key="m" class="mode-chip">
              {{ ship.engines?.find((engine) => engine.mode === m)?.name ?? modeLabel(m) }}
            </span>
            <span v-if="ship.supportedModes.includes('constant_accel')" class="mode-chip">
              {{ modeLabel('accel_coast_decel') }}
            </span>
          </div>
        </div>
      </div>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { PropulsionMode, ShipEra, ShipSpec } from '@/types/astronomy';
import { computeShipDeltaVKmS } from '@/data/ships';
import { formatDeltaV, formatSpeed } from '@/physics/format';

const props = defineProps<{
  modelValue: boolean;
  ships: ShipSpec[];
  selectedShipId: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void;
  (e: 'select', ship: ShipSpec): void;
}>();

const activeEra = ref<'all' | ShipEra>('all');

const eraTabs: Array<{ value: 'all' | ShipEra; label: string }> = [
  { value: 'all', label: '全部舰船' },
  { value: 'realistic', label: '现实航天 / 概念' },
  { value: 'hard_scifi', label: '硬科幻' },
  { value: 'space_opera', label: '超光速科幻' },
];

const filteredShips = computed(() => {
  if (activeEra.value === 'all') return props.ships;
  return props.ships.filter((s) => s.era === activeEra.value);
});

function selectShip(ship: ShipSpec) {
  emit('select', ship);
  emit('update:modelValue', false);
}

function formatMass(tons: number): string {
  if (tons >= 1_000_000) return `${(tons / 1_000_000).toFixed(1)}Mt`;
  if (tons >= 1000) return `${(tons / 1000).toFixed(1)}kt`;
  return `${tons}t`;
}

function modeLabel(mode: PropulsionMode): string {
  const map: Record<PropulsionMode, string> = {
    hohmann: '霍曼转移',
    constant_accel: '恒加速度',
    accel_coast_decel: '加速·滑行·减速',
    nbody_maneuver: '多体变轨',
    warp: '曲速',
    jump: '跃迁',
    hyperspace: '超空间',
    wormhole: '虫洞',
  };
  return map[mode];
}
</script>

<style scoped lang="scss">
.ship-dialog-card {
  width: min(840px, 92vw);
  max-width: 92vw;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  color: #111827;
  border-radius: 14px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.28);
  overflow: hidden;
}

.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 14px;
  border-bottom: 1px solid #e5e7eb;
}

.dialog-title {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
}

.dialog-sub {
  font-size: 12px;
  color: #6b7280;
  margin-top: 2px;
}

.era-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 20px;
  background: #f9fafb;
  border-bottom: 1px solid #e5e7eb;
}

.era-pill {
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #374151;
  border-radius: 999px;
  padding: 5px 14px;
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.14s ease;

  &:hover {
    border-color: #1677ff;
    color: #1677ff;
  }

  &.active {
    background: #1677ff;
    border-color: #1677ff;
    color: #ffffff;
    font-weight: 500;
  }
}

.ship-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
  gap: 12px;
  padding: 16px 20px 20px;
  overflow-y: auto;
  background: #f3f4f6;

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
    padding: 12px;
  }
}

.ship-card {
  background: #ffffff;
  border: 1.5px solid #e5e7eb;
  border-radius: 10px;
  padding: 14px 16px;
  cursor: pointer;
  transition: border-color 0.14s ease, box-shadow 0.14s ease;

  &:hover {
    border-color: #93c5fd;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
  }

  &.selected {
    border-color: #1677ff;
    box-shadow: 0 0 0 2px rgba(22, 119, 255, 0.15);
  }
}

.ship-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ship-zh {
  font-size: 14px;
  font-weight: 600;
  color: #111827;
}

.ship-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  background: #eff6ff;
  color: #1677ff;
  font-weight: 500;
  white-space: nowrap;
}

.ship-franchise {
  font-size: 12px;
  color: #6b7280;
  margin-top: 4px;
}

.ship-desc {
  font-size: 12px;
  color: #4b5563;
  line-height: 1.5;
  margin-top: 6px;
}

.ship-specs-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid #f3f4f6;
}

.spec-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.spec-label {
  font-size: 11px;
  color: #9ca3af;
}

.spec-val {
  font-size: 12px;
  font-weight: 600;
  color: #1f2937;
}

.text-blue {
  color: #1677ff;
}

.ship-modes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.mode-chip {
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 4px;
  background: #f3f4f6;
  color: #4b5563;
}
</style>
