import { computed, nextTick, ref, shallowRef, type Ref } from 'vue';
import type { CelestialBody, ReferenceFrameId, RoutePlan, Vec3 } from '@/types/astronomy';
import {
  loadMissionCenters, loadMissionRoute,
  type HistoricalMission, type MissionCenters, type MissionEvent,
} from '@/data/historicalMissions';
import { SHIP_ROSTER } from '@/data/ships';
import { sampleRouteAtProgress } from '@/physics/trajectory';

export function useHistoricalMission(deps: {
  solarBodies: Ref<CelestialBody[]>;
  simEpochMs: Ref<number>;
  referenceFrame: Ref<ReferenceFrameId>;
  customFrameOriginId: Ref<string>;
  applyCalendarEpoch: (epochMs: number) => void;
  setSimulationEpoch: (epochMs: number) => void;
  focusRoute: () => void;
  focusHistorical: (posLy: Vec3, distanceLy?: number, bodyId?: string) => void;
}) {
  const mission = shallowRef<HistoricalMission | null>(null);
  const route = shallowRef<RoutePlan | null>(null);
  const centers = shallowRef<MissionCenters>({});
  const pending = ref(false);
  const error = ref('');
  let request: AbortController | undefined;

  const isCloudMission = computed(() => /^(community-|preview-cloud$)/.test(mission.value?.id ?? ''));
  const progress = computed(() => {
    const r = route.value;
    if (!r?.launchEpochMs) return 0;
    return Math.max(0, Math.min(1, (deps.simEpochMs.value - r.launchEpochMs) / (1000 * r.coordTimeSec)));
  });

  async function select(missionToLoad: HistoricalMission) {
    const origin = deps.solarBodies.value.find((body) => body.id === 'earth');
    const destination = deps.solarBodies.value.find((body) => body.id === missionToLoad.destination);
    const ship = SHIP_ROSTER.find((entry) => entry.id === missionToLoad.shipId);
    if (!origin || !destination || !ship) return;
    request?.abort();
    const controller = new AbortController();
    request = controller;
    pending.value = true;
    error.value = '';
    try {
      const [{ route: loadedRoute, events }, loadedCenters] = await Promise.all([
        loadMissionRoute(missionToLoad, origin, destination, ship, controller.signal),
        loadMissionCenters(missionToLoad, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      mission.value = { ...missionToLoad, events };
      route.value = loadedRoute;
      centers.value = loadedCenters;
      deps.referenceFrame.value = 'heliocentric_ecliptic';
      deps.applyCalendarEpoch(loadedRoute.launchEpochMs!);
      await nextTick();
      deps.focusRoute();
    } catch (err) {
      if (!controller.signal.aborted) error.value = err instanceof Error ? err.message : '无法读取任务星历';
    } finally {
      if (request === controller) pending.value = false;
    }
  }

  function clear() {
    request?.abort();
    pending.value = false;
    error.value = '';
    mission.value = null;
    route.value = null;
    centers.value = {};
    deps.setSimulationEpoch(deps.simEpochMs.value);
  }

  async function showOverview() {
    deps.referenceFrame.value = 'heliocentric_ecliptic';
    await nextTick();
    deps.focusRoute();
  }

  async function showSaturnTour() {
    const arrival = Date.UTC(2004, 6, 1);
    if (deps.simEpochMs.value < arrival) deps.applyCalendarEpoch(arrival);
    deps.customFrameOriginId.value = 'saturn';
    deps.referenceFrame.value = 'body_inertial';
    await nextTick();
    const saturn = deps.solarBodies.value.find((body) => body.id === 'saturn');
    if (saturn) deps.focusHistorical(saturn.posLy, 0.04, saturn.id);
  }

  function jumpToEvent(event: MissionEvent) {
    const r = route.value;
    const start = r?.launchEpochMs;
    if (!r || start === undefined) return;
    const epoch = Math.min(start + r.coordTimeSec * 1000, Math.max(start, event.epochMs ?? Date.parse(`${event.date}T00:00:00Z`)));
    deps.applyCalendarEpoch(epoch);
    if (mission.value?.id === 'cassini' && epoch >= Date.UTC(2004, 6, 1)) {
      void showSaturnTour();
      return;
    }
    if (mission.value?.id === 'cassini' && deps.customFrameOriginId.value === 'saturn') {
      deps.referenceFrame.value = 'heliocentric_ecliptic';
    }
    const sample = sampleRouteAtProgress(r, progress.value, start);
    deps.focusHistorical(sample.posLy);
  }

  function seek(event: Event) {
    const r = route.value;
    if (!r?.launchEpochMs) return;
    const fraction = (event.target as HTMLInputElement).valueAsNumber / 100000;
    deps.applyCalendarEpoch(r.launchEpochMs + fraction * r.coordTimeSec * 1000);
  }

  return { mission, route, centers, pending, error, isCloudMission, progress, select, clear, showOverview, showSaturnTour, jumpToEvent, seek };
}

