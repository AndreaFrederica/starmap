import fs from 'node:fs';

const MU = 1.32712440018e11;
const R = 696340;
const configs = [
  { file: 'star-wars.json', system: 'tatoo-sw', primary: 'tatoo-i-sw', name: 'Tatoo I', zh: '塔图一号', mass: 1.0, radius: R, companion: 'tatoo-ii-sw' },
  { file: 'star-wars.json', system: 'endor-sw-system', primary: 'endor-i-sw', name: 'Endor I', zh: '恩多一号', mass: 1.0, radius: R, companion: 'endor-ii-sw' },
  { file: 'star-wars.json', system: 'mon-cala-sw-system', primary: 'mon-cala-sw-star-a', name: 'Mon Cala A', zh: '蒙卡拉 A', mass: 1.0, radius: R, companion: 'mon-cala-sw-second-star' },
  { file: 'halo.json', system: 'urs-system-halo', primary: 'urs-star-a', name: 'Urs', zh: '乌尔斯', mass: 1.0, radius: 1.2 * R, companion: 'fied-halo' },
  { file: 'star-trek.json', system: 'romulus-system-st', primary: 'romulus-star-a', name: 'Romulus', zh: '罗穆卢斯', mass: 0.8, radius: 0.8 * R, companion: 'romulus-companion-st' },
  { file: 'halo.json', system: 'sigma-octanus-halo', primary: 'sigma-octanus-star-a', name: 'Sigma Octanus A', zh: '西格玛·奥克塔努斯 A', mass: 1.0, radius: R, companion: 'sigma-octanus-companion-halo' },
];

const byFile = new Map();
for (const c of configs) {
  const list = byFile.get(c.file) ?? [];
  list.push(c);
  byFile.set(c.file, list);
}
for (const [file, list] of byFile) {
  const path = `src/data/fiction/${file}`;
  const data = JSON.parse(fs.readFileSync(path, 'utf8'));
  for (const c of list) {
    if (!data.bodies.some((b) => b.id === c.barycenter)) {
      const bary = data.bodies.find((b) => b.kind === 'object' && b.system === c.system);
      if (!bary) { console.warn('no barycenter', c.system); continue; }
      c.barycenter = bary.id;
    }
    const bary = data.bodies.find((b) => b.id === c.barycenter);
    if (!bary) continue;
    const companion = data.bodies.find((b) => b.id === c.companion);
    if (!companion) { console.warn('no companion', c.companion); continue; }
    // mass-weighted split of the existing companion barycentric axis
    const mComp = Math.max(0.1, (companion.mu ?? 0.5 * MU) / MU);
    const aTotal = (companion.aAU ?? 0.1) * (1 + mComp / c.mass);
    const aPrimary = aTotal * mComp / (c.mass + mComp);
    const aComp = aTotal * c.mass / (c.mass + mComp);
    companion.aAU = aComp;
    companion.meanAnomalyJ2000Deg = 0;
    let primary = data.bodies.find((b) => b.id === c.primary);
    if (!primary) {
      primary = {
        id: c.primary, system: c.system, name: c.name, zh: c.zh, parent: c.barycenter, kind: 'star',
        aAU: aPrimary, radiusKm: c.radius, mu: c.mass * MU, e: 0, iDeg: 0,
        periodYears: Math.sqrt(aTotal ** 3 / (c.mass + mComp)), fixed: false, parkingAltKm: 10,
        omegaNodeDeg: 0, argPeriDeg: 0, meanAnomalyJ2000Deg: 180,
        aliases: [], color: '#ffe0a0', note: '多星系统主星分量；绕共同质心运行。',
        fictionParameters: [],
      };
      const at = data.bodies.findIndex((b) => b.id === c.barycenter);
      data.bodies.splice(at + 1, 0, primary);
    } else {
      Object.assign(primary, { parent: c.barycenter, aAU: aPrimary, mu: c.mass * MU, radiusKm: c.radius, meanAnomalyJ2000Deg: 180 });
    }
    if (companion) {
      companion.periodYears = Math.sqrt(aTotal ** 3 / (c.mass + mComp));
      companion.mu = mComp * MU;
    }
    const sys = data.systems.find((s) => s.id === c.system);
    if (sys) sys.multiStar = true;
    console.log(file, c.system, 'aTotal', aTotal.toFixed(5), 'primary', aPrimary.toFixed(5), 'comp', aComp.toFixed(5));
  }
  fs.writeFileSync(path, JSON.stringify(data));
}
