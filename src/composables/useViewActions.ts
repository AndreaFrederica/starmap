import { type Ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useStarMapStore } from '@/stores/starmap-store';

export function useViewActions(opts: {
  followShipNav: Ref<boolean>;
  focusRoute: (distanceLy?: number) => void;
}) {
  const store = useStarMapStore();
  const { cockpitView, viewMode } = storeToRefs(store);

  function toggleFollowShipNav() {
    cockpitView.value = false;
    opts.followShipNav.value = !opts.followShipNav.value;
    if (opts.followShipNav.value) opts.focusRoute(0.55);
  }

  function toggleCockpitView() {
    cockpitView.value = !cockpitView.value;
    if (cockpitView.value) viewMode.value = '3d';
    else opts.focusRoute();
  }

  function toggleMapView() {
    cockpitView.value = false;
    viewMode.value = viewMode.value === '3d' ? '2d' : '3d';
  }

  return { toggleFollowShipNav, toggleCockpitView, toggleMapView };
}
