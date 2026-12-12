<template>
  <q-dialog v-model="layersOpen">
    <q-card class="layers-dialog" style="width: 380px">
      <q-card-section class="row items-center justify-between">
        <div class="text-h6">图层设置</div>
        <q-btn flat round dense icon="close" aria-label="关闭图层设置" v-close-popup />
      </q-card-section>
      <q-list separator>
        <q-item v-for="layer in layerOptions" :key="layer.key">
          <q-item-section>{{ layer.label }}</q-item-section>
          <q-item-section side>
            <q-toggle :model-value="layerValue(layer.key)" :aria-label="layer.label" color="primary" @update:model-value="setLayer(layer.key, $event)" />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>
  </q-dialog>

  <q-dialog v-model="messierOpen">
    <q-card class="messier-catalog">
      <q-card-section class="row items-center justify-between">
        <h2>梅西耶目录</h2>
        <q-btn flat round dense icon="close" aria-label="关闭梅西耶目录" @click="$emit('update:messierOpen', false)" />
      </q-card-section>
      <q-list separator>
        <q-item v-for="body in messierBodies" :key="body.id" clickable @click="$emit('select', body)">
          <q-item-section avatar>
            <img v-if="body.messier?.imageUrl" class="messier-thumb" :src="body.messier.imageUrl" alt="" loading="lazy" />
            <q-icon v-else :name="body.category === 'galaxy' ? 'blur_circular' : 'stars'" size="24px" color="blue-grey-5" />
          </q-item-section>
          <q-item-section>
            <q-item-label>M{{ body.messier?.number }} · {{ body.zh.replace(/^M\d+\s*|\s*\(M\d+\)$/g, '') }}</q-item-label>
            <q-item-label caption>{{ body.messier?.type }} · {{ formatDistanceLy(body.distLy) }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { useStarMapStore } from '@/stores/starmap-store';
import type { CelestialBody } from '@/types/astronomy';

const layersOpen = defineModel<boolean>('layersOpen', { required: true });
const messierOpen = defineModel<boolean>('messierOpen', { required: true });
defineProps<{
  layerOptions: readonly { key: string; label: string }[];
  messierBodies: readonly CelestialBody[];
  formatDistanceLy: (d: number) => string;
}>();
defineEmits<{ select: [body: CelestialBody] }>();
const store = useStarMapStore();
function layerValue(key: string): boolean {
  return Boolean((store as unknown as Record<string, boolean>)[key]);
}
function setLayer(key: string, value: boolean | null) {
  (store as unknown as Record<string, boolean>)[key] = Boolean(value);
}
</script>
