<template>
  <div class="param-panel">
    <div class="param-title-row">
      <span>飞行时间倍率</span>
      <strong>{{ speedFactor.toFixed(1) }}×</strong>
    </div>
    <q-btn outline dense no-caps color="primary" icon="event" label="发射窗口"
      :disable="!windowAvailable" @click="$emit('open-window')" />
    <q-slider v-model="speedFactor" :min="1" :max="maxSpeedFactor" :step="0.1"
      :color="speedFactor > 1.02 ? 'amber-8' : 'primary'" dense />
    <div class="nbody-quick-row q-mb-xs">
      <button class="nbody-preset" :class="{ active: speedFactor <= 1.02 }" @click="speedFactor = 1.0">霍曼基准 1×</button>
      <button class="nbody-preset" :class="{ active: Math.abs(speedFactor - 1.8) < 0.15 }" @click="speedFactor = 1.8">快速转移 1.8×</button>
      <button class="nbody-preset" :class="{ active: speedFactor === 3 }" @click="speedFactor = 3.0">极速直飞 3×</button>
      <button class="nbody-preset" :class="{ active: speedFactor === 10 }" @click="speedFactor = 10">高能直飞 10×</button>
    </div>
    <div class="param-title-row q-mt-xs">
      <span>转移弧采样</span>
      <strong>{{ samples }} 段</strong>
    </div>
    <q-slider
      v-model="samples"
      aria-label="转移弧采样"
      :min="64"
      :max="2048"
      :step="64"
      color="primary"
      dense
    />
    <div v-if="speedFactor <= 1.02" class="param-title-row q-mt-xs">
      <span>搜索单次无动力引力辅助</span>
      <q-toggle v-model="gravityAssist" color="positive" dense />
    </div>
  </div>
</template>

<script setup lang="ts">
const speedFactor = defineModel<number>('speedFactor', { required: true });
const samples = defineModel<number>('samples', { required: true });
const gravityAssist = defineModel<boolean>('gravityAssist', { required: true });
defineProps<{ maxSpeedFactor: number; windowAvailable: boolean }>();
defineEmits<{ 'open-window': [] }>();
</script>

<style scoped lang="scss">
.param-panel { margin: 0 14px 10px; padding: 10px 12px; background: #f9fafb; border-radius: 8px; font-size: 12px; color: #374151; }
.param-title-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.nbody-quick-row { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.nbody-preset { border: 1px solid #e5e7eb; background: #fff; color: #4b5563; border-radius: 6px; padding: 4px 7px; font-size: 10.5px; cursor: pointer; &.active { border-color: #1677ff; color: #1677ff; background: #eff6ff; } }
</style>
