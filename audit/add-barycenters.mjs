import fs from 'node:fs';

const BARY = {
  'star-wars.json': {
    system: 'tatoo-sw', barycenter: 'tatoo-barycenter-sw', zh: '塔图双星质心',
    deleteBodies: ['tatoo-i-sw'],
    companions: ['tatoo-ii-sw'],
    planets: ['tatooine-sw', 'maldo-kreis-sw'],
  },
  'star-wars.json:endor': {
    system: 'endor-sw-system', barycenter: 'endor-barycenter-sw', zh: '恩多双星质心',
    deleteBodies: [],
    companions: ['endor-ii-sw'],
    planets: ['endor-sw-world'],
  },
  'star-wars.json:moncala': {
    system: 'mon-cala-sw-system', barycenter: 'mon-cala-barycenter-sw', zh: '蒙卡拉双星质心',
    deleteBodies: [],
    companions: ['mon-cala-sw-second-star'],
    planets: ['mon-cala-sw-world'],
  },
  'halo.json': {
    system: 'urs-system-halo', barycenter: 'urs-barycenter-halo', zh: '乌尔斯三合星质心',
    deleteBodies: [],
    companions: ['fied-halo', 'joori-halo'],
    planets: ['sanghelios-halo'],
  },
  'star-trek.json': {
    system: 'romulus-system-st', barycenter: 'romulus-barycenter-st', zh: '罗穆卢斯双星质心',
    deleteBodies: [],
    companions: ['romulus-companion-st'],
    planets: ['romulus-st', 'remus-st'],
  },
  'halo.json:sigma': {
    system: 'sigma-octanus-halo', barycenter: 'sigma-octanus-barycenter-halo', zh: '西格玛·奥克塔努斯双星质心',
    deleteBodies: [],
    companions: ['sigma-octanus-companion-halo'],
    planets: ['sigma-octanus-iv-halo', 'sigma-octanus-halo-unnamed-planet-1', 'sigma-octanus-halo-unnamed-planet-2', 'sigma-octanus-halo-unnamed-planet-3'],
  },
};

const extraStars = {
  'romulus-companion-st': { system: 'romulus-system-st', name: 'Romulus Companion', zh: '罗穆卢斯伴星', spect: 'M', aAU: 0.11, radiusKm: 250000, color: '#ff9d7a' },
  'sigma-octanus-companion-halo': { system: 'sigma-octanus-halo', name: 'Sigma Octanus B', zh: '西格玛·奥克塔努斯 B', spect: 'K', aAU: 0.08, radiusKm: 500000, color: '#ffd0a0' },
};

for (const [key, cfg] of Object.entries(BARY)) {
  const [file, tag] = key.split(':');
  const path = `src/data/fiction/${file}`;
  const data = JSON.parse(fs.readFileSync(path, 'utf8'));
  const before = data.bodies.length;
  data.bodies = data.bodies.filter((b) => !(cfg.deleteBodies ?? []).includes(b.id));
  const system = data.systems.find((s) => s.id === cfg.system);
  const bary = {
    id: cfg.barycenter, system: cfg.system, name: `${system?.name ?? cfg.system} Barycenter`, zh: cfg.zh,
    parent: cfg.system, worldParent: undefined, isBarycenter: true, kind: 'object',
    aAU: 0, radiusKm: 0, mu: 0, e: 0, iDeg: 0, periodYears: 0, fixed: false,
    parkingAltKm: 0, omegaNodeDeg: 0, argPeriDeg: 0, meanAnomalyJ2000Deg: 0,
    aliases: [], color: '#000000', note: '多星系统的共同质心；仅作为轨道参考点，不渲染实体。',
    fictionParameters: [],
  };
  data.bodies = data.bodies.filter((b) => b.id !== cfg.barycenter);
  data.bodies.unshift(bary);
  for (const id of cfg.companions ?? []) {
    const body = data.bodies.find((b) => b.id === id);
    if (body) {
      body.parent = cfg.barycenter;
      body.kind = 'star';
    }
  }
  for (const [id, star] of Object.entries(extraStars)) {
    if (star.system !== cfg.system || data.bodies.some((b) => b.id === id)) continue;
    data.bodies.push({
      id, system: cfg.system, name: star.name, zh: star.zh, parent: cfg.barycenter, kind: 'star',
      aAU: star.aAU, radiusKm: star.radiusKm, mu: 1.32712440018e11 * 0.5, e: 0, iDeg: 0,
      periodYears: Math.sqrt(star.aAU ** 3 / 1.5), fixed: false, parkingAltKm: 10,
      omegaNodeDeg: 0, argPeriDeg: 0, meanAnomalyJ2000Deg: 0,
      aliases: [], color: star.color, note: '审计补充的恒星分量；质量/半径为估计。',
      fictionParameters: [],
    });
  }
  for (const id of cfg.planets ?? []) {
    const body = data.bodies.find((b) => b.id === id);
    if (body) body.parent = cfg.barycenter;
  }
  fs.writeFileSync(path, JSON.stringify(data));
  console.log(file, tag ?? 'main', before, '->', data.bodies.length, cfg.barycenter);
}
