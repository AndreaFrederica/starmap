// Loads every work from src/data/fiction/<work>.json and normalizes it into the
// shapes the rest of the app already expects (FICTION_WORKS, landmarks, bodies).
import type { BodyKind } from '@/types/astronomy';
import type { FictionSystem, FictionWorld } from '@/data/fictionCatalog';

export interface FictionBodyRecord {
  id: string;
  system: string;
  name: string;
  zh: string;
  parent?: string;
  worldParent?: string;
  realBodyId?: string;
  aAU?: number;
  radiusKm?: number;
  mu?: number;
  e?: number;
  iDeg?: number;
  periodYears?: number;
  fixed?: boolean;
  isBarycenter?: boolean;
  parkingAltKm?: number;
  omegaNodeDeg?: number;
  argPeriDeg?: number;
  meanAnomalyJ2000Deg?: number;
  aliases?: { name: string; zh: string }[];
  color?: string;
  note?: string;
  kind?: BodyKind;
  massSource?: string;
  fictionParameters?: unknown[];
}

export interface FictionSystemRecord {
  id: string;
  name: string;
  zh: string;
  note?: string;
  color?: string;
  sky?: [number, number, number];
  posLy?: [number, number, number];
  distLy?: number;
  spect?: string;
  massSolar?: number;
  radiusKm?: number;
  multiStar?: boolean;
  realHost?: { id: string; source: string };
}

export interface FictionWorkFile {
  work: string;
  aliases?: string[];
  source?: string;
  systems: FictionSystemRecord[];
  bodies: FictionBodyRecord[];
  calibrations?: Record<string, unknown>;
  starCalibrations?: Record<string, unknown>;
}

const modules = import.meta.glob<FictionWorkFile>('./fiction/*.json', { eager: true, import: 'default' });
const files = Object.values(modules).sort((a, b) => a.work.localeCompare(b.work));

export interface LoadedFictionWork {
  title: string;
  aliases: string[];
  source: string;
  systems: readonly FictionSystem[];
  records: FictionSystemRecord[];
}

const bodyIds = new Set(files.flatMap((f) => f.bodies.map((b) => b.id)));

function worldsOf(file: FictionWorkFile, systemId: string): FictionWorld[] {
  return file.bodies
    .filter((b) => b.system === systemId)
    .sort((a, b) => (a.aAU ?? 0) - (b.aAU ?? 0))
    .map((b): FictionWorld => {
      const parent = b.parent && bodyIds.has(b.parent) && b.parent !== b.id ? b.parent : undefined;
      const world = [
        b.id, b.name, b.zh, b.note ?? '', b.color, parent, b.realBodyId, b.kind,
      ];
      return world as unknown as FictionWorld;
    });
}

export const FICTION_WORKS: LoadedFictionWork[] = files.map((file) => ({
  title: file.work,
  aliases: file.aliases ?? [],
  source: file.source ?? '',
  records: file.systems,
  systems: file.systems.map((s) => ([
    s.id, s.name, s.zh, s.note ?? '', worldsOf(file, s.id),
    s.sky, s.realHost,
  ] as unknown as FictionSystem)),
}));

export const FICTION_SYSTEM_RECORDS: (FictionSystemRecord & { work: string })[] = files.flatMap((f) =>
  f.systems.map((s) => ({ ...s, work: f.work })));

export const FICTION_BODY_RECORDS: (FictionBodyRecord & { work: string })[] = files.flatMap((f) =>
  f.bodies.map((b) => ({ ...b, work: f.work })));

export const FICTION_WORLD_CALIBRATIONS: Record<string, unknown> = Object.assign({}, ...files.map((f) => f.calibrations ?? {}));
export const FICTION_STAR_CALIBRATIONS: Record<string, unknown> = Object.assign({}, ...files.map((f) => f.starCalibrations ?? {}));
