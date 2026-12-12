import type { BodyKind } from '@/types/astronomy';
import { FICTION_WORKS as LOADED_WORKS } from '@/data/fictionData';

export type FictionWorld = readonly [
  id: string, name: string, zh: string, description: string,
  color?: string | undefined, parentId?: string | undefined, realBodyId?: string,
  kind?: BodyKind | undefined,
];
export type FictionSystem = readonly [
  id: string, name: string, zh: string, description: string, worlds: readonly FictionWorld[],
  sky?: readonly [raDeg: number, decDeg: number, distanceLy: number] | undefined,
  realHost?: { id: string; source: string },
];
export type FictionWork = {
  title: string;
  aliases: string[];
  source: string;
  systems: readonly FictionSystem[];
};

/**
 * Canonical fiction catalog: one JSON file per work under `src/data/fiction/`.
 * Adding or correcting a work is a data edit, not a TypeScript edit.
 */
export const FICTION_WORKS: FictionWork[] = LOADED_WORKS.map((work) => ({
  title: work.title,
  aliases: work.aliases,
  source: work.source,
  systems: work.systems,
}));
