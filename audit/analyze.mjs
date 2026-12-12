// Normalized audit inventory + automated consistency checks, from runtime bodies.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const inv = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/inventory.json'), 'utf8'));
const hyg = JSON.parse(fs.readFileSync(path.join(root, 'public/data/stars-hyg.json'), 'utf8'));
const AU = 149_597_870.7;
const MU_SUN = 1.32712440018e11;
const YEAR = 31_557_600;

const hygById = new Map();
for (const t of hyg.stars) hygById.set('hyg-' + t[0], { id: 'hyg-' + t[0], name: t[1], zh: t[2], con: t[4], spect: t[5], distLy: t[9] });
const hygAliases = new Map(Object.entries(hyg.aliases).map(([k, v]) => ['hyg-' + k, v]));
const landmarkById = new Map(inv.landmarks.map((l) => [l.id, l]));
const solarIds = new Set(inv.solarBodies.map((b) => b.id));
const deepIds = new Set(inv.deepSpaceIds.map((b) => b.id));
const starHostIds = new Set([...landmarkById.keys(), ...hygById.keys(), ...solarIds, ...deepIds]);

const bodies = inv.built;
const byId = new Map(bodies.map((b) => [b.id, b]));
const ids = new Set(byId.keys());

function systemOf(body) {
  let cur = body, hops = 0;
  const seen = new Set();
  while (cur && hops++ < 12 && !seen.has(cur.id)) {
    seen.add(cur.id);
    if (starHostIds.has(cur.host)) return cur.host;
    const parent = byId.get(cur.host);
    if (!parent) return cur.host;
    cur = parent;
  }
  return body.host;
}
for (const b of bodies) {
  b.system = systemOf(b);
  b.parentBody = byId.get(b.host);
  b.grandparent = b.parentBody ? byId.get(b.parentBody.host) : undefined;
  b.work = b.fiction?.work ?? (b.host === 'kerbol' ? '坎巴拉太空计划' : '(未标注)');
}

const workSystems = new Map();
for (const work of inv.works) {
  for (const [id, name, zh, note, worlds] of work.systems) {
    workSystems.set(id, { work: work.title, name, zh, note: note ?? '', declared: worlds.length, declaredIds: worlds.map((w) => w[0]) });
  }
}

// ---- checks --------------------------------------------------------------
const issues = [];
const issue = (level, code, bodyId, message, extra = {}) => issues.push({ level, code, bodyId, message, ...extra });

const seen = new Set();
for (const b of bodies) {
  if (seen.has(b.id)) issue('error', 'duplicate-id', b.id, '运行时列表出现重复 ID');
  seen.add(b.id);
  if (b.host && !starHostIds.has(b.host) && !ids.has(b.host)) {
    issue('error', 'missing-parent', b.id, `母体 ${b.host} 不在目录中（会成为孤立体）`);
  }
  if (b.parentBody && b.radiusKm && b.parentBody.radiusKm && b.radiusKm > b.parentBody.radiusKm) {
    issue('warn', 'moon-larger-than-parent', b.id, `半径 ${b.radiusKm.toFixed(0)} km 大于母体 ${b.parentBody.radiusKm.toFixed(0)} km`);
  }
  if (b.parentBody && b.aAU !== undefined) {
    const pr = (b.parentBody.radiusKm ?? 0) / AU;
    if (pr > 0 && b.aAU < pr) issue('error', 'orbit-inside-parent', b.id, `半长轴 ${b.aAU.toExponential(2)} AU < 母体半径 ${pr.toExponential(2)} AU`);
    else if (pr > 0 && b.aAU < pr * 1.2 && !b.fixed) issue('warn', 'orbit-grazing-parent', b.id, `半长轴为母体半径的 ${(b.aAU / pr).toFixed(2)} 倍`);
  }
  // Kepler consistency
  if (b.aAU && b.periodYears && !b.fixed) {
    let gm;
    if (b.parentBody) gm = b.parentBody.mu;
    else {
      const cal = inv.starCalibrations[b.host];
      const lm = landmarkById.get(b.host);
      const hygStar = hygById.get(b.host);
      const mass = cal?.massSolar ?? lm?.massSolar ?? (hygStar ? undefined : 1);
      if (mass) gm = mass * MU_SUN;
      if (b.host === 'kerbol') gm = 1.1723328e9;
    }
    if (gm) {
      const expected = 2 * Math.PI * Math.sqrt((b.aAU * AU) ** 3 / gm) / YEAR;
      const ratio = b.periodYears / expected;
      if (ratio > 1.05 || ratio < 0.95) {
        issue('warn', 'period-mismatch', b.id, `周期 ${b.periodYears.toFixed(5)} 年 vs 开普勒 ${expected.toFixed(5)} 年（比 ${ratio.toFixed(3)}）`);
      }
    }
  }
  if (!b.host) issue('error', 'no-host', b.id, '缺少母体');
}

// sibling ordering vs name numbering
const siblings = new Map();
for (const b of bodies) {
  const list = siblings.get(b.host) ?? [];
  list.push(b);
  siblings.set(b.host, list);
}
for (const [host, list] of siblings) {
  list.sort((a, b) => (a.aAU ?? 0) - (b.aAU ?? 0));
  for (const b of list) {
    const m = /^(Yavin|Bajor|Cardassia|Porrima|Amarr|Ilus|Laconia|Freehold|Kamino|Hek|Jita|Dodixie|Rens|Ares|Gaea|Naboo|Corellia)\s+([IVXLC]+|\d+)/i.exec(b.name ?? '');
    if (!m) continue;
    const rank = list.filter((x) => x.aAU !== undefined && x.aAU < (b.aAU ?? 0)).length + 1;
    b.siblingRank = rank;
    b.siblingCount = list.length;
    issue('info', 'ordering', b.id, `序号「${m[2]}」按半长轴排序第 ${rank}/${list.length}`);
  }
}

// work/system coverage
const systems = {};
for (const b of bodies) {
  const sys = b.system ?? '(none)';
  const entry = systems[sys] ?? (systems[sys] = { id: sys, work: b.work, name: landmarkById.get(sys)?.name ?? byId.get(sys)?.name ?? sys, bodies: [], orphans: 0 });
  entry.bodies.push(b.id);
  if (b.host && !starHostIds.has(b.host) && !ids.has(b.host)) entry.orphans++;
}
for (const [id, w] of workSystems) {
  const entry = systems[id] ?? (systems[id] = { id, work: w.work, name: w.name, bodies: [], orphans: 0 });
  entry.declared = w.declared;
  entry.note = w.note;
  entry.declaredIds = w.declaredIds;
}
for (const [id, s] of Object.entries(systems)) {
  s.count = s.bodies.length;
}

// star identity
const realHosts = [];
for (const work of inv.works) {
  for (const [id, name, , , , , realHost] of work.systems) {
    if (realHost) realHosts.push({ work: work.title, systemId: id, systemName: name, realHost });
  }
}
const starReports = realHosts.map(({ work, systemId, systemName, realHost }) => {
  const star = hygById.get(realHost.id);
  return {
    work, systemId, systemName, hostId: realHost.id,
    hostName: star?.name ?? '(不在 HYG)', aliases: hygAliases.get(realHost.id) ?? [],
    distLy: star?.distLy, spect: star?.spect,
    calibration: inv.starCalibrations[realHost.id] ?? inv.starCalibrations[systemId],
  };
});

// per-system member counts and type split
const typeOf = (b) => {
  const n = (b.name ?? '').toLowerCase();
  if (/station|船厂|空间站|satellite|probe|cannon|望远镜/.test(n)) return 'station/artifact';
  if (b.radiusKm >= 20_000) return 'giant';
  if (b.parentBody) return 'moon';
  return 'planet';
};
const byType = {};
for (const b of bodies) byType[typeOf(b)] = (byType[typeOf(b)] ?? 0) + 1;

const out = {
  generatedAt: new Date().toISOString(),
  counts: { works: inv.works.length, declaredSystems: inv.works.reduce((n, w) => n + w.systems.length, 0), bodies: bodies.length, fictionalBodies: bodies.filter((b) => b.fiction).length, systemsCovered: Object.keys(systems).length, ...byType },
  works: [...new Set(bodies.map((b) => b.work))],
  systems,
  bodies,
  starReports,
  issues,
};
fs.writeFileSync(path.join(root, 'audit/generated/analysis.json'), JSON.stringify(out));

const byCode = {};
for (const i of issues) byCode[i.code] = (byCode[i.code] ?? 0) + 1;
console.log(JSON.stringify({ counts: out.counts, issueTypes: byCode }, null, 1));
console.log(JSON.stringify(out.starReports.map((r) => `${r.systemId} -> ${r.hostId} ${r.hostName} (${r.distLy})`), null, 1));
