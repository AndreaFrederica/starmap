import { computed, ref, type Ref } from 'vue';
import type { BodyCatalog } from '@/data/bodyCatalog';
import type { BodyCategory, CelestialBody } from '@/types/astronomy';
import type MapSearchBox from '@/components/MapSearchBox.vue';

export function useMapSearch(catalog: Readonly<Ref<BodyCatalog>>, allBodies: Readonly<Ref<CelestialBody[]>>) {
  const query = ref('');
  const open = ref(false);
  const filtersOpen = ref(false);
  const category = ref<BodyCategory | 'all'>('all');
  const maxDistance = ref('');
  const targetId = ref<string | null>(null);
  const input = ref<InstanceType<typeof MapSearchBox> | null>(null);

  const categories = computed(() => [...new Set(allBodies.value.map((body) => body.category))]);
  const hasFilters = computed(() => category.value !== 'all' || maxDistance.value !== '');
  const results = computed(() => {
    if (!hasFilters.value) return catalog.value.search(query.value);
    const limit = maxDistance.value === '' ? Infinity : Number(maxDistance.value);
    const found = catalog.value.query(query.value, (body) =>
      (category.value === 'all' || category.value === body.category) && body.distLy <= limit,
    );
    if (!query.value.trim()) found.sort((a, b) => a.distLy - b.distLy);
    return found.slice(0, 16);
  });
  const mapMatches = computed(() => open.value && (query.value.trim() || hasFilters.value) ? results.value : []);

  function toggleFilters() {
    filtersOpen.value = !open.value || !filtersOpen.value;
    open.value = true;
  }

  function resetFilters() {
    category.value = 'all';
    maxDistance.value = '';
  }

  return {
    query, open, filtersOpen, category, maxDistance, targetId, input,
    categories, hasFilters, results, mapMatches, toggleFilters, resetFilters,
  };
}

