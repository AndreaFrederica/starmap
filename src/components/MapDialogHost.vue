<template>
  <ShipSelectorDialog v-model="shipOpen" :ships="ships" :selected-ship-id="selectedShipId" @select="$emit('select-ship', $event)" />

  <StarLeaderboardDialog
    v-model="leaderboardOpenModel"
    :all-bodies="allBodies"
    :favorite-ids="favoriteIds"
    @fly-to="$emit('fly-to', $event)"
    @route-to="$emit('route-to', $event)"
    @toggle-favorite="$emit('toggle-favorite', $event)"
  />
  <CloudCatalogDialog v-model="cloudOpen" :username="username" :source="cloudDraftSource ?? null"
    :route-source="routeSource" :wormholes="wormholes" :load-error="cloudLoadError"
    @login="$emit('cloud-login')" @load="$emit('load-cloud', $event)"
    @preview="$emit('preview-cloud', $event)" @remove="$emit('remove-cloud', $event)" />
  <CommunityAccountDialog v-model="accountOpenModel" v-model:account="accountModel" />
</template>

<script setup lang="ts">
import ShipSelectorDialog from '@/components/ShipSelectorDialog.vue';
import StarLeaderboardDialog from '@/components/StarLeaderboardDialog.vue';
import CloudCatalogDialog from '@/components/CloudCatalogDialog.vue';
import CommunityAccountDialog from '@/components/CommunityAccountDialog.vue';
import type { CatalogDraft, CloudEntry } from '@/data/cloudCatalog';
import type { CelestialBody, WormholeLink } from '@/types/astronomy';
import type { ShipSpec } from '@/types/astronomy';
import type { CommunityAccount } from '@/services/communityApi';

const shipOpen = defineModel<boolean>('shipOpen', { required: true });
const leaderboardOpenModel = defineModel<boolean>('leaderboardOpen', { required: true });
const cloudOpen = defineModel<boolean>('cloudOpen', { required: true });
const accountOpenModel = defineModel<boolean>('accountOpen', { required: true });
const accountModel = defineModel<CommunityAccount | null>('account', { required: true });

defineProps<{
  ships: ShipSpec[];
  selectedShipId: string;
  allBodies: CelestialBody[];
  favoriteIds: string[];
  username?: string | undefined;
  cloudDraftSource?: CatalogDraft | null | undefined;
  routeSource: () => CatalogDraft | null;
  wormholes: WormholeLink[];
  cloudLoadError: string;
}>();
defineEmits<{
  'select-ship': [ship: ShipSpec];
  'fly-to': [bodyId: string];
  'route-to': [bodyId: string];
  'toggle-favorite': [bodyId: string];
  'cloud-login': [];
  'load-cloud': [entry: CloudEntry];
  'preview-cloud': [draft: CatalogDraft];
  'remove-cloud': [id: string];
}>();
</script>



