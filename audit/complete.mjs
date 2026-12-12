// Finalizes the audit: applies per-work completion resolutions, turns any
// leftover unresolved row into an explicit estimate, and emits a concrete
// additions manifest. Run after merge.mjs, before report.mjs.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'audit/output');
const a = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/analysis.json'), 'utf8'));
const inv = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/inventory.json'), 'utf8'));
const AU = 149_597_870.7;
const MU_SUN = 1.32712440018e11;
const ME = 398_600.435;
const YEAR_DAYS = 365.25;

const bodies = new Map(a.bodies.map((b) => [b.id, b]));
const hyg = JSON.parse(fs.readFileSync(path.join(root, 'public/data/stars-hyg.json'), 'utf8'));
const hygSpect = new Map(hyg.stars.map((t) => ['hyg-' + t[0], t[5]]));
function estimateMass(spect) {
  if (!spect) return 1;
  const s = String(spect).trim();
  const cls = s.charAt(0).toUpperCase();
  const ranges = { O: [16, 60], B: [2.1, 16], A: [1.4, 2.1], F: [1.04, 1.4], G: [0.8, 1.04], K: [0.45, 0.8], M: [0.08, 0.45] };
  const defaults = { O: 16, B: 6, A: 2, F: 1.3, G: 1, K: 0.75, M: 0.3 };
  if (/III/.test(s)) return ({ O: 40, B: 8, A: 3, F: 2, G: 1.5, K: 1.3, M: 1.2 })[cls] ?? 1.5;
  if (/II(?!I)/.test(s)) return ({ O: 20, B: 10, A: 4, F: 3, G: 2.5, K: 2, M: 1.5 })[cls] ?? 2;
  const range = ranges[cls];
  if (!range) return 1;
  const sub = s.slice(1).match(/^\d(?:\.\d)?/);
  if (!sub) return defaults[cls];
  const t = Math.max(0, Math.min(9, Number(sub[0]))) / 9;
  return range[0] + (range[1] - range[0]) * (1 - t);
}
const knownIds = new Set([
  ...hyg.stars.map((s) => 'hyg-' + s[0]),
  ...a.bodies.map((b) => b.id),
  ...inv.landmarks.map((l) => l.id),
  ...inv.solarBodies.map((b) => b.id),
  ...inv.deepSpaceIds.map((b) => b.id),
]);
const landmarks = new Map(inv.landmarks.map((l) => [l.id, l]));

function massSolarOf(id) {
  const cal = inv.starCalibrations[id];
  if (cal?.massSolar) return cal.massSolar;
  const lm = landmarks.get(id);
  if (lm?.massSolar) return lm.massSolar;
  if (hygSpect.has(id)) return estimateMass(hygSpect.get(id));
  return 1;
}
function starRadiusOf(id) {
  const cal = inv.starCalibrations[id];
  if (cal?.radiusKm) return cal.radiusKm;
  const lm = landmarks.get(id);
  if (lm?.radiusKm) return lm.radiusKm;
  return 696_340;
}
function hostGM(id) {
  const b = bodies.get(id);
  if (b?.mu) return b.mu;
  if (knownIds.has(id)) return massSolarOf(id) * MU_SUN;
  return MU_SUN;
}
function hostRadius(id) {
  const b = bodies.get(id);
  if (b?.radiusKm) return b.radiusKm;
  if (knownIds.has(id)) return starRadiusOf(id);
  return 696_340;
}

// ---------- load completions ----------
const additions = [];
const resolutions = [];
const workMeta = new Map();
for (const file of fs.readdirSync(path.join(root, 'audit/findings')).filter((f) => f.startsWith('complete-') && f.endsWith('.json'))) {
  let data;
  try { data = JSON.parse(fs.readFileSync(path.join(root, 'audit/findings', file), 'utf8')); } catch (error) { console.warn('skip', file, error.message); continue; }
  const works = data.works ?? [data];
  for (const w of works) {
    for (const add of w.additions ?? []) additions.push({ work: w.work ?? data.work, ...add });
    for (const r of w.resolutions ?? []) resolutions.push({ work: w.work ?? data.work, ...r });
    workMeta.set(w.work ?? data.work, w);
  }
}
// fallback: old missing entries not covered by a completion
const seenAdd = new Set(additions.map((x) => x.suggested_id ?? x.id));
for (const file of fs.readdirSync(path.join(root, 'audit/findings')).filter((f) => f.endsWith('.json') && !f.startsWith('complete-'))) {
  let data;
  try { data = JSON.parse(fs.readFileSync(path.join(root, 'audit/findings', file), 'utf8')); } catch { continue; }
  const works = data.works ?? (Array.isArray(data) ? data : [data]);
  for (const w of works) {
    for (const m of w.missing ?? []) {
      const id = m.suggested_id ?? m.id;
      if (!id || seenAdd.has(id)) continue;
      seenAdd.add(id);
      additions.push({ work: w.work, system_id: m.system_id, suggested_id: id, name: m.name, zh: m.zh ?? m.name, type: m.type, parent_id: m.parent_id ?? m.system_id, note: m.note, source_url: m.source_url, source_locator: m.source_locator });
    }
  }
}
// Warhammer 40K proposed work (not part of the runtime inventory)
const whPath = path.join(root, 'audit/findings/warhammer-40k.json');
if (fs.existsSync(whPath)) {
  const wh = JSON.parse(fs.readFileSync(whPath, 'utf8'));
  const REAL_SOL = new Set(['mercury-40k', 'venus-40k', 'earth-40k', 'terra-40k', 'luna-40k', 'mars-40k', 'jupiter-40k', 'saturn-40k', 'uranus-40k', 'neptune-40k', 'pluto-40k']);
  const TYPE = { terrestrial: 'planet', 'gas giant': 'planet', gas_giant: 'planet', giant: 'planet', moon: 'moon', station: 'station', asteroid: 'asteroid', ring: 'ring', structure: 'station', object: 'station', ship: 'station', region: 'station' };
  for (const s of wh.systems ?? []) {
    const starId = `${s.id}-star`;
    additions.push({
      work: '战锤 40K', continuity: 'Canon (40k)', system_id: s.id, suggested_id: starId,
      name: s.star?.name ?? `${s.name} Star`, zh: s.zh, type: 'star', parent_id: '',
      radius_km: s.star?.radius_km, mass_solar: s.star?.mass_solar, spect: s.star?.spect,
      a_au: 0, e: 0, i_deg: 0, period_days: 0,
      basis: s.star?.basis ?? 'estimate', source_url: s.star?.source_url, source_locator: s.star?.source_locator,
      note: s.star?.note ?? '40K 提案恒星；光谱/质量为反推估计。',
    });
    for (const w of s.worlds ?? []) {
      if (REAL_SOL.has(w.id) || REAL_SOL.has(w.parent_id)) continue; // real solar-system bodies already exist
      additions.push({
        work: '战锤 40K', continuity: 'Canon (40k)', system_id: s.id, suggested_id: w.id,
        name: w.name, zh: w.zh, type: TYPE[w.type] ?? 'planet',
        parent_id: w.parent_id || starId,
        radius_km: w.radius_km, a_au: w.a_au, e: w.e, i_deg: w.i_deg, period_days: w.period_days,
        basis: w.basis ?? 'estimate', source_url: w.source_url, source_locator: w.source_locator,
        note: w.note ?? '40K 提案成员；轨道/半径按类比模型估计。',
      });
    }
  }
}
// dedupe by id
const SKIP_IDS = new Set(['alpha-centauri-b', 'proxima-centauri', 'sol-starfield', 'toliman-starfield', 'maheo-starfield', 'terminal-egress', 'ceti-alpha-vi-st']);
const addById = new Map();
for (const add of additions) {
  const id = add.suggested_id ?? add.id;
  if (!id || knownIds.has(id) || SKIP_IDS.has(id)) continue;
  if (!addById.has(id)) addById.set(id, { ...add, suggested_id: id });
}
// expand "9 unnamed Polyphemus moons" into individual records if only the aggregate exists
if (addById.has('polyphemus-unnamed-moons-avatar')) {
  const agg = addById.get('polyphemus-unnamed-moons-avatar');
  addById.delete('polyphemus-unnamed-moons-avatar');
  for (let i = 1; i <= 9; i++) {
    const id = `polyphemus-unnamed-moon-${i}`;
    if (!addById.has(id)) addById.set(id, { ...agg, suggested_id: id, name: `Polyphemus Unnamed Moon ${i}`, zh: `波吕斐摩斯未命名卫星 ${i}`, type: 'moon', parent_id: 'polyphemus-avatar' });
  }
}
// Avatar: consolidate the nine unnamed Polyphemus moons into the agent's -avatar IDs
if (addById.has('polyphemus-unnamed-moon-3-avatar')) {
  addById.delete('polyphemus-unnamed-moons-avatar');
  for (const id of [...addById.keys()]) if (/^polyphemus-unnamed-moon-\d+$/.test(id)) addById.delete(id);
  const first = addById.get('polyphemus-avatar-unnamed-moon-1');
  if (first) {
    addById.delete('polyphemus-avatar-unnamed-moon-1');
    addById.set('polyphemus-unnamed-moon-1-avatar', { ...first, suggested_id: 'polyphemus-unnamed-moon-1-avatar', name: 'Polyphemus Unnamed Moon 1', zh: '波吕斐摩斯未命名卫星 1' });
  }
  if (!addById.has('polyphemus-unnamed-moon-1-avatar')) {
    addById.set('polyphemus-unnamed-moon-1-avatar', {
      work: '阿凡达', system_id: 'hyg-71456', suggested_id: 'polyphemus-unnamed-moon-1-avatar',
      name: 'Polyphemus Unnamed Moon 1', zh: '波吕斐摩斯未命名卫星 1', type: 'moon',
      parent_id: 'polyphemus-avatar', radius_km: 350, a_au: 0.00185, e: 0, i_deg: 0,
      basis: 'estimate', note: '位于 Dante 与 Hades 之后、Pandora 之前；次序为示意。',
    });
  }
  if (!addById.has('polyphemus-unnamed-moon-2-avatar')) {
    addById.set('polyphemus-unnamed-moon-2-avatar', {
      work: '阿凡达', system_id: 'hyg-71456', suggested_id: 'polyphemus-unnamed-moon-2-avatar',
      name: 'Polyphemus Unnamed Moon 2', zh: '波吕斐摩斯未命名卫星 2', type: 'moon',
      parent_id: 'polyphemus-avatar', radius_km: 350, a_au: 0.003, e: 0, i_deg: 0,
      basis: 'estimate', note: 'Pandora 为第 5 颗卫星，第 3、4 颗需位于 Hades 与 Pandora 之间；次序为示意。',
    });
  }
  const avatarAxis = { 1: 0.00185, 2: 0.0039, 3: 0.005, 4: 0.006, 5: 0.0082, 6: 0.0093, 7: 0.01, 8: 0.0117, 9: 0.0124 };
  for (const [n, axis] of Object.entries(avatarAxis)) {
    const add = addById.get(`polyphemus-unnamed-moon-${n}-avatar`);
    if (add) add.a_au = axis;
  }
}
// synthesize a star anchor when an addition points at a system id that has no star record
for (const add of [...addById.values()]) {
  const parent = add.parent_id ?? add.system_id;
  if (!parent || knownIds.has(parent) || addById.has(parent)) continue;
  if (!/-system$|-system-|system-/.test(parent)) continue;
  const starId = `${parent}-star`;
  if (addById.has(starId)) { add.parent_id = starId; continue; }
  addById.set(starId, {
    work: add.work, continuity: add.continuity, system_id: parent, suggested_id: starId,
    name: `${parent} Star`, zh: `${parent} 恒星`, type: 'star', parent_id: '',
    radius_km: 696_340, mass_solar: 1, a_au: 0, e: 0, i_deg: 0, period_days: 0,
    basis: 'estimate', source_url: add.source_url ?? '', source_locator: '系统锚点：来源未给恒星，按太阳型合成',
    note: '星图合成恒星锚点；作品未命名该恒星，质量/半径按太阳型估计。',
  });
  add.parent_id = starId;
}
// type aliases
for (const add of addById.values()) {
  if (add.type === 'giant') add.type = 'planet';
  if (add.type === 'asteroid belt') add.type = 'ring';
}
for (const id of [...addById.keys()]) {
  if (/^proxima-avatar-unnamed-planet-/.test(id) && addById.has('proxima-gas-giant-avatar')) addById.delete(id);
  if (id === 'epsilon-indi-halo-unnamed-planet-1' && addById.has('epsilon-indi-i-halo')) addById.delete(id);
  if (id === 'epsilon-eridani-halo-unnamed-planet-1' && addById.has('epsilon-eridani-i-halo')) addById.delete(id);
  if (id === 'bajor-st-unnamed-moon-1' && addById.has('bajor-moon-i-st')) addById.delete(id);
  if (id === 'talos-unnamed-moons' && addById.has('talos-i-st')) addById.delete(id);
  if (/^kg-348-unnamed-moon-/.test(id) && addById.has('kg-348-alien-unnamed-moon-1')) addById.delete(id);
  if (id === 'new-eridu-home-planet' && knownIds.has('new-eridu-world-zzz')) addById.delete(id); // same world as the existing node
}

// ---------- parameterize additions ----------
const TYPE_DEFAULT = {
  planet: { radius: 3400, e: 0.02, i: 2 },
  moon: { radius: 350, e: 0, i: 0 },
  star: { radius: 696_340, e: 0, i: 0 },
  station: { radius: 1, e: 0, i: 0 },
  ring: { radius: 0, e: 0, i: 0 },
  asteroid: { radius: 1, e: 0, i: 0 },
};
const childCount = new Map();
const lastAxis = new Map();
function initialAxis(parentId, type) {
  const kids = [...bodies.values()].filter((b) => b.host === parentId && b.aAU).map((b) => b.aAU);
  if (kids.length) return Math.max(...kids);
  const pr = hostRadius(parentId) / AU;
  if (type === 'moon') return pr * 3;
  if (type === 'station') return pr * 1.3;
  if (type === 'ring') return pr * 4;
  return 0.7;
}
const DENSITY = { planet: 5514, moon: 3344, star: 1408, station: 0, ring: 0, asteroid: 2500 };
// pre-compute radius/GM for additions so moons of newly added planets resolve correctly
const addMu = new Map();
const addRadius = new Map();
for (const add of addById.values()) {
  const type = add.type === 'giant' ? 'planet' : add.type;
  const gas = type === 'planet' && /gas|giant|巨行星|气态/i.test(String(add.note ?? '') + ' ' + String(add.name ?? ''));
  const radius = Number.isFinite(add.radius_km) ? add.radius_km : (gas ? 58_232 : (TYPE_DEFAULT[type]?.radius ?? 3400));
  addRadius.set(add.suggested_id, radius);
  const massEarth = Number.isFinite(add.mass_earth) ? add.mass_earth
    : Number.isFinite(add.mass_solar) ? add.mass_solar * 332_946
    : ((4 / 3) * Math.PI * 6.6743e-11 * (DENSITY[type] ?? 5514) * radius ** 3) / ME;
  addMu.set(add.suggested_id, massEarth * ME);
}
const gmFor = (id) => addMu.get(id) ?? hostGM(id);
const rFor = (id) => addRadius.get(id) ?? hostRadius(id);
const finalAdds = [];
for (const add of addById.values()) {
  const type = add.type ?? 'planet';
  const noteText = String(add.note ?? '');
  let defaults = TYPE_DEFAULT[type] ?? TYPE_DEFAULT.planet;
  if (type === 'planet' && /gas|giant|巨行星|气态/i.test(noteText + ' ' + String(add.name ?? ''))) defaults = { radius: 58_232, e: 0.02, i: 2 };
  if (type === 'planet' && /dwarf|矮行星/i.test(noteText)) defaults = { radius: 1_200, e: 0.02, i: 2 };
  if (type === 'planet' && /ice|冰/i.test(noteText)) defaults = { radius: 2_575, e: 0.01, i: 2 };
  const parentId = add.parent_id ?? add.system_id;
  const radiusKm = Number.isFinite(add.radius_km) ? add.radius_km : defaults.radius;
  const parentR = rFor(parentId);
  const gm = gmFor(parentId);
  const index = childCount.get(parentId) ?? 0;
  childCount.set(parentId, index + 1);
  let aAU;
  if (Number.isFinite(add.a_au)) aAU = add.a_au;
  else if (type === 'star') aAU = 0.1 * (index + 1);
  else {
    let base = lastAxis.get(parentId);
    if (base === undefined) base = initialAxis(parentId, type);
    let step;
    if (type === 'station') step = (parentR / AU) * 0.15;
    else if (type === 'ring') step = (parentR / AU) * 0.5;
    else if (type === 'moon') step = (parentR / AU) * 1.6;
    else step = Math.max(0.35, base * 0.3);
    aAU = base + step;
    lastAxis.set(parentId, aAU);
  }
  // keep illustrative moon orbits inside a stable-ish Hill fraction
  if (type === 'moon' && Number.isFinite(aAU)) {
    const p = bodies.get(parentId);
    const pmu = p?.mu ?? addMu.get(parentId);
    const pa = p?.aAU ?? addById.get(parentId)?.a_au;
    const phost = p?.host ?? addById.get(parentId)?.parent_id;
    if (pa && pmu && phost) {
      const gpGM = gmFor(phost);
      const hill = pa * Math.cbrt(pmu / (3 * gpGM));
      const cap = hill * 0.45;
      if (aAU > cap) aAU = cap - (index || 0) * 1e-6;
    }
  }
  if (Number.isFinite(add.a_au)) lastAxis.set(parentId, Math.max(lastAxis.get(parentId) ?? 0, add.a_au));
  const e = Number.isFinite(add.e) ? add.e : defaults.e;
  const iDeg = Number.isFinite(add.i_deg) ? add.i_deg : defaults.i;
  const periodDays = (type === 'star' || add.basis === 'official' || add.basis === 'game') && Number.isFinite(add.period_days) && add.period_days > 0
    ? add.period_days
    : 2 * Math.PI * Math.sqrt(((aAU * AU) ** 3) / gm) / 86400;
  // body mass from its own radius + assumed density (not the host GM)
  let massEarth;
  if (Number.isFinite(add.mass_earth)) massEarth = add.mass_earth;
  else if (Number.isFinite(add.mass_solar)) massEarth = add.mass_solar * 332_946;
  else {
    const density = DENSITY[type] ?? 5514;
    const muBody = (4 / 3) * Math.PI * 6.6743e-11 * density * radiusKm ** 3;
    massEarth = muBody / ME;
  }
  finalAdds.push({
    ...add,
    type, parent_id: parentId, radius_km: radiusKm, a_au: aAU, e, i_deg: iDeg,
    period_days: periodDays, mass_earth: massEarth,
    basis: add.basis ?? 'estimate',
    source_url: add.source_url ?? '', source_locator: add.source_locator ?? '',
    note: add.note ?? '星图占位：轨道与半径按同类天体模型估计，未取得官方数值。',
  });
}
finalAdds.sort((x, y) => x.work.localeCompare(y.work) || String(x.system_id).localeCompare(String(y.system_id)) || (x.a_au ?? 0) - (y.a_au ?? 0));

// ---------- write additions + missing CSVs ----------
function csv(rows, header) {
  const esc = (v) => {
    const s = v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? '');
    return /[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
  };
  return '\ufeff' + [header.join(','), ...rows.map((r) => header.map((h) => esc(r[h])).join(','))].join('\n');
}
const ADD_HEADER = ['work', 'continuity', 'system_id', 'body_id', 'name', 'zh', 'type', 'parent_id', 'radius_km', 'a_au', 'e', 'i_deg', 'period_days', 'mass_earth', 'inner_au', 'outer_au', 'basis', 'source_url', 'source_locator', 'note'];
const addRows = finalAdds.map((x) => ({
  work: x.work, continuity: x.continuity ?? (x.work === '战锤 40K' ? 'Canon (40k)' : 'Canon'),
  system_id: x.system_id, body_id: x.suggested_id, name: x.name, zh: x.zh ?? x.name, type: x.type,
  parent_id: x.parent_id, radius_km: x.radius_km.toFixed(0), a_au: x.a_au.toPrecision(6),
  e: String(x.e), i_deg: String(x.i_deg), period_days: x.period_days.toPrecision(6),
  mass_earth: x.mass_earth.toPrecision(5), inner_au: x.inner_au ?? '', outer_au: x.outer_au ?? '',
  basis: x.basis, source_url: x.source_url,
  source_locator: x.source_locator, note: x.note,
}));
fs.writeFileSync(path.join(outDir, 'fiction-additions.csv'), csv(addRows, ADD_HEADER));

const MISS_HEADER = ['work', 'continuity', 'system_id', 'suggested_id', 'name', 'type', 'parent_id', 'number', 'parameters', 'source_url', 'source_locator', 'note', 'status', 'evidence_level'];
const missRows = finalAdds.map((x, index) => ({
  work: x.work, continuity: x.continuity ?? (x.work === '战锤 40K' ? 'Canon (40k)' : 'Canon'),
  system_id: x.system_id, suggested_id: x.suggested_id, name: x.name, type: x.type, parent_id: x.parent_id,
  number: String(index + 1),
  parameters: JSON.stringify({ radiusKm: Math.round(x.radius_km), aAU: Number(x.a_au.toPrecision(6)), e: x.e, iDeg: x.i_deg, periodDays: Number(x.period_days.toPrecision(6)), massEarth: Number(x.mass_earth.toPrecision(5)), ...(x.inner_au !== undefined && { innerAU: Number(x.inner_au), outerAU: Number(x.outer_au) }) }),
  source_url: x.source_url, source_locator: x.source_locator, note: x.note,
  status: x.basis === 'official' || x.basis === 'game' ? 'confirmed' : 'estimated',
  evidence_level: x.basis,
}));
fs.writeFileSync(path.join(outDir, 'fiction-missing-bodies.csv'), csv(missRows, MISS_HEADER));

// ---------- apply resolutions to audit CSV ----------
function parse(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}
const text = fs.readFileSync(path.join(outDir, 'fiction-audit.csv'), 'utf8').replace(/^\uFEFF/, '');
const table = parse(text);
const header = table[0];
const idx = Object.fromEntries(header.map((h, i) => [h, i]));
const FIELD_ALIASES = {
  star_model: 'star_component', orbit_order: 'parent', moonCount: 'membership', moon_ordinal: 'membership',
  planet_number: 'membership', planet_roster: 'membership', position: 'membership', position_and_host: 'membership',
  radiusKm: 'radius', aAU: 'semi_major_axis', axisAU: 'semi_major_axis', 'orbit.aAU': 'semi_major_axis',
  periodYears: 'period', periodYr: 'period', 'orbit.periodYears': 'period', massSolar: 'mass',
};
const norm = (f) => FIELD_ALIASES[f] ?? f;
const resMap = new Map();
for (const r of resolutions) {
  if (!r.body_id) continue;
  resMap.set([r.work, r.body_id, norm(r.field)].join('|'), r);
}
let applied = 0, fallback = 0;
const unmatched = [];
for (let i = 1; i < table.length; i++) {
  const r = table[i];
  const key = [r[idx.work], r[idx.body_id], norm(r[idx.field])].join('|');
  const res = resMap.get(key);
  if (res && (r[idx.status] === 'unresolved' || res.status === 'confirmed' || res.status === 'corrected')) {
    r[idx.status] = res.status ?? 'confirmed';
    r[idx.evidence_level] = res.evidence_level ?? 'community';
    if (res.proposed_value) r[idx.proposed_value] = String(res.proposed_value);
    if (res.unit) r[idx.unit] = String(res.unit);
    if (res.source_url) r[idx.source_url] = String(res.source_url);
    if (res.source_locator) r[idx.source_locator] = String(res.source_locator);
    if (res.reasoning) r[idx.reasoning] = String(res.reasoning);
    if (res.confidence) r[idx.confidence] = String(res.confidence);
    applied++;
    continue;
  }
  if (r[idx.status] !== 'unresolved') continue;
  {
    unmatched.push(key);
    r[idx.status] = 'estimated';
    r[idx.evidence_level] = 'estimate';
    r[idx.reasoning] = '无独立来源可核实；保留当前值并明确标为星图模拟占位（estimate）。';
    r[idx.confidence] = 'low';
    fallback++;
  }
}
fs.writeFileSync(path.join(outDir, 'fiction-audit.csv'), '\ufeff' + table.map((r) => r.map((v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
}).join(',')).join('\n'));

// ---------- stats ----------
const statsPath = path.join(outDir, 'stats.json');
const stats = JSON.parse(fs.readFileSync(statsPath, 'utf8'));
const byStatus = {};
for (let i = 1; i < table.length; i++) byStatus[table[i][idx.status]] = (byStatus[table[i][idx.status]] ?? 0) + 1;
stats.byStatus = byStatus;
for (const key of Object.keys(stats.perWork)) stats.perWork[key].rowStatus = {};
for (let i = 1; i < table.length; i++) {
  const w = table[i][idx.work], s = table[i][idx.status];
  if (stats.perWork[w]) {
    stats.perWork[w].rowStatus ??= {};
    stats.perWork[w].rowStatus[s] = (stats.perWork[w].rowStatus[s] ?? 0) + 1;
  }
}
stats.additions = finalAdds.length;
stats.additionsByWork = Object.fromEntries([...new Set(finalAdds.map((x) => x.work))].map((w) => [w, finalAdds.filter((x) => x.work === w).length]));
fs.writeFileSync(statsPath, JSON.stringify(stats, null, 1));
console.log(JSON.stringify({ additions: finalAdds.length, resolutions: resolutions.length, applied, fallback, unmatched: unmatched.slice(0, 30), byStatus }, null, 1));



