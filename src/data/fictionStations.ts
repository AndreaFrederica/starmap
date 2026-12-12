export type StationModel =
  | 'truss' | 'torus' | 'spindle' | 'box' | 'relay' | 'shipyard'
  | 'satellite' | 'cannon' | 'dish' | 'iss' | 'css';

export interface StationSpec {
  model: StationModel;
  /** Relative dimensions (x, y, z), multiplied by the body display radius. */
  scale: [number, number, number];
  panels: number;
  dish: boolean;
  color?: string;
}

const S = (model: StationModel, scale: [number, number, number], panels = 0, dish = false, color?: string): StationSpec =>
  ({ model, scale, panels, dish, ...(color ? { color } : {}) });

/**
 * Per-station models. Ids not listed fall back to a deterministic truss variant.
 * Sizes are display-relative (1 = body radius); the actual radius comes from JSON.
 */
export const STATION_SPECS: Readonly<Record<string, StationSpec>> = {
  // Earth orbit (real stations)
  iss: S('iss', [1.2, 0.8, 0.8]),
  css: S('css', [1.1, 0.9, 0.9]),
  // Outer Wilds
  'sun-station-ow': S('truss', [2.4, 0.7, 0.7], 2),
  'orbital-probe-cannon-ow': S('cannon', [1.4, 1.2, 1.4]),
  'skyshutter-ow': S('dish', [1.4, 0.8, 1.4], 2, true),
  'deep-space-satellite-ow': S('dish', [1.0, 0.7, 1.0], 2, true),
  'white-hole-station-ow': S('torus', [1.2, 0.35, 1.2], 2),
  'eye-signal-blocker-ow': S('torus', [1.5, 0.3, 1.5]),
  // Mass Effect
  'arcturus-station-me': S('torus', [1.8, 0.45, 1.8], 4, true),
  'trebia-mass-relay': S('relay', [1.2, 1.4, 1.2]),
  // The Expanse
  'laconia-station-expanse': S('shipyard', [3.2, 0.6, 1.2], 4),
  'laconia-transfer-station-expanse': S('truss', [2.2, 0.5, 0.8], 2),
  'gewitter-base-expanse': S('torus', [1.6, 0.4, 1.6], 3),
  'draper-station-expanse': S('box', [1.0, 0.8, 1.0], 2),
  // Star Citizen
  'everus-harbor': S('spindle', [0.9, 2.4, 0.9], 3),
  'ruin-station': S('box', [1.6, 0.9, 1.2], 2),
  'ins-reilly': S('truss', [1.8, 0.5, 0.7], 2),
  // Star Wars
  'victory-station-sw': S('box', [2.6, 0.8, 1.4], 4),
  // Alien
  'sevastopol-alien': S('torus', [1.7, 0.5, 1.7], 4, true),
  // Starfield
  'the-eye': S('torus', [2.2, 0.5, 2.2], 4),
  'starstation-re-939': S('spindle', [0.8, 2.0, 0.8], 2),
  // Expanse: 13 identical low-albedo satellites
  ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [
    `ilus-artificial-satellite-${i + 1}-expanse`, S('satellite', [0.6, 1.4, 0.6], 1, false, '#4a4f55'),
  ])),
};

export function stationSpec(id: string): StationSpec {
  const known = STATION_SPECS[id];
  if (known) return known;
  let h = 7;
  for (const ch of id) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  const models: StationModel[] = ['truss', 'torus', 'box'];
  return S(models[h % models.length]!, [1.4, 0.6, 1.0], 2);
}
