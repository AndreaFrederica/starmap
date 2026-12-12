// Migrates the runtime fiction catalog into one JSON per work.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const inv = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/inventory.json'), 'utf8'));
const analysis = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/analysis.json'), 'utf8'));
const outDir = path.join(root, 'src/data/fiction');
fs.mkdirSync(outDir, { recursive: true });

const SLUG = {
  '奥特曼': 'ultraman', '崩坏：星穹铁道': 'honkai-star-rail', '明日方舟：终末地': 'arknights-endfield',
  '来自星尘': 'ex-astris', '鸣潮': 'wuthering-waves', '绝区零': 'zenless-zone-zero',
  '星球大战': 'star-wars', '星际迷航': 'star-trek', '光环': 'halo', '基地': 'foundation',
  '质量效应': 'mass-effect', '沙丘': 'dune', '苍穹浩瀚': 'the-expanse', 'EVE Online': 'eve-online',
  '阿凡达': 'avatar', '异形': 'alien', '星空': 'starfield', '星际公民': 'star-citizen',
  '星际之门：亚特兰蒂斯': 'stargate-atlantis', '星际拓荒': 'outer-wilds', '星际穿越': 'interstellar',
  '三体': 'three-body', '挽救计划': 'project-hail-mary', '群星': 'stellaris',
  '坎巴拉太空计划': 'kerbal-space-program',
};
const slugOf = (work) => SLUG[work] ?? work.replace(/[^\w\u4e00-\u9fa5]+/g, '-');

const workSystemIds = new Set(inv.works.flatMap((w) => w.systems.map((s) => s[0])));
const realHostToSystem = new Map();
for (const w of inv.works) for (const s of w.systems) if (s[6]?.id) realHostToSystem.set(s[6].id, s[0]);
const systemOf = (id) => workSystemIds.has(id) ? id : (realHostToSystem.get(id) ?? id);

const landmarkById = new Map(inv.landmarks.map((l) => [l.id, l]));
const hyg = JSON.parse(fs.readFileSync(path.join(root, 'public/data/stars-hyg.json'), 'utf8'));
const externalIds = new Set([
  ...hyg.stars.map((s) => `hyg-${s[0]}`),
  ...inv.solarBodies.map((b) => b.id),
  ...inv.deepSpaceIds.map((b) => b.id),
]);
const bodyIds = new Set(analysis.bodies.map((b) => b.id));
const fictionBodies = analysis.bodies.filter((b) => b.fiction);
const workMeta = new Map(inv.works.map((w) => [w.title, w]));

function posFromSky([ra, dec, ly]) {
  const r = (ra * Math.PI) / 180, d = (dec * Math.PI) / 180;
  return [ly * Math.cos(d) * Math.cos(r), ly * Math.cos(d) * Math.sin(r), ly * Math.sin(d)];
}
function hashSky(id) {
  let hash = 0;
  for (const ch of id) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) >>> 0;
  return [hash % 36000 / 100, (hash >>> 8) % 140 - 70, 50 + (hash >>> 15) % 1200];
}
function kindOf(b) {
  const n = (b.name ?? '').toLowerCase();
  if (/station|船厂|空间站|satellite|probe|cannon|摄影|望远镜/.test(n)) return 'station';
  if (b.parentBody) return 'moon';
  if (b.radiusKm >= 20_000) return 'giant';
  return 'planet';
}

const works = new Map();
function ensureWork(work) {
  if (!works.has(work)) works.set(work, { work, aliases: [], source: '', systems: new Map(), bodies: new Map() });
  return works.get(work);
}

// ---- existing runtime bodies ----
for (const b of fictionBodies) {
  const work = b.fiction.work;
  const w = ensureWork(work);
  const sysId = systemOf(b.system ?? b.host);
  const parent = b.host;
  w.bodies.set(b.id, {
    id: b.id, system: sysId, name: b.name, zh: b.zh, parent,
    worldParent: bodyIds.has(parent) ? parent : undefined,
    aAU: b.aAU, radiusKm: b.radiusKm, mu: b.mu, e: b.e, iDeg: b.iDeg, periodYears: b.periodYears,
    fixed: Boolean(b.fixed), parkingAltKm: b.parkingAltKm,
    omegaNodeDeg: b.omegaNodeDeg, argPeriDeg: b.argPeriDeg, meanAnomalyJ2000Deg: b.meanAnomalyJ2000Deg,
    aliases: b.aliases ?? [], color: b.color, note: b.note, kind: kindOf(b),
    massSource: b.massSource,
    fictionParameters: b.fictionParameters ?? [],
  });
}

// ---- additions (non-40K) ----
const csv = fs.readFileSync(path.join(root, 'audit/output/fiction-additions.csv'), 'utf8').replace(/^\uFEFF/, '');
function parse(text) {
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}
const table = parse(csv);
const head = table[0];
const additions = table.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
for (const a of additions) {
  if (a.work === '战锤 40K') continue;
  const w = ensureWork(a.work);
  if (w.bodies.has(a.body_id)) continue;
  const sysId = systemOf(a.system_id);
  let parent = a.parent_id || sysId;
  if (!bodyIds.has(parent) && !/^hyg-|^sol$/.test(parent) && !workSystemIds.has(parent) && /-star$/.test(parent)) parent = sysId;
  const isStar = a.type === 'star';
  const radius = Number(a.radius_km);
  const mu = isStar ? Number(a.mass_earth) * 398_600.435 : (4 / 3) * Math.PI * 6.6743e-11 * 5514 * radius ** 3;
  w.bodies.set(a.body_id, {
    id: a.body_id, system: sysId, name: a.name, zh: a.zh, parent,
    worldParent: bodyIds.has(parent) ? parent : undefined,
    aAU: Number(a.a_au), radiusKm: radius, mu, e: Number(a.e), iDeg: Number(a.i_deg),
    periodYears: Number(a.period_days) / 365.25, fixed: false, parkingAltKm: Math.max(1, radius * 0.04),
    omegaNodeDeg: 0, argPeriDeg: 0, meanAnomalyJ2000Deg: 0,
    aliases: [], color: a.type === 'star' ? '#ffd8a6' : a.type === 'station' ? '#9ca9ba' : '#92a8ba',
    note: `${a.type}；${a.note ?? ''}`.slice(0, 180), kind: a.type,
    massSource: 'fictional-parameter', fictionParameters: [{
      parameter: '成员与轨道（审计补充）', level: ['official', 'game', 'community'].includes(a.basis) ? a.basis : 'estimate',
      source: a.source_url || '', detail: `${a.source_locator || ''}；${a.note || ''}`.slice(0, 220),
    }],
  });
}

// ---- systems ----
const systemMeta = new Map();
for (const work of inv.works) {
  for (const s of work.systems) {
    const [id, name, zh, note, , sky, realHost] = s;
    systemMeta.set(id, { id, name, zh, note, sky, realHost, work: work.title });
  }
}
for (const [sysId, meta] of Object.entries(analysis.systems)) {
  if (!systemMeta.has(sysId)) systemMeta.set(sysId, { id: sysId, name: meta.name, zh: meta.name, note: meta.note ?? '', work: meta.work });
}
// ensure synthetic Foundation systems exist
for (const work of works.values()) {
  for (const b of work.bodies.values()) {
    if (!systemMeta.has(b.system)) {
      const isKonom = b.system.startsWith('konom');
      systemMeta.set(b.system, {
        id: b.system, name: isKonom ? 'Konom' : b.system, zh: isKonom ? '科诺姆星系' : b.system,
        note: '《基地》未给恒星/系统设定；宿主为星图合成锚点。', work: work.work,
      });
    }
  }
}

for (const work of works.values()) {
  const meta = workMeta.get(work.work);
  work.aliases = meta?.aliases ?? [];
  work.source = meta?.source ?? '';
  const sysIds = new Set([...work.bodies.values()].map((b) => b.system));
  for (const [id, m] of systemMeta) if (m.work === work.work) sysIds.add(id);
  for (const id of sysIds) {
    const m = systemMeta.get(id) ?? { id, name: id, zh: id, note: '' };
    const lm = landmarkById.get(id);
    const landmark = lm?.fiction?.work === work.work || (!lm && m.work === work.work) ? lm : undefined;
    const sky = m.sky ?? (landmark ? undefined : hashSky(id));
    const posLy = landmark?.posLy ?? (sky ? posFromSky(sky) : undefined);
    const realHost = m.realHost ?? (externalIds.has(id) ? { id, source: m.work ? (workMeta.get(m.work)?.source ?? '') : '' } : undefined);
    const system = {
      id, name: m.name, zh: m.zh, note: m.note ?? '',
      color: landmark?.color ?? '#ffd8a6',
      sky: sky ?? undefined,
      posLy: posLy ?? undefined,
      distLy: landmark?.distLy ?? (sky ? sky[2] : undefined),
      spect: landmark?.spect ?? (id.startsWith('konom') ? 'G2V' : id.startsWith('thespis') ? 'K2V' : undefined),
      massSolar: landmark?.massSolar,
      radiusKm: landmark?.radiusKm,
      realHost: realHost ? { id: realHost.id, source: realHost.source } : undefined,
    };
    work.systems.set(id, system);
  }
}

// ---- write one JSON per work ----
for (const work of works.values()) {
  const systems = [...work.systems.values()].map((s) => ({ ...s, worlds: undefined }));
  const bodies = [...work.bodies.values()];
  const json = {
    work: work.work,
    aliases: work.aliases,
    source: work.source,
    systems,
    bodies,
    calibrations: Object.fromEntries(bodies.filter((b) => inv.worldCalibrations[b.id]).map((b) => [b.id, inv.worldCalibrations[b.id]])),
    starCalibrations: Object.fromEntries([...work.systems.keys()].filter((id) => inv.starCalibrations[id]).map((id) => [id, inv.starCalibrations[id]])),
  };
  fs.writeFileSync(path.join(outDir, `${slugOf(work.work)}.json`), JSON.stringify(json));
  console.log(slugOf(work.work), systems.length, bodies.length);
}

