import { type Ref } from 'vue';
import type { CelestialBody, PropulsionMode, ReferenceFrameId } from '@/types/astronomy';
import type { BodyCatalog } from '@/data/bodyCatalog';
import type { ShipSpec } from '@/types/astronomy';
import type { RoutePreset } from '@/data/routePresets';
import { SHIP_ROSTER } from '@/data/ships';

export function useRouteActions(deps: {
  bodiesById: Ref<ReadonlyMap<string, CelestialBody>>;
  bodyCatalog: Ref<BodyCatalog>;
  originBody: Ref<CelestialBody | null>;
  destBody: Ref<CelestialBody | null>;
  waypoints: Ref<{ bodyId: string; refuelTons: number }[]>;
  selectedShip: Ref<ShipSpec>;
  customAccelG: Ref<number>;
  customWarp: Ref<number>;
  customHyperClass: Ref<number>;
  starshipPayloadTons: Ref<number>;
  depotRefuelMode: Ref<'none' | 'leo_depot' | 'heeo_depot'>;
  propulsionMode: Ref<PropulsionMode>;
  referenceFrame: Ref<ReferenceFrameId>;
  simEpochMs: Ref<number>;
  planEpochMs: Ref<number>;
  coastSpeedKmS: Ref<number>;
  showWormholes: Ref<boolean>;
  focusRoute: () => void;
}) {
  function findBodyByKey(key: string): CelestialBody | undefined {
    return deps.bodiesById.value.get(key.toLowerCase()) ?? deps.bodyCatalog.value.search(key)[0];
  }

  function setAsOrigin(body: CelestialBody) {
    deps.originBody.value = body;
    deps.planEpochMs.value = deps.simEpochMs.value;
    setTimeout(deps.focusRoute, 60);
  }

  function setAsDest(body: CelestialBody) {
    deps.destBody.value = body;
    deps.planEpochMs.value = deps.simEpochMs.value;
    setTimeout(deps.focusRoute, 60);
  }

  function swapOD() {
    const tmp = deps.originBody.value;
    deps.originBody.value = deps.destBody.value;
    deps.destBody.value = tmp;
    deps.waypoints.value = [...deps.waypoints.value].reverse();
    deps.planEpochMs.value = deps.simEpochMs.value;
  }

  function onSelectShip(ship: ShipSpec) {
    deps.selectedShip.value = ship;
    deps.customAccelG.value = ship.cruiseAccelG;
    if (ship.cruiseWarp) deps.customWarp.value = ship.cruiseWarp;
    if (ship.hyperdriveClass) deps.customHyperClass.value = ship.hyperdriveClass;
    if (ship.orbitalDepot) {
      deps.starshipPayloadTons.value = ship.orbitalDepot.defaultPayloadTons;
      deps.depotRefuelMode.value = 'leo_depot';
    }
    deps.propulsionMode.value = ship.defaultMode;
  }

  function applyPreset(preset: RoutePreset) {
    deps.waypoints.value = preset.waypoints?.map((stop) => ({ ...stop })) ?? [];
    const origin = findBodyByKey(preset.originMatch);
    const destination = findBodyByKey(preset.destMatch);
    const ship = SHIP_ROSTER.find((entry) => entry.id === preset.shipId);
    if (origin) deps.originBody.value = origin;
    if (destination) deps.destBody.value = destination;
    if (ship) {
      deps.selectedShip.value = ship;
      deps.customAccelG.value = ship.cruiseAccelG;
      if (ship.cruiseWarp) deps.customWarp.value = ship.cruiseWarp;
      if (ship.hyperdriveClass) deps.customHyperClass.value = ship.hyperdriveClass;
      if (ship.orbitalDepot) {
        deps.starshipPayloadTons.value = preset.destMatch === 'saturn' ? 40 : ship.orbitalDepot.defaultPayloadTons;
        deps.depotRefuelMode.value = preset.destMatch === 'saturn' ? 'heeo_depot' : 'leo_depot';
      }
    }
    deps.propulsionMode.value = preset.mode;
    if (preset.mode === 'accel_coast_decel') deps.coastSpeedKmS.value = preset.coastSpeedKmS ?? 0;
    if (preset.mode === 'wormhole') deps.showWormholes.value = true;
    if (preset.frame) deps.referenceFrame.value = preset.frame;
    deps.planEpochMs.value = deps.simEpochMs.value;
    setTimeout(deps.focusRoute, 60);
  }

  return { findBodyByKey, setAsOrigin, setAsDest, swapOD, onSelectShip, applyPreset };
}
