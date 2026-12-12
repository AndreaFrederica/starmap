import { computed, nextTick, ref, shallowRef, type Ref } from 'vue';
import type { CelestialBody, ReferenceFrameId, RoutePlan } from '@/types/astronomy';
import type MapContextMenu from '@/components/MapContextMenu.vue';

export interface ContextPosition { x: number; y: number; touch: boolean }
export type ContextMenuState = ContextPosition & { body: CelestialBody | null };

export function useMapContextMenu(deps: {
  activeRoute: Ref<RoutePlan | null>;
  isNavigating: Ref<boolean>;
  historicalRoute: Ref<RoutePlan | null>;
  selectedBody: Ref<CelestialBody | null>;
  referenceFrame: Ref<ReferenceFrameId>;
  cockpitView: Ref<boolean>;
  followShipNav: Ref<boolean>;
  mobilePlannerOpen: Ref<boolean>;
  searchOpen: Ref<boolean>;
  frameMenuOpen: Ref<boolean>;
  mobileToolsOpen: Ref<boolean>;
  displayPopoverOpen: Ref<boolean>;
  focusSpacecraft: () => void;
  focusRoute: () => void;
  flyToBody: (body: CelestialBody) => void;
  toggleCockpitView: () => void;
  setAsDest: (body: CelestialBody) => void;
  setAsOrigin: (body: CelestialBody) => void;
  setFrameOrigin: (body: CelestialBody) => void;
  toggleFavorite: (id: string) => void;
  blurSearch: () => void;
}) {
  const contextMenu = shallowRef<ContextMenuState | null>(null);
  const contextMenuElement = ref<InstanceType<typeof MapContextMenu> | null>(null);

  function closeMapOverlays() {
    contextMenu.value = null;
    deps.searchOpen.value = false;
    deps.frameMenuOpen.value = false;
    deps.mobileToolsOpen.value = false;
    deps.displayPopoverOpen.value = false;
  }

  async function openContextMenu(payload: ContextMenuState) {
    closeMapOverlays();
    if (payload.touch) {
      deps.mobilePlannerOpen.value = false;
      deps.blurSearch();
    }
    contextMenu.value = payload;
    if (payload.touch) return;
    await nextTick();
    const box = contextMenuElement.value?.root?.getBoundingClientRect();
    if (!box || contextMenu.value !== payload) return;
    contextMenu.value = {
      ...payload,
      x: Math.max(8, Math.min(payload.x, window.innerWidth - box.width - 8)),
      y: Math.max(8, Math.min(payload.y, window.innerHeight - box.height - 8)),
    };
  }

  function onContextBody(payload: ContextPosition & { body: CelestialBody }) {
    void openContextMenu(payload);
  }

  function onContextSpacecraft(position: ContextPosition) {
    if (deps.activeRoute.value && (deps.isNavigating.value || deps.historicalRoute.value)) {
      void openContextMenu({ ...position, body: null });
    }
  }

  const contextFrameShortcut = computed<{ id: ReferenceFrameId; label: string } | null>(() => {
    const id = contextMenu.value?.body?.id;
    if (id === 'sol') return { id: 'heliocentric_ecliptic', label: '日心惯性系' };
    if (id === 'earth') return { id: 'sun_earth_rotating', label: '日地旋转系 (Principia)' };
    if (id === 'moon') return { id: 'earth_moon_rotating', label: '地月旋转系 (Principia)' };
    if (id === 'mars') return { id: 'sun_mars_rotating', label: '日火旋转系 (Principia)' };
    if (id === 'sgr-a' || contextMenu.value?.body?.category === 'local_group') {
      return { id: 'galactocentric', label: '银道 / 银心系' };
    }
    return null;
  });

  function ctxFocusSpacecraft() { contextMenu.value = null; deps.focusSpacecraft(); }
  function ctxCockpitView() { contextMenu.value = null; if (deps.isNavigating.value && !deps.cockpitView.value) deps.toggleCockpitView(); }
  function ctxShowRoute() { contextMenu.value = null; deps.followShipNav.value = false; deps.focusRoute(); }
  function ctxFocus() {
    if (!contextMenu.value?.body) return;
    const body = contextMenu.value.body;
    deps.selectedBody.value = body;
    deps.flyToBody(body);
    contextMenu.value = null;
  }
  function ctxSetDest() { if (!contextMenu.value?.body) return; deps.setAsDest(contextMenu.value.body); contextMenu.value = null; }
  function ctxSetOrigin() { if (!contextMenu.value?.body) return; deps.setAsOrigin(contextMenu.value.body); contextMenu.value = null; }
  function ctxInspectOrbit() { if (!contextMenu.value?.body) return; deps.selectedBody.value = contextMenu.value.body; contextMenu.value = null; }
  function ctxSwitchFrame(frameId: ReferenceFrameId) {
    deps.referenceFrame.value = frameId;
    if (contextMenu.value?.body) deps.selectedBody.value = contextMenu.value.body;
    contextMenu.value = null;
  }
  function ctxSetFrameOrigin() { if (!contextMenu.value?.body) return; deps.setFrameOrigin(contextMenu.value.body); contextMenu.value = null; }
  function ctxToggleFavorite() { if (!contextMenu.value?.body) return; deps.toggleFavorite(contextMenu.value.body.id); contextMenu.value = null; }

  return {
    contextMenu, contextMenuElement, contextFrameShortcut,
    onContextBody, onContextSpacecraft, openContextMenu, closeMapOverlays,
    ctxFocusSpacecraft, ctxCockpitView, ctxShowRoute, ctxFocus, ctxSetDest, ctxSetOrigin,
    ctxInspectOrbit, ctxSwitchFrame, ctxSetFrameOrigin, ctxToggleFavorite,
  };
}
