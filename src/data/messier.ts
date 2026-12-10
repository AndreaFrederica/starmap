import { raDecDistToIcrs } from '@/data/solarSystem';
import { MESSIER_CATALOG } from '@/data/messierCatalog';
import { ANDROMEDA_DISK } from '@/data/galaxyDisks';
import type { CelestialBody } from '@/types/astronomy';

const heritageCredit = 'NASA, ESA and the Hubble Heritage Team (STScI/AURA)';
const catalogUrl = 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog';
type MessierMetadata = NonNullable<CelestialBody['messier']>;

const entries: Record<string, [type: string, displayWidthLy: number, credit: string]> = {
  'crab-nebula': ['超新星遗迹', 12, 'NASA, ESA, J. Hester and A. Loll (Arizona State University)'],
  'lagoon-nebula': ['发射星云', 60, 'NASA, ESA, M. Mutchler (STScI); Processing: Gladys Kober (NASA/Catholic University of America)'],
  'm13-hercules': ['球状星团', 125, 'ESA/Hubble and NASA'],
  'eagle-nebula': ['星团与发射星云', 50, heritageCredit],
  'dumbbell-nebula': ['行星状星云', 3, heritageCredit],
  andromeda: ['螺旋星系', ANDROMEDA_DISK.imageWidthLy, 'NASA, ESA, Benjamin F. Williams and Zhuo Chen (UWashington), L. Clifton Johnson (Northwestern); Image Processing: Joseph DePasquale (STScI)'],
  'orion-nebula': ['发射星云', 24, 'NASA, ESA, M. Robberto (STScI/ESA) and the Hubble Space Telescope Orion Treasury Project Team'],
  'whirlpool-m51': ['相互作用星系', 110_000, 'NASA, ESA, S. Beckwith (STScI) and the Hubble Heritage Team (STScI/AURA)'],
  'ring-nebula': ['行星状星云', 2, 'NASA, ESA and the Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration'],
  'm78-nebula': ['反射星云', 2.1, 'NASA, ESA, J. Muzerolle (Space Telescope Science Institute) and S. Megeath (University of Toledo)'],
  'bodes-galaxy': ['螺旋星系', 90_000, heritageCredit],
};

const existingIds: Record<number, string> = {
  1: 'crab-nebula', 8: 'lagoon-nebula', 13: 'm13-hercules', 16: 'eagle-nebula',
  27: 'dumbbell-nebula', 31: 'andromeda', 32: 'm32', 33: 'triangulum',
  42: 'orion-nebula', 45: 'pleiades', 51: 'whirlpool-m51', 57: 'ring-nebula',
  78: 'm78-nebula', 81: 'bodes-galaxy', 87: 'm87', 104: 'sombrero-m104', 110: 'm110',
};

const catalogById = new Map(MESSIER_CATALOG.map((row) => [existingIds[row[0]] ?? `messier-${row[0]}`, row]));

export function withMessierMetadata(body: CelestialBody): CelestialBody {
  const row = catalogById.get(body.id);
  if (!row) return body;
  const [number, designation, name, type] = row;
  const observation = entries[body.id];
  const messier: MessierMetadata = {
    number,
    type: observation?.[0] ?? type,
    ...(observation && {
      imageUrl: `/textures/messier/m${number}.webp`,
      sourceUrl: `${catalogUrl}/messier-${number}/`,
      credit: observation[2],
      displayWidthLy: observation[1],
    }),
  };
  const designations = designation ? designation.split(', ') : [];
  return {
    ...body,
    aliases: [...(body.aliases ?? []), `M${number}`, `Messier ${number}`, ...(name ? [name] : []), ...designations],
    messier,
  };
}

// J2000 positions from OpenNGC. Approximate distances from NASA's Hubble Messier Catalog.
export const NEW_MESSIER_BODIES: CelestialBody[] = [
  {
    id: 'lagoon-nebula', zh: '礁湖星云', name: 'Lagoon Nebula (M8)', category: 'nebula',
    distLy: 5200, posLy: raDecDistToIcrs(270.92196, -24.38017, 5200), con: 'Sgr', color: '#f9a8d4',
    note: '人马座的恒星形成区。哈勃影像呈现其中的发光气体和暗尘埃。',
  },
  {
    id: 'dumbbell-nebula', zh: '哑铃星云', name: 'Dumbbell Nebula (M27)', category: 'nebula',
    distLy: 1200, posLy: raDecDistToIcrs(299.90158, 22.72103, 1200), con: 'Vul', color: '#67e8f9',
    note: '狐狸座的行星状星云，由演化晚期恒星抛出的气体形成。哈勃影像展示局部细节。',
  },
  {
    id: 'ring-nebula', zh: '环状星云', name: 'Ring Nebula (M57)', category: 'nebula',
    distLy: 2000, posLy: raDecDistToIcrs(283.39587, 33.02858, 2000), con: 'Lyr', color: '#60a5fa',
    note: '天琴座的行星状星云，中央恒星遗骸的辐射照亮周围的气体。',
  },
  {
    id: 'm78-nebula', zh: 'M78 反射星云', name: 'Messier 78', category: 'nebula',
    distLy: 1600, posLy: raDecDistToIcrs(86.69092, 0.07931, 1600), con: 'Ori', color: '#93c5fd',
    note: '猎户座的反射星云（NGC 2068）。年轻恒星的光被周围的尘埃散射，哈勃影像展示了其中的一小部分。',
  },
  {
    id: 'bodes-galaxy', zh: '波德星系', name: "Bode’s Galaxy (M81)", category: 'local_group',
    distLy: 11_600_000, posLy: raDecDistToIcrs(148.88821, 69.06531, 11_600_000), con: 'UMa', color: '#a5b4fc',
    note: '大熊座方向的螺旋星系，是 M81 星系群的主要成员。',
  },
  ...MESSIER_CATALOG.flatMap(([number, designation, name, type, ra, dec, distance, constellation]): CelestialBody[] => {
    if (existingIds[number]) return [];
    return [{
      id: `messier-${number}`,
      name: name || `Messier ${number}`,
      zh: `M${number}${designation ? ` · ${designation}` : ''}`,
      category: type === '星系' ? 'galaxy' : type.includes('星团') || number === 24 || number === 73 || number === 40 ? 'star_cluster' : 'nebula',
      posLy: raDecDistToIcrs(ra, dec, distance),
      distLy: distance,
      con: constellation,
      color: type === '星系' ? '#a5b4fc' : '#93c5fd',
      note: number === 102 ? '采用常见的 M102 识别方案，将其定位为纺锤星系 NGC 5866。' : type,
    }];
  }),
];
