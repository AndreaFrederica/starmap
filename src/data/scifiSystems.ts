import { raDecDistToIcrs } from '@/data/solarSystem';
import type { ExoplanetSeed } from '@/data/exoplanets';
import type { CelestialBody } from '@/types/astronomy';
import { FICTION_WORKS } from '@/data/fictionCatalog';

type Landmark = Pick<CelestialBody, 'id' | 'name' | 'zh' | 'note' | 'color' | 'spect' | 'aliases' | 'fiction'> & {
  sky: [raDeg: number, decDeg: number, distanceLy: number];
};

function landmark(seed: Landmark, category: 'exoplanet_host' | 'scifi_galaxy'): CelestialBody {
  const { sky, ...body } = seed;
  return {
    ...body,
    category,
    posLy: raDecDistToIcrs(...sky),
    distLy: sky[2],
    note: `${body.note}。相对太阳的位置为星图示意。`,
  };
}

const galaxies: Landmark[] = [
  {
    id: 'star-wars-galaxy',
    name: 'Star Wars Galaxy',
    zh: '遥远银河（《星球大战》）',
    note: '包含科洛桑、纳布与塔图因的虚构银河',
    sky: [290, 28, 4_200_000],
    color: '#c4b5fd',
  },
  {
    id: 'stargate-pegasus',
    name: 'Pegasus Galaxy (Stargate Atlantis)',
    zh: '飞马座星系（《星际之门：亚特兰蒂斯》）',
    note: '远征队通过星门前往的虚构星系，包含兰蒂亚和萨泰达',
    sky: [342, 15, 3_400_000],
    color: '#67e8f9',
  },
];

const stars: Landmark[] = [
  {
    id: 'tatoo-sw',
    name: 'Tatoo System (Star Wars)',
    zh: '塔图星系（《星球大战》）',
    note: '塔图因所在的双星系统，地图以系统中心作为轨道参考点',
    sky: [290.34, 27.92, 4_227_000],
    color: '#ffd59a',
    spect: 'G',
  },
  {
    id: 'coruscant-system-sw',
    name: 'Coruscant System (Star Wars)',
    zh: '科洛桑星系（《星球大战》）',
    note: '银河核心世界中的政治中心',
    sky: [290.08, 28.06, 4_198_000],
    color: '#fff0b8',
    spect: 'G',
  },
  {
    id: 'naboo-system-sw',
    name: 'Naboo System (Star Wars)',
    zh: '纳布星系（《星球大战》）',
    note: '银河中环查梅尔星区的恒星系统',
    sky: [289.8, 27.77, 4_213_000],
    color: '#ffe0a3',
    spect: 'G',
  },
  {
    id: 'lantea-system-sg',
    name: 'Lantea System (Stargate Atlantis)',
    zh: '兰蒂亚星系（《星际之门：亚特兰蒂斯》）',
    note: '飞马座星系内亚特兰蒂斯最初所在的行星系统',
    sky: [342.15, 14.97, 3_405_000],
    color: '#ffe6b8',
    spect: 'G',
  },
  {
    id: 'sateda-system-sg',
    name: 'Sateda System (Stargate Atlantis)',
    zh: '萨泰达星系（《星际之门：亚特兰蒂斯》）',
    note: '飞马座星系中萨泰达文明的故乡',
    sky: [341.75, 15.18, 3_391_000],
    color: '#ffcc93',
    spect: 'K',
  },
  {
    id: 'trantor-system-foundation',
    name: 'Trantor System (Foundation)',
    zh: '川陀星系（《基地》）',
    note: '银河帝国首都川陀所在的星系',
    sky: [269, -24, 25_500],
    color: '#fff2b7',
    spect: 'G',
  },
  {
    id: 'terminus-system-foundation',
    name: 'Terminus System (Foundation)',
    zh: '端点星系（《基地》）',
    note: '位于银河边缘的第一基地所在地',
    sky: [77, 37, 44_000],
    color: '#ffc58f',
    spect: 'K',
  },
  {
    id: 'trebia-me',
    name: 'Trebia (Mass Effect)',
    zh: '特雷比亚星系（《质量效应》）',
    note: '位于 Apien Crest 星区，包含突锐母星帕勒文',
    sky: [123, 18, 14_200],
    color: '#fff0b5',
    spect: 'G',
  },
  {
    id: 'lusarn-me',
    name: 'Lusarn (Mass Effect)',
    zh: '卢萨恩星系（《质量效应》）',
    note: '阿莎丽母星瑟西亚所在的雅典娜星云恒星系统',
    sky: [315, 8, 11_300],
    color: '#d6e9ff',
    spect: 'F',
  },
  {
    id: 'klingon-system-st',
    name: "Qo'noS System (Star Trek)",
    zh: '克罗诺斯星系（《星际迷航》）',
    note: '克林贡帝国的母星所在星系',
    sky: [247, -16, 118],
    color: '#ffd89f',
    spect: 'K',
  },
  {
    id: 'romulus-system-st',
    name: 'Romulus System (Star Trek)',
    zh: '罗穆卢斯星系（《星际迷航》）',
    note: '以 2387 年灾难之前的设定展示罗穆卢斯和雷穆斯',
    sky: [239, 7, 162],
    color: '#ffe1a1',
    spect: 'G',
  },
  {
    id: 'bajor-system-st',
    name: 'Bajor System (Star Trek)',
    zh: '贝久星系（《星际迷航：深空九号》）',
    note: '贝久人母星与贝久虫洞所在的星系',
    sky: [225, 22, 145],
    color: '#ffe9bf',
    spect: 'G',
  },
  {
    id: 'ilus-system-expanse',
    name: 'Ilus System (The Expanse)',
    zh: '伊鲁斯星系（《苍穹浩瀚》）',
    note: '经由环门可到达的新世界之一，包含伊鲁斯，又称新特拉',
    sky: [104, -21, 1_780],
    color: '#fae3bb',
    spect: 'G',
  },
  {
    id: 'urs-system-halo',
    name: 'Urs System (Halo)',
    zh: '乌尔斯星系（《光环》）',
    note: '桑赫利母星桑赫利奥斯所在的多星系统，地图取系统中心',
    sky: [157, -19, 820],
    color: '#ffd7a8',
    spect: 'G',
  },
  {
    id: 'sun-outer-wilds',
    name: 'Timber Hearth System (Outer Wilds)',
    zh: '木炉星系（《星际拓荒》）',
    note: '木炉星与探险家出发的微缩行星系统',
    sky: [54, 22, 39],
    color: '#ffc061',
    spect: 'G',
  },
];

const fictionSystems = FICTION_WORKS.flatMap(({ title, source, aliases, systems }) =>
  systems.map(([id, name, zh, note, worlds, sky, realHost], index) => {
    let hash = 0;
    for (const letter of id) hash = (Math.imul(hash, 31) + letter.charCodeAt(0)) >>> 0;
    const fictionalSky: Landmark['sky'] = title === '星球大战'
      ? [290 + 3 * Math.cos(index * 2.4), 28 + 3 * Math.sin(index * 2.4), 4_200_000 + (index - 12) * 2200]
      : [hash % 36000 / 100, (hash >>> 8) % 140 - 70, 50 + (hash >>> 15) % 1200];
    const system: Landmark = {
      id, name, zh, note, color: '#ffd8a6',
      sky: sky ? [...sky] : fictionalSky,
      aliases: [`${title} ${name}`, `${title} ${zh}`, ...aliases.map((alias) => `${alias} ${name}`)],
      fiction: { work: title, source: realHost?.source ?? source, kind: 'system' },
    };
    return { system, worlds, title, source: realHost?.source ?? source, aliases, realHost };
  }),
);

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

export const FICTION_REFERENCES: FictionReference[] = fictionSystems.flatMap(({ system, worlds, title, source, realHost }) => {
  const references: FictionReference[] = [];
  if (realHost) {
    references.push({ id: system.id, bodyId: realHost.id, name: system.name, zh: system.zh,
      note: system.note!, work: title, source, kind: 'system' });
  }
  for (const [id, name, zh, note, , , realBodyId] of worlds) {
    if (realBodyId) references.push({ id, bodyId: realBodyId, name, zh, note, work: title, source, kind: 'world' });
  }
  return references;
});

const legacyWorks: Readonly<Record<string, string>> = {
  'tatoo-sw': '星球大战', 'coruscant-system-sw': '星球大战', 'naboo-system-sw': '星球大战',
  'trantor-system-foundation': '基地', 'terminus-system-foundation': '基地',
  'trebia-me': '质量效应', 'lusarn-me': '质量效应',
  'klingon-system-st': '星际迷航', 'romulus-system-st': '星际迷航', 'bajor-system-st': '星际迷航',
  'ilus-system-expanse': '苍穹浩瀚', 'urs-system-halo': '光环',
  'lantea-system-sg': '星际之门：亚特兰蒂斯', 'sateda-system-sg': '星际之门：亚特兰蒂斯',
  'sun-outer-wilds': '星际拓荒',
};

export const SCIFI_LANDMARKS = [
  ...galaxies.map((seed) => landmark(seed, 'scifi_galaxy')),
  ...stars.map((seed) => {
    const work = legacyWorks[seed.id];
    if (work) {
      const source = FICTION_WORKS.find(({ title }) => title === work)?.source ??
        (work === '星际拓荒' ? 'https://www.mobiusdigitalgames.com/outer-wilds.html' : 'https://www.mgm.com/television/stargate-atlantis');
      return landmark({ ...seed, fiction: { work, source, kind: 'system' } }, 'exoplanet_host');
    }
    return landmark(seed, 'exoplanet_host');
  }),
  ...fictionSystems.flatMap(({ system, realHost }) => realHost ? [] : [landmark(system, 'exoplanet_host')]),
];

type World = Pick<ExoplanetSeed, 'id' | 'name' | 'zh' | 'hostMatch' | 'color' | 'note' | 'aliases' | 'fiction'> & {
  aAU: number;
  radiusKm?: number;
  centralMassSolar?: number;
};

const worlds: World[] = [
  {
    id: 'coruscant-sw',
    name: 'Coruscant (Star Wars)',
    zh: '科洛桑（《星球大战》）',
    hostMatch: 'coruscant-system-sw',
    color: '#97a7c4',
    note: '用城市覆盖地表的银河首都',
    aAU: 1.04,
  },
  {
    id: 'naboo-sw',
    name: 'Naboo (Star Wars)',
    zh: '纳布（《星球大战》）',
    hostMatch: 'naboo-system-sw',
    color: '#60a879',
    note: '拥有草原、沼泽与冈根水下城市的世界',
    aAU: 1.28,
  },
  {
    id: 'lantea-sg',
    name: 'Lantea (Stargate Atlantis)',
    zh: '兰蒂亚（《星际之门：亚特兰蒂斯》）',
    hostMatch: 'lantea-system-sg',
    color: '#437ac2',
    note: '远征队初抵飞马座星系时，亚特兰蒂斯沉在这颗行星的海底',
    aAU: 1.12,
  },
  {
    id: 'sateda-sg',
    name: 'Sateda (Stargate Atlantis)',
    zh: '萨泰达（《星际之门：亚特兰蒂斯》）',
    hostMatch: 'sateda-system-sg',
    color: '#aa9174',
    note: '罗农·德克斯的故乡，城市遭到幽灵族摧毁',
    aAU: 0.84,
  },
  {
    id: 'trantor-foundation',
    name: 'Trantor (Foundation)',
    zh: '川陀（《基地》）',
    hostMatch: 'trantor-system-foundation',
    color: '#8798b4',
    note: '被城市覆盖的银河帝国首都',
    aAU: 1.05,
  },
  {
    id: 'terminus-foundation',
    name: 'Terminus (Foundation)',
    zh: '端点星（《基地》）',
    hostMatch: 'terminus-system-foundation',
    color: '#8499bd',
    note: '资源稀少的银河边缘世界，哈里·谢顿在此安排第一基地',
    aAU: 0.88,
  },
  {
    id: 'palaven-me',
    name: 'Palaven (Mass Effect)',
    zh: '帕勒文（《质量效应》）',
    hostMatch: 'trebia-me',
    color: '#b3a28a',
    note: '突锐母星，磁场较弱，地表辐射较强',
    aAU: 1.02,
  },
  {
    id: 'thessia-me',
    name: 'Thessia (Mass Effect)',
    zh: '瑟西亚（《质量效应》）',
    hostMatch: 'lusarn-me',
    color: '#6ca5d9',
    note: '阿莎丽母星，拥有丰富的零号元素',
    aAU: 1.4,
  },
  {
    id: 'qonos-st',
    name: "Qo'noS (Star Trek)",
    zh: '克罗诺斯（《星际迷航》）',
    hostMatch: 'klingon-system-st',
    color: '#97825d',
    note: '克林贡帝国的母星，第一城是帝国政治中心',
    aAU: 0.93,
  },
  {
    id: 'romulus-st',
    name: 'Romulus (Star Trek)',
    zh: '罗穆卢斯（《星际迷航》）',
    hostMatch: 'romulus-system-st',
    color: '#6faa99',
    note: '灾难前的罗慕伦星际帝国首都',
    aAU: 1.13,
  },
  {
    id: 'remus-st',
    name: 'Remus (Star Trek)',
    zh: '雷穆斯（《星际迷航》）',
    hostMatch: 'romulus-system-st',
    color: '#7e7588',
    note: '罗穆卢斯的邻近行星，雷曼人的故乡',
    aAU: 0.58,
  },
  {
    id: 'bajor-st',
    name: 'Bajor (Star Trek: Deep Space Nine)',
    zh: '贝久（《星际迷航：深空九号》）',
    hostMatch: 'bajor-system-st',
    color: '#70a49a',
    note: '贝久人的母星，深空九号在贝久虫洞附近驻守',
    aAU: 1.23,
  },
  {
    id: 'ilus-expanse',
    name: 'Ilus / New Terra (The Expanse)',
    zh: '伊鲁斯 / 新特拉（《苍穹浩瀚》）',
    hostMatch: 'ilus-system-expanse',
    color: '#a99470',
    note: '贝尔特移民与地球企业争夺的世界，留有环门建造者的遗迹',
    aAU: 1.07,
  },
  {
    id: 'sanghelios-halo',
    name: 'Sanghelios (Halo)',
    zh: '桑赫利奥斯（《光环》）',
    hostMatch: 'urs-system-halo',
    color: '#bf7771',
    note: '桑赫利人的母星，拥有红色的岩石地貌',
    aAU: 1.39,
  },
  {
    id: 'timber-hearth-ow',
    name: 'Timber Hearth (Outer Wilds)',
    zh: '木炉星（《星际拓荒》）',
    hostMatch: 'sun-outer-wilds',
    color: '#70a270',
    note: '哈斯人的故乡与玩家旅程的起点',
    aAU: 0.062,
    radiusKm: 250,
    centralMassSolar: 0.1,
  },
  {
    id: 'attlerock-ow',
    name: 'The Attlerock (Outer Wilds)',
    zh: '废石（《星际拓荒》）',
    hostMatch: 'timber-hearth-ow',
    color: '#aaa4a0',
    note: '木炉星的卫星，艾斯克的观测哨所在地',
    aAU: 0.00087,
    radiusKm: 80,
    centralMassSolar: 1.8e-10,
  },
  {
    id: 'brittle-hollow-ow',
    name: 'Brittle Hollow (Outer Wilds)',
    zh: '碎空星（《星际拓荒》）',
    hostMatch: 'sun-outer-wilds',
    color: '#779cb1',
    note: '内部有黑洞，地壳会逐块崩落的世界',
    aAU: 0.091,
    radiusKm: 300,
    centralMassSolar: 0.1,
  },
  {
    id: 'giants-deep-ow',
    name: "Giant's Deep (Outer Wilds)",
    zh: '深巨星（《星际拓荒》）',
    hostMatch: 'sun-outer-wilds',
    color: '#69a37b',
    note: '旋风能将岛屿抛上太空的海洋行星',
    aAU: 0.115,
    radiusKm: 500,
    centralMassSolar: 0.1,
  },
];

const addedWorlds: World[] = fictionSystems.flatMap(({ system, worlds, title, source, aliases, realHost }) => {
  let planetIndex = 0;
  const moonIndices = new Map<string, number>();
  return worlds.flatMap(([id, name, zh, note, color = '#92a8ba', parentId, realBodyId]) => {
    if (realBodyId) return [];
    const moonIndex = parentId ? (moonIndices.get(parentId) ?? 0) : 0;
    if (parentId) moonIndices.set(parentId, moonIndex + 1);
    return [{
      id, name, zh, note, color, hostMatch: parentId ?? realHost?.id ?? system.id,
      aAU: parentId ? 0.002 + 0.002 * moonIndex : 0.75 + 0.55 * planetIndex++,
      ...(parentId && { radiusKm: 2200, centralMassSolar: 0.000003 }),
      aliases: [`${title} ${zh}`, ...aliases.map((alias) => `${alias} ${name}`)],
      fiction: { work: title, source, kind: 'world' },
    }];
  });
});

export const SCIFI_PLANET_SEEDS: ExoplanetSeed[] = [...worlds, ...addedWorlds].map((world, index) => {
  const { aAU, radiusKm = 6300, centralMassSolar = 1, ...body } = world;
  return {
    ...body,
    category: 'scifi_planet',
    note: `${body.note}。轨道和物理参数为星图示意。`,
    orbit: {
      aAU,
      e: 0.02,
      iDeg: 2,
      omegaNodeDeg: 20,
      argPeriDeg: 30,
      meanAnomalyJ2000Deg: (index * 137.5) % 360,
      periodYears: Math.sqrt(aAU ** 3 / centralMassSolar),
      radiusKm,
      muKm3S2: 398_600 * (radiusKm / 6371) ** 3,
      parkingAltKm: radiusKm * 0.04,
    },
  };
});
