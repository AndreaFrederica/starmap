import type { CelestialBody, HygStarRaw } from '@/types/astronomy';
import { estimateStellarMassSolar } from '@/data/stellarParameters';
import { MULTIPLE_STAR_NAMES } from '@/data/multipleStars';
import { bvToHexColor } from '@/physics/format';

export type HygTuple = [
  number, string, string, string, string, string,
  number, number, number, number, number, number, number, number, number, number,
];

export interface HygCatalogFile {
  format?: string;
  aliases?: Record<number, string[]>;
  stars: Array<HygTuple | HygStarRaw>;
}

export function parseHygCatalog(json: HygCatalogFile): CelestialBody[] {
  const realHyg: CelestialBody[] = [];
  if (json.format === 'tuple') {
    for (const t of json.stars as HygTuple[]) {
      if (t[0] === 0) continue; // Sun is in solarBodies
      const massSolar = estimateStellarMassSolar(t[5], t[11]);
      realHyg.push({
        id: `hyg-${t[0]}`,
        name: t[1],
        zh: MULTIPLE_STAR_NAMES[`hyg-${t[0]}`] ?? (t[2] || t[1]),
        aliases: MULTIPLE_STAR_NAMES[`hyg-${t[0]}`] ? [t[2], ...(json.aliases?.[t[0]] ?? [])] : json.aliases?.[t[0]],
        category: t[9] <= 55 ? 'nearby_star' : 'bright_star',
        note: t[3] || undefined,
        con: t[4] || undefined,
        spect: t[5] || undefined,
        massSolar,
        massKg: massSolar * 1.98847e30,
        massSource: 'spectral-estimate',
        posLy: [t[6], t[7], t[8]],
        velKmS: [t[12], t[13], t[14]],
        distLy: t[9],
        mag: t[10],
        ci: t[11],
        color: bvToHexColor(t[11]),
        featured: t[15] === 1,
      });
    }
    return realHyg;
  }
  for (const s of json.stars as HygStarRaw[]) {
    if (s.id === 'hyg-0') continue;
    const massSolar = estimateStellarMassSolar(s.spect, s.ci);
    realHyg.push({
      id: s.id, name: s.name, zh: s.zh || s.name,
      category: s.dist <= 55 ? 'nearby_star' : 'bright_star',
      note: s.note, posLy: [s.x, s.y, s.z], velKmS: [s.vx, s.vy, s.vz],
      distLy: s.dist, mag: s.mag, spect: s.spect, massSolar,
      massKg: massSolar * 1.98847e30, massSource: 'spectral-estimate',
      ci: s.ci, color: bvToHexColor(s.ci), con: s.con, featured: s.featured,
    });
  }
  return realHyg;
}


