<template>
  <input
    v-model="draft"
    type="number"
    min="0"
    step="any"
    inputmode="decimal"
    enterkeyhint="done"
    placeholder="0"
    @focus="editing = true"
    @input="updateTons"
    @blur="finishEditing"
    @keydown.enter.stop.prevent="($event.target as HTMLInputElement).blur()"
  />
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

const props = defineProps<{ tons: number }>();
const emit = defineEmits<{ 'update:tons': [tons: number] }>();
const draft = ref<number | string>(props.tons || '');
let editing = false;

watch(() => props.tons, (tons) => {
  if (!editing) draft.value = tons || '';
});

function updateTons(event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.validity.valid) return;
  emit('update:tons', input.value === '' ? 0 : input.valueAsNumber);
}

function finishEditing(event: FocusEvent) {
  const input = event.target as HTMLInputElement;
  editing = false;
  draft.value = props.tons || '';
  input.value = String(draft.value);
}
</script>
