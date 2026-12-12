import { type Ref } from 'vue';
import type { CelestialBody, PropulsionMode, ReferenceFrameId, RoutePlan } from '@/types/astronomy';
import { fetchCloudEntry } from '@/services/communityApi';
import type { CatalogDraft, CloudEntry } from '@/data/cloudCatalog';
import { updateExoplanetBodiesAtMs } from '@/data/exoplanets';

export interface CloudLoaderDeps {
  entries: Ref<CloudEntry[]>;
  bodies: Ref<CelestialBody[]>;
  error: Ref<string>;
  editorOpen: Ref<boolean>;
  version: { value: number };
  bodiesById: Ref<ReadonlyMap<string, CelestialBody>>;
  selectedBody: Ref<CelestialBody | null>;
  historicalMission: Ref<{ id: string } | null>;
  clearHistoricalMission: () => void;
  isNavigating: Ref<boolean>;
  stopNavigation: () => void;
  waypoints: Ref<{ bodyId: string; refuelTons: number }[]>;
  showWormholes: Ref<boolean>;
  setAsOrigin: (body: CelestialBody) => void;
  setAsDest: (body: CelestialBody) => void;
  propulsionMode: Ref<PropulsionMode>;
  referenceFrame: Ref<ReferenceFrameId>;
  simEpochMs: Ref<number>;
  applyCalendarEpoch: (epochMs: number) => void;
  applyRouteFromUrl: (query: string) => boolean;
  nbodyParkingAltKm: Ref<number>;
  nbodyBurnPhaseDeg: Ref<number>;
  nbodyHorizonDays: Ref<number>;
  nbodyToleranceLog: Ref<number>;
  nbodyStepLog: Ref<number>;
  maneuverNodes: Ref<Array<{ id: string; label: string; tDays: number; progradeKmS: number; normalKmS: number; radialKmS: number }>>;
  activeManeuverNodeId: Ref<string>;
  nextNodeUid: () => number;
  openSearchPlace: (body: CelestialBody) => void;
  loadEphemeris: (entry: CloudEntry, draft: Extract<CatalogDraft, { kind: 'ephemeris' }>) => void;
  nextTick: () => Promise<void>;
  focusRoute: () => void;
}

export async function loadCloudCatalogEntry(entry: CloudEntry, deps: CloudLoaderDeps): Promise<void> {
  const version = ++deps.version.value;
  deps.error.value = '';
  const staged = new Map<string, CloudEntry>();
  const visiting = new Set<string>();
  const previous = new Map(deps.entries.value.map((item) => [item.id, item]));

  async function loadDependencies(item: CloudEntry): Promise<void> {
    if (visiting.has(item.id) || visiting.size >= 16) throw new Error('天体母体关系形成循环或嵌套过深');
    if (staged.has(item.id)) return;
    visiting.add(item.id);
    const { draft } = item;
    let dependencies: string[];
    if (draft.kind === 'body') dependencies = draft.orbit ? [draft.orbit.parentId] : [];
    else if (draft.kind === 'route') {
      const params = new URLSearchParams(draft.query);
      dependencies = [...params.getAll('from'), ...params.getAll('via'), ...params.getAll('to'), ...params.getAll('forig')];
    } else dependencies = [draft.fromId, draft.toId];
    for (const id of dependencies) {
      if (id.startsWith('community-')) {
        const bodyEntry = previous.get(id) ?? await fetchCloudEntry(id);
        if (bodyEntry.draft.kind !== 'body') throw new Error(`引用的条目不是天体 ${id}`);
        await loadDependencies(bodyEntry);
      } else if (!deps.bodiesById.value.has(id)) {
        throw new Error(`找不到天体 ${id}`);
      }
    }
    visiting.delete(item.id);
    if (draft.kind === 'wormhole' || draft.kind === 'hyperlane') {
      const fromId = deps.bodiesById.value.get(draft.fromId)?.id ?? draft.fromId;
      const toId = deps.bodiesById.value.get(draft.toId)?.id ?? draft.toId;
      if (fromId === toId) throw new Error('航道两端需要不同天体');
      staged.set(item.id, { ...item, draft: { ...draft, fromId, toId } });
    } else if (draft.kind === 'body') staged.set(item.id, item);
  }

  try {
    await loadDependencies(entry);
    if (version !== deps.version.value) return;
    deps.entries.value = [...deps.entries.value.filter((item) => item.id !== 'preview-cloud' && !staged.has(item.id)), ...staged.values()];
    updateExoplanetBodiesAtMs(deps.bodies.value, deps.bodiesById.value, deps.simEpochMs.value);
    const { draft } = entry;
    if (draft.kind === 'body') {
      const body = deps.bodiesById.value.get(entry.id);
      if (body) deps.openSearchPlace(body);
    } else if (draft.kind === 'wormhole' || draft.kind === 'hyperlane') {
      if (deps.isNavigating.value) deps.stopNavigation();
      deps.clearHistoricalMission();
      deps.waypoints.value = [];
      deps.showWormholes.value = true;
      deps.setAsOrigin(deps.bodiesById.value.get(draft.fromId)!);
      deps.setAsDest(deps.bodiesById.value.get(draft.toId)!);
      deps.propulsionMode.value = 'wormhole';
    } else if (draft.kind === 'route') {
      if (deps.isNavigating.value) deps.stopNavigation();
      deps.clearHistoricalMission();
      deps.applyCalendarEpoch(draft.startEpochMs);
      deps.applyRouteFromUrl(draft.query);
      if (draft.nbody) {
        const settings = draft.nbody;
        deps.nbodyParkingAltKm.value = settings.parkingAltKm;
        deps.nbodyBurnPhaseDeg.value = settings.burnPhaseDeg;
        deps.nbodyHorizonDays.value = settings.horizonDays;
        deps.nbodyToleranceLog.value = settings.toleranceLog;
        deps.nbodyStepLog.value = settings.stepLog;
        deps.maneuverNodes.value = settings.nodes.map((node) => ({ ...node, id: `mn-${deps.nextNodeUid()}` }));
        deps.activeManeuverNodeId.value = deps.maneuverNodes.value[0]?.id ?? '';
      }
    } else {
      deps.loadEphemeris(entry, draft);
    }
    deps.editorOpen.value = false;
    if (draft.kind !== 'body') {
      await deps.nextTick();
      deps.focusRoute();
    }
  } catch (err) {
    if (version === deps.version.value) deps.error.value = err instanceof Error ? err.message : '无法载入条目';
  }
}

export type { RoutePlan };

