import { raDecDistToIcrs } from '@/data/solarSystem';
import type { ExoplanetSeed } from '@/data/exoplanets';
import type { CelestialBody } from '@/types/astronomy';
import { FICTION_WORKS } from '@/data/fictionCatalog';
import {
  FICTION_BODY_RECORDS, FICTION_STAR_CALIBRATIONS, FICTION_SYSTEM_RECORDS,
  type FictionBodyRecord, type FictionSystemRecord,
} from '@/data/fictionData';
import { estimateStellarMassSolar } from '@/data/stellarParameters';

type Landmark = Pick<CelestialBody, 'id' | 'name' | 'zh' | 'note' | 'color' | 'spect' | 'aliases' | 'fiction' | 'massSolar' | 'massKg' | 'massSource' | 'radiusKm' | 'muKm3S2'> & {
  sky: [raDeg: number, decDeg: number, distanceLy: number];
};

const galaxies: Landmark[] = [
  {
    id: 'star-wars-galaxy', name: 'Star Wars Galaxy', zh: '遥远银河（《星球大战》）',
    note: '包含科洛桑、纳布与塔图因的虚构银河', sky: [290, 28, 4_200_000], color: '#c4b5fd',
  },
  {
    id: 'stargate-pegasus', name: 'Pegasus Galaxy (Stargate Atlantis)', zh: '飞马座星系（《星际之门：亚特兰蒂斯》）',
    note: '远征队通过星门前往的虚构星系，包含兰蒂亚和萨泰达', sky: [342, 15, 3_400_000], color: '#67e8f9',
  },
];

function landmark(seed: Landmark, category: 'exoplanet_host' | 'scifi_galaxy'): CelestialBody {
  const { sky, ...body } = seed;
  const calibration = FICTION_STAR_CALIBRATIONS[body.id] as { massSolar?: number; radiusKm?: number; spect?: string } | undefined;
  const massSolar = calibration?.massSolar ?? body.massSolar ?? estimateStellarMassSolar(calibration?.spect ?? body.spect);
  const radiusKm = calibration?.radiusKm ?? body.radiusKm ?? 696_340 * massSolar ** 0.8;
  return {
    ...body,
    ...(calibration?.spect && { spect: calibration.spect }),
    radiusKm,
    fictionParameters: [{
      parameter: '主星质量与半径', level: 'estimate' as const, source: body.fiction?.source ?? '',
      detail: '作品设定或光谱型经验值；无实测质量时用主序星关系估计半径。',
    }],
    category,
    kind: 'star',
    massSolar,
    massKg: massSolar * 1.98847e30,
    massSource: 'fictional-parameter',
    posLy: raDecDistToIcrs(...sky),
    distLy: sky[2],
    note: `${body.note}。相对太阳的位置为星图示意。`,
  };
}

function systemSky(record: FictionSystemRecord): [number, number, number] {
  if (record.sky) return record.sky;
  if (record.posLy) {
    const [x, y, z] = record.posLy;
    const d = Math.hypot(x, y, z);
    return [(Math.atan2(y, x) * 180 / Math.PI + 360) % 360, Math.asin(z / d) * 180 / Math.PI, d];
  }
  return [0, 0, 1000];
}

export const SCIFI_LANDMARKS: CelestialBody[] = [
  ...galaxies.map((seed) => landmark(seed, 'scifi_galaxy')),
  ...FICTION_SYSTEM_RECORDS.filter((record) => !record.realHost).map((record) => {
    const body = landmark({
      id: record.id, name: record.name, zh: record.zh, note: record.note ?? '',
      color: record.color ?? '#ffd8a6', spect: record.spect, massSolar: record.massSolar,
      radiusKm: record.radiusKm, sky: systemSky(record),
      fiction: { work: record.work, source: FICTION_WORKS.find((w) => w.title === record.work)?.source ?? '', kind: 'system' },
    }, 'exoplanet_host');
    if (record.multiStar) {
      body.isBarycenter = true;
      body.radiusKm = 0;
      body.kind = 'object';
      body.note = `${record.name} 为多星系统，星图以共同质心作为系统锚点；各恒星分量绕该点运行。`;
    }
    return body;
  }),
];

export interface FictionReference {
  id: string;
  bodyId: string;
  name: string;
  zh: string;
  note: string;
  work: string;
  source: string;
  kind: 'system' | 'world';
}

export const FICTION_REFERENCES: FictionReference[] = [
  ...FICTION_SYSTEM_RECORDS.filter((record) => record.realHost).map((record): FictionReference => ({
    id: record.id, bodyId: record.realHost!.id, name: record.name, zh: record.zh,
    note: record.note ?? '', work: record.work,
    source: record.realHost!.source ?? FICTION_WORKS.find((w) => w.title === record.work)?.source ?? '',
    kind: 'system',
  })),
  ...FICTION_BODY_RECORDS.filter((body) => body.realBodyId).map((body): FictionReference => ({
    id: body.id, bodyId: body.realBodyId!, name: body.name, zh: body.zh,
    note: body.note ?? '', work: body.work,
    source: FICTION_WORKS.find((w) => w.title === body.work)?.source ?? '', kind: 'world',
  })),
];

const bodyById = new Map(FICTION_BODY_RECORDS.map((body) => [body.id, body]));
function depthOf(body: FictionBodyRecord): number {
  let depth = 0;
  let current = body;
  while (current.parent && bodyById.has(current.parent) && depth < 12) {
    depth++;
    current = bodyById.get(current.parent)!;
  }
  return depth;
}

const workSource = new Map(FICTION_WORKS.map((work) => [work.title, work.source]));

export const SCIFI_PLANET_SEEDS: ExoplanetSeed[] = [...FICTION_BODY_RECORDS]
  .filter((body) => !body.realBodyId)
  .sort((a, b) => depthOf(a) - depthOf(b))
  .map((body, index): ExoplanetSeed => {
    const radiusKm = body.radiusKm ?? 6300;
    const aAU = body.aAU ?? 1;
    const fiction = {
      work: body.work, source: workSource.get(body.work) ?? '', kind: 'world' as const,
    };
    return {
      id: body.id, name: body.name, zh: body.zh,
      ...(body.aliases && { aliases: body.aliases.map((alias) => (typeof alias === 'string' ? alias : alias.name)) }),
      hostMatch: body.parent ?? body.system,
      color: body.color ?? '#92a8ba',
      note: body.note ?? '',
      fiction,
      category: 'scifi_planet',
      ...(body.kind && { kind: body.kind }),
      ...(body.isBarycenter && { isBarycenter: true }),
      derivePeriodFromHost: false,
      orbit: {
        aAU: body.isBarycenter ? 0 : aAU,
        e: body.e ?? 0,
        iDeg: body.iDeg ?? 0,
        omegaNodeDeg: body.omegaNodeDeg ?? 20,
        argPeriDeg: body.argPeriDeg ?? 30,
        meanAnomalyJ2000Deg: body.meanAnomalyJ2000Deg ?? (index * 137.5) % 360,
        periodYears: body.periodYears ?? 1,
        radiusKm,
        muKm3S2: body.mu ?? 398_600 * (radiusKm / 6371) ** 3,
        parkingAltKm: body.parkingAltKm ?? radiusKm * 0.04,
        ...(body.fixed && { fixed: true }),
      },
    };
  });

