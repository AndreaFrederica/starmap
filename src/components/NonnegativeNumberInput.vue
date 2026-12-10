<template>
  <input
    v-model="draft"
    type="number"
    min="0"
    :max="max"
    step="any"
    inputmode="decimal"
    enterkeyhint="done"
    placeholder="0"
    @focus="editing = true"
    @input="updateValue"
    @blur="finishEditing"
    @keydown.enter.stop.prevent="($event.target as HTMLInputElement).blur()"
  />
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

const props = defineProps<{ modelValue: number; max?: number }>();
const emit = defineEmits<{ 'update:modelValue': [value: number] }>();
const draft = ref<number | string>(props.modelValue || '');
let editing = false;

watch(() => props.modelValue, (value) => {
  if (!editing) draft.value = value || '';
});

function updateValue(event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.validity.valid) return;
  emit('update:modelValue', input.value === '' ? 0 : input.valueAsNumber);
}

function finishEditing(event: FocusEvent) {
  const input = event.target as HTMLInputElement;
  editing = false;
  draft.value = props.modelValue || '';
  input.value = String(draft.value);
}
</script>
