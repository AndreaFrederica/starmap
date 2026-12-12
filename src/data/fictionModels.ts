import type { CelestialBody } from '@/types/astronomy';

const stellarisSource = 'https://stellaris.paradoxwikis.com/Unique_systems';
const interstellarSource = 'https://www.interstellarmovie.net/';

/** Legacy labels for deep-space landmarks that are not part of a fiction work JSON. */
export function legacyFiction(id: string, kind: 'system' | 'world'): CelestialBody['fiction'] {
  if (id === 'gargantua' || ['miller-planet', 'mann-planet', 'edmunds-planet'].includes(id)) {
    return { work: '星际穿越', source: interstellarSource, kind };
  }
  if (id.startsWith('l-cluster-') || id.startsWith('l-') || id.startsWith('deneb-') ||
      id.endsWith('-stellaris') || ['cybrex-alpha', 'cybrex-ring-a', 'terminal-egress', 'dyson-sphere-sys'].includes(id)) {
    return { work: '群星', source: stellarisSource, kind };
  }
}
