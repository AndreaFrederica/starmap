import type { CelestialBody } from '@/types/astronomy';
import { FICTION_REFERENCES, type FictionReference } from '@/data/scifiSystems';
import { MULTIPLE_STAR_SYSTEMS } from '@/data/multipleStars';

const GREEK_LETTER_NAMES: Readonly<Record<string, string>> = {
  α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', ζ: 'zeta',
  η: 'eta', θ: 'theta', ι: 'iota', κ: 'kappa', λ: 'lambda', μ: 'mu',
  ν: 'nu', ξ: 'xi', ο: 'omicron', π: 'pi', ρ: 'rho', σ: 'sigma',
  τ: 'tau', υ: 'upsilon', φ: 'phi', χ: 'chi', ψ: 'psi', ω: 'omega',
};

function normalizeSearch(value: string): string {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[α-ω]/gu, (letter) => GREEK_LETTER_NAMES[letter] ?? letter)
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

interface BodyGroups {
  solarBodies: CelestialBody[];
  exoplanets: CelestialBody[];
  deepSpaceBodies: CelestialBody[];
  galaxies: CelestialBody[];
  stars: CelestialBody[];
}

interface SearchEntry {
  body: CelestialBody;
  names: string[];
  context: string;
}

interface MultipleStarSystem {
  name: string;
  members: CelestialBody[];
}

export interface BodyCatalog extends BodyGroups {
  bodies: CelestialBody[];
  byId: ReadonlyMap<string, CelestialBody>;
  fictionByBody: ReadonlyMap<string, FictionReference[]>;
  multipleStarSystems: ReadonlyMap<string, MultipleStarSystem>;
  search: (query: string) => CelestialBody[];
  query: (keyword: string, include: (body: CelestialBody) => boolean) => CelestialBody[];
}

export function createBodyCatalog(groups: BodyGroups): BodyCatalog {
  const bodies = [...groups.solarBodies, ...groups.exoplanets, ...groups.deepSpaceBodies, ...groups.stars, ...groups.galaxies];
  const byId = new Map(bodies.map((body) => [body.id, body]));
  const multipleStarSystems = new Map<string, MultipleStarSystem>();
  for (const definition of MULTIPLE_STAR_SYSTEMS) {
    const members = definition.members.map((id) => byId.get(id)).filter((body) => body !== undefined);
    if (members.length < 2) continue;
    const system = { name: definition.name, members };
    for (const member of members) multipleStarSystems.set(member.id, system);
  }
  const fictionByBody = new Map<string, FictionReference[]>();
  for (const entry of FICTION_REFERENCES) {
    const body = byId.get(entry.bodyId);
    if (!body) continue;
    byId.set(entry.id, body);
    const entries = fictionByBody.get(body.id);
    if (entries) entries.push(entry);
    else fictionByBody.set(body.id, [entry]);
  }
  let searchEntries: SearchEntry[] | undefined;

  function query(keyword: string, include: (body: CelestialBody) => boolean): CelestialBody[] {
    if (!keyword.trim()) return bodies.filter((body) => !body.isBarycenter && include(body));
    const compact = normalizeSearch(keyword);
    if (!compact) return [];
    searchEntries ??= bodies.map((body) => {
      const host = body.orbit && byId.get(body.orbit.parentId);
      const references = fictionByBody.get(body.id) ?? [];
      return {
        body,
        names: [body.id, body.name, body.zh, multipleStarSystems.get(body.id)?.name ?? '', ...(body.aliases ?? []),
          ...references.flatMap(({ id, name, zh }) => [id, name, zh])].map(normalizeSearch),
        context: normalizeSearch([
          body.note, body.con, body.fiction?.work, host?.name, host?.zh, ...(host?.aliases ?? []),
          ...references.flatMap(({ work, note }) => [work, note]),
        ].join(' ')),
      };
    });

    const terms = keyword.normalize('NFKC').split(/\s+/u).map(normalizeSearch).filter(Boolean);
    const matches: CelestialBody[][] = Array.from({ length: 5 }, () => []);
    for (const { body, names, context } of searchEntries) {
      if (body.isBarycenter || !include(body)) continue;
      if (names.includes(compact)) matches[0]!.push(body);
      else if (names.some((name) => name.startsWith(compact))) matches[1]!.push(body);
      else if (names.some((name) => name.includes(compact))) matches[2]!.push(body);
      else if (terms.every((term) => names.some((name) => name.includes(term)))) {
        matches[3]!.push(body);
      } else if (terms.every((term) => context.includes(term) || names.some((name) => name.includes(term)))) {
        matches[4]!.push(body);
      }
    }
    for (const bucket of matches) {
      bucket.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || a.distLy - b.distLy);
    }
    return matches.flat();
  }

  function search(keyword: string): CelestialBody[] {
    return keyword.trim() ? query(keyword, () => true).slice(0, 16) : bodies.filter((body) => body.featured).slice(0, 12);
  }

  return { ...groups, bodies, byId, fictionByBody, multipleStarSystems, search, query };
}
