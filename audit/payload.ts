// Audit payload: runs the same builders the app uses (solar system + HYG stars +
// deep-space landmarks + sci-fi landmarks -> buildExoplanetBodies) so the audit
// reflects runtime values, not raw seeds.
import fs from 'node:fs';
import path from 'node:path';
import { SCIFI_LANDMARKS } from '@/data/scifiSystems';
import { EXOPLANET_SEEDS, buildExoplanetBodies } from '@/data/exoplanets';
import { FICTION_WORKS } from '@/data/fictionCatalog';
import { FICTION_WORLD_CALIBRATIONS, FICTION_STAR_CALIBRATIONS } from '@/data/fictionCalibration';
import { MULTIPLE_STAR_SYSTEMS } from '@/data/multipleStars';
import { createSolarSystemBodies, DEEP_SPACE_LANDMARKS } from '@/data/solarSystem';
import { estimateStellarMassSolar } from '@/data/stellarParameters';

const raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/data/stars-hyg.json'), 'utf8'));
const hygStars = raw.stars
  .filter((t: number[]) => `hyg-${t[0]}` !== 'hyg-0')
  .map((t: number[]) => {
    const massSolar = estimateStellarMassSolar(String(t[5]), t[11]);
    return {
      id: `hyg-${t[0]}`, name: t[1], zh: t[2] || t[1], con: t[4], spect: t[5],
      posLy: [t[6], t[7], t[8]], velKmS: [t[12], t[13], t[14]], distLy: t[9],
      massSolar, massKg: massSolar * 1.98847e30, massSource: 'spectral-estimate',
      ci: t[11], featured: t[15] === 1,
    };
  });

const solarBodies = createSolarSystemBodies(new Date('2026-12-12T00:00:00Z'));
const hostPool = [...solarBodies, ...hygStars, ...DEEP_SPACE_LANDMARKS, ...SCIFI_LANDMARKS];
const built = buildExoplanetBodies(hostPool as never, new Date('2026-12-12T00:00:00Z'));

const slim = (b: (typeof built)[number]) => ({
  id: b.id, name: b.name, zh: b.zh, aliases: b.aliases, category: b.category, kind: b.kind,
  host: b.orbit?.parentId, aAU: b.orbit?.aAU, radiusKm: b.orbit?.radiusKm, mu: b.orbit?.muKm3S2,
  e: b.orbit?.e, iDeg: b.orbit?.iDeg, periodYears: b.orbit?.periodYears, fixed: b.orbit?.fixed,
  omegaNodeDeg: b.orbit?.omegaNodeDeg, argPeriDeg: b.orbit?.argPeriDeg, meanAnomalyJ2000Deg: b.orbit?.meanAnomalyJ2000Deg,
  parkingAltKm: b.orbit?.parkingAltKm, note: b.note, isBarycenter: b.isBarycenter, fiction: b.fiction && { work: b.fiction.work, source: b.fiction.source, kind: b.fiction.kind },
  fictionParameters: b.fictionParameters, massSource: b.massSource, distLy: b.distLy, posLy: b.posLy,
});

export const payload = {
  works: FICTION_WORKS,
  landmarks: SCIFI_LANDMARKS.map(({ id, name, zh, fiction, massSolar, radiusKm, distLy, posLy }) => ({ id, name, zh, fiction, massSolar, radiusKm, distLy, posLy })),
  built: built.map(slim),
  exoplanetSeeds: EXOPLANET_SEEDS.map((s) => ({ id: s.id, name: s.name, hostMatch: s.hostMatch, category: s.category, fiction: s.fiction, orbit: s.orbit })),
  worldCalibrations: FICTION_WORLD_CALIBRATIONS,
  starCalibrations: FICTION_STAR_CALIBRATIONS,
  multipleStars: MULTIPLE_STAR_SYSTEMS,
  solarBodies: solarBodies.map(({ id, name, zh }) => ({ id, name, zh })),
  deepSpaceIds: DEEP_SPACE_LANDMARKS.map(({ id, name }) => ({ id, name })),
};


