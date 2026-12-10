import { WINDOW_DAY_MS, type DepartureWindow, type WindowWorkerRequest } from './hohmannWindows';
import { computeItinerary } from './propulsion';

let search: Extract<WindowWorkerRequest, { kind: 'init' }> | undefined;
const cache = new Map<number, DepartureWindow | null>();

function evaluate(day: number): DepartureWindow | null {
  if (cache.has(day)) return cache.get(day) ?? null;
  if (!search) throw new Error('Launch window search is missing its route');
  const { route, startMs } = search;
  const launchMs = startMs + day * WINDOW_DAY_MS;
  const plan = computeItinerary('hohmann', route.stops, route.ship, route.ephemerisBodies, [], {
    ...route.options, launchEpochMs: launchMs, transferSampleCount: 1,
  });
  const window = plan.pointsLy.length >= 2 && plan.coordTimeSec > 0 && Number.isFinite(plan.requiredDeltaVKmS)
    ? {
        launchMs,
        arrivalMs: launchMs + plan.coordTimeSec * 1000,
        departureDv: plan.hohmannInfo?.departureBurnKmS ?? plan.steps[0]?.deltaVKmS ?? 0,
        arrivalDv: plan.hohmannInfo?.arrivalBurnKmS ?? plan.steps.at(-1)?.deltaVKmS ?? 0,
        totalDv: plan.requiredDeltaVKmS,
        feasible: plan.feasible,
      }
    : null;
  cache.set(day, window);
  return window;
}

function refine(day: number, limit: number, stepDays: number) {
  let best = evaluate(day);
  let bestDay = day;
  // Refine the same neighborhood regardless of which worker received it.
  for (let spacing = Math.max(1, Math.floor(stepDays / 3)); ; spacing = Math.max(1, Math.floor(spacing / 3))) {
    const middle = bestDay;
    const radius = spacing === 1 && stepDays < 4 ? stepDays - 1 : spacing * 3;
    for (let offset = -radius; offset <= radius; offset += spacing) {
      const fine = middle + offset;
      if (fine < 0 || fine > limit) continue;
      const window = evaluate(fine);
      if (window && (!best || window.totalDv < best.totalDv)) {
        best = window;
        bestDay = fine;
      }
    }
    if (spacing === 1) return best;
  }
}

self.onmessage = ({ data }: MessageEvent<WindowWorkerRequest>) => {
  try {
    if (data.kind === 'init') {
      search = data;
      cache.clear();
      return;
    }
    const results = data.kind === 'sample' ? data.days.map(evaluate) : [refine(data.day, data.limit, data.stepDays)];
    self.postMessage({ results });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
