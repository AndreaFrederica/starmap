import type { CelestialBody, ShipSpec } from '@/types/astronomy';
import type { PlanOptions } from './propulsion';

export interface WindowRoute {
  stops: [CelestialBody, ...CelestialBody[], CelestialBody];
  ship: ShipSpec;
  ephemerisBodies: CelestialBody[];
  options: PlanOptions;
}

export interface DepartureWindow {
  launchMs: number;
  arrivalMs: number;
  departureDv: number;
  arrivalDv: number;
  totalDv: number;
  feasible: boolean;
}

export const WINDOW_DAY_MS = 86_400_000;
export const MAX_WINDOW_DAYS = 36_525;

export function windowStepMs(route: WindowRoute | null): number {
  return route?.stops.some((body) => body.fiction?.work === '星际拓荒') ? 3000 : WINDOW_DAY_MS;
}

export type WindowJob =
  | { kind: 'sample'; days: number[] }
  | { kind: 'refine'; day: number; limit: number; stepDays: number };

export type WindowWorkerRequest =
  | { kind: 'init'; route: WindowRoute; startMs: number; stepMs: number }
  | WindowJob;

export type WindowWorkerReply = { results: (DepartureWindow | null)[] } | { error: string };

export function windowSampleDays(days: number) {
  const stepDays = Math.max(1, Math.ceil(days / 240));
  const sampledDays: number[] = [];
  for (let day = 0; day < days; day += stepDays) sampledDays.push(day);
  sampledDays.push(days);
  return { stepDays, sampledDays };
}

export function windowMinimaIndices(samples: (DepartureWindow | null)[]): number[] {
  const cost = (index: number) => samples[index]?.totalDv ?? Infinity;
  return samples
    .map((_, index) => index)
    .filter((index) => cost(index) < cost(index - 1) && cost(index) <= cost(index + 1))
    .sort((a, b) => cost(a) - cost(b))
    .slice(0, 12);
}
