import { storeToRefs } from 'pinia';
import { useStarMapStore } from '@/stores/starmap-store';

export function useFavorites() {
  const { favoriteBodyIds } = storeToRefs(useStarMapStore());

  function isFavorite(bodyId: string): boolean {
    return favoriteBodyIds.value.includes(bodyId);
  }

  function toggleFavorite(bodyId: string) {
    favoriteBodyIds.value = isFavorite(bodyId)
      ? favoriteBodyIds.value.filter((id) => id !== bodyId)
      : [bodyId, ...favoriteBodyIds.value];
  }

  return { isFavorite, toggleFavorite };
}
