import type { CelestialBody } from '@/types/astronomy';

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
  stars: CelestialBody[];
}

interface SearchEntry {
  body: CelestialBody;
  names: string[];
  context: string;
}

export interface BodyCatalog extends BodyGroups {
  bodies: CelestialBody[];
  byId: ReadonlyMap<string, CelestialBody>;
  search: (query: string) => CelestialBody[];
}

export function createBodyCatalog(groups: BodyGroups): BodyCatalog {
  const bodies = [...groups.solarBodies, ...groups.exoplanets, ...groups.deepSpaceBodies, ...groups.stars];
  const byId = new Map(bodies.map((body) => [body.id, body]));
  let searchEntries: SearchEntry[] | undefined;

  function search(query: string): CelestialBody[] {
    if (!query.trim()) return bodies.filter((body) => body.featured).slice(0, 12);
    const compact = normalizeSearch(query);
    if (!compact) return [];
    searchEntries ??= bodies.map((body) => {
      const host = body.orbit && byId.get(body.orbit.parentId);
      return {
        body,
        names: [body.id, body.name, body.zh, ...(body.aliases ?? [])].map(normalizeSearch),
        context: normalizeSearch([
          body.note, body.con, host?.name, host?.zh, ...(host?.aliases ?? []),
        ].join(' ')),
      };
    });

    const terms = query.normalize('NFKC').split(/\s+/u).map(normalizeSearch).filter(Boolean);
    const matches: Array<{ body: CelestialBody; rank: number }> = [];
    for (const { body, names, context } of searchEntries) {
      if (names.includes(compact)) matches.push({ body, rank: 0 });
      else if (names.some((name) => name.startsWith(compact))) matches.push({ body, rank: 1 });
      else if (names.some((name) => name.includes(compact))) matches.push({ body, rank: 2 });
      else if (terms.every((term) => names.some((name) => name.includes(term)))) {
        matches.push({ body, rank: 3 });
      } else if (terms.every((term) => context.includes(term) || names.some((name) => name.includes(term)))) {
        matches.push({ body, rank: 4 });
      }
    }
    return matches
      .sort((a, b) => a.rank - b.rank || Number(Boolean(b.body.featured)) - Number(Boolean(a.body.featured)) || a.body.distLy - b.body.distLy)
      .slice(0, 16)
      .map(({ body }) => body);
  }

  return { ...groups, bodies, byId, search };
}
