import { raDecDistToIcrs } from '@/data/solarSystem';
import type { CelestialBody } from '@/types/astronomy';

const heritageCredit = 'NASA, ESA and the Hubble Heritage Team (STScI/AURA)';
const catalogUrl = 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog';
type MessierMetadata = NonNullable<CelestialBody['messier']>;

const entries: Record<string, [number: number, ngc: string, type: string, displayWidthLy: number, credit: string]> = {
  'crab-nebula': [1, '1952', '超新星遗迹', 12, 'NASA, ESA, J. Hester and A. Loll (Arizona State University)'],
  'lagoon-nebula': [8, '6523', '发射星云', 60, 'NASA, ESA, M. Mutchler (STScI); Processing: Gladys Kober (NASA/Catholic University of America)'],
  'm13-hercules': [13, '6205', '球状星团', 125, 'ESA/Hubble and NASA'],
  'eagle-nebula': [16, '6611', '星团与发射星云', 50, heritageCredit],
  'dumbbell-nebula': [27, '6853', '行星状星云', 3, heritageCredit],
  andromeda: [31, '224', '螺旋星系', 180_000, 'NASA, ESA, Benjamin F. Williams and Zhuo Chen (UWashington), L. Clifton Johnson (Northwestern); Image Processing: Joseph DePasquale (STScI)'],
  'orion-nebula': [42, '1976', '发射星云', 24, 'NASA, ESA, M. Robberto (STScI/ESA) and the Hubble Space Telescope Orion Treasury Project Team'],
  'whirlpool-m51': [51, '5194', '相互作用星系', 110_000, 'NASA, ESA, S. Beckwith (STScI) and the Hubble Heritage Team (STScI/AURA)'],
  'ring-nebula': [57, '6720', '行星状星云', 2, 'NASA, ESA and the Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration'],
  'bodes-galaxy': [81, '3031', '螺旋星系', 90_000, heritageCredit],
};

export function withMessierMetadata(body: CelestialBody): CelestialBody {
  const entry = entries[body.id];
  if (!entry) return body;
  const [number, ngc, type, displayWidthLy, credit] = entry;
  const messier: MessierMetadata = {
    number,
    type,
    imageUrl: `/textures/messier/m${number}.webp`,
    sourceUrl: `${catalogUrl}/messier-${number}/`,
    credit,
    displayWidthLy,
  };
  return { ...body, aliases: [...(body.aliases ?? []), `M${number}`, `Messier ${number}`, `NGC ${ngc}`], messier };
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
    id: 'bodes-galaxy', zh: '波德星系', name: "Bode’s Galaxy (M81)", category: 'local_group',
    distLy: 11_600_000, posLy: raDecDistToIcrs(148.88821, 69.06531, 11_600_000), con: 'UMa', color: '#a5b4fc',
    note: '大熊座方向的螺旋星系，是 M81 星系群的主要成员。',
  },
];
