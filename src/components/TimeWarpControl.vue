<template>
  <div class="warp-control" role="group" :aria-label="label">
    <button type="button" :disabled="index <= 0" :aria-label="`降低${label}`" title="降低一档（,）" @click="step(-1)">
      <q-icon name="fast_rewind" size="16px" />
    </button>
    <select :value="modelValue" :aria-label="label" :title="title ?? label"
      @change="$emit('update:modelValue', Number(($event.target as HTMLSelectElement).value))">
      <option v-for="rate in rates" :key="rate.value" :value="rate.value">{{ rate.label }}</option>
    </select>
    <button type="button" :disabled="index >= rates.length - 1" :aria-label="`提高${label}`" title="提高一档（.）" @click="step(1)">
      <q-icon name="fast_forward" size="16px" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { rateIndex, stepRate, type TimeRate } from '@/physics/timeRates';

const props = defineProps<{ modelValue: number; rates: readonly TimeRate[]; label: string; title?: string }>();
const emit = defineEmits<{ 'update:modelValue': [number] }>();
const index = computed(() => rateIndex(props.rates, props.modelValue));
function step(direction: -1 | 1) {
  emit('update:modelValue', stepRate(props.rates, props.modelValue, direction));
}
</script>

<style scoped>
.warp-control {
  display: inline-flex;
  align-items: stretch;
  flex-shrink: 0;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  color: #1e293b;
  background: #fff;
}

button, select {
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  min-height: 30px;
}

button {
  padding: 0 5px;
}

button:disabled {
  color: #94a3b8;
  cursor: default;
}

select {
  padding-inline: 3px;
  font-size: 12px;
  font-weight: 600;
}

@media (max-width: 820px), (pointer: coarse) {
  button, select { min-height: 40px; }
  button { min-width: 30px; }
}
</style>
