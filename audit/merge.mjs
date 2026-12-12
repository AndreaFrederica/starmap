// Merges runtime inventory + research findings into the audit deliverables.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const a = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/analysis.json'), 'utf8'));
const inv = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/inventory.json'), 'utf8'));
const findingsDir = path.join(root, 'audit/findings');
const outDir = path.join(root, 'audit/output');
fs.mkdirSync(outDir, { recursive: true });

const bodies = a.bodies.filter((b) => b.fiction);
const byId = new Map(bodies.map((b) => [b.id, b]));
const cal = inv.worldCalibrations;

// ---------- load findings ----------
const allWorks = [];
for (const file of fs.readdirSync(findingsDir).filter((f) => f.endsWith('.json'))) {
  let data;
  try { data = JSON.parse(fs.readFileSync(path.join(findingsDir, file), 'utf8')); }
  catch (error) { console.warn('skip invalid JSON', file, error.message); continue; }
  const works = data.works ?? (Array.isArray(data) ? data : [data]);
  for (const w of works) if (w?.work) allWorks.push({ ...w, _file: file });
}
// normalize near-duplicate field names so the same fact is not counted twice
const FIELD_ALIASES = {
  star_model: 'star_component',
  orbit_order: 'parent',
  moonCount: 'membership',
  moon_ordinal: 'membership',
  planet_number: 'membership',
  planet_roster: 'membership',
  position: 'membership',
  position_and_host: 'membership',
  radiusKm: 'radius',
  aAU: 'semi_major_axis',
  axisAU: 'semi_major_axis',
  'orbit.aAU': 'semi_major_axis',
  periodYears: 'period',
  periodYr: 'period',
  'orbit.periodYears': 'period',
  massSolar: 'mass',
  massEarth: 'mass',
  surfaceGravityG: 'surface_gravity',
  surfaceGravityMS2: 'surface_gravity',
};
function normField(field) { return FIELD_ALIASES[field] ?? field; }
// dedupe identical finding rows (same work/body/field), keeping the strongest
const STATUS_RANK = { corrected: 5, conflict: 4, confirmed: 3, estimated: 2, unresolved: 1 };
const EVIDENCE_RANK = { official: 4, game: 3, community: 2, estimate: 1 };
const bestByKey = new Map();
for (const w of allWorks) {
  for (const f of w.findings ?? []) {
    f.field = normField(f.field);
    const key = [w.work, f.body_id ?? f.system_id, f.field].join('|');
    const score = (STATUS_RANK[f.status] ?? 0) * 10 + (EVIDENCE_RANK[f.evidence_level] ?? 0);
    const prev = bestByKey.get(key);
    if (!prev || score > prev.score) bestByKey.set(key, { work: w.work, finding: f, score, _file: w._file });
  }
}
for (const w of allWorks) {
  const kept = [];
  for (const f of w.findings ?? []) {
    const key = [w.work, f.body_id ?? f.system_id, f.field].join('|');
    if (bestByKey.get(key)?.finding === f) kept.push(f);
  }
  w.findings = kept;
}

const verifiedBodyIds = new Set();
const verifiedSystemIds = new Set();
const findingKeys = new Set();
for (const w of allWorks) {
  for (const f of w.findings) {
    f.field = normField(f.field);
    findingKeys.add(`${f.body_id ?? ''}|${f.field}`);
    if (f.status !== 'unresolved') {
      if (f.body_id) verifiedBodyIds.add(f.body_id);
      if (f.system_id) verifiedSystemIds.add(f.system_id);
    }
  }
  for (const m of w.missing ?? []) if (m.system_id) verifiedSystemIds.add(m.system_id);
}

// ---------- helpers ----------
const AU = 149_597_870.7;
const GAME_WORKS = new Set(['EVE Online', '星空', '星际公民', '坎巴拉太空计划']);
const GAME_LIKE = new Set(['崩坏：星穹铁道', '明日方舟：终末地', '来自星尘', '鸣潮', '绝区零', '群星', '星际拓荒']);

function continuityOf(body) {
  const work = body.work;
  if (work === '星球大战') return 'Canon';
  if (work === '阿凡达') return body.system === 'hyg-71453' || /Bd|Be|Bf/.test(body.id) ? 'Game (2009)' : 'Canon';
  if (work === '异形' && body.id === 'sevastopol-alien') return 'Game (Isolation)';
  if (work === '异形') return 'Canon';
  if (work === '星际迷航') return 'TV/Film';
  if (work === '沙丘') return 'Novel';
  if (work === '基地') return 'Novel/TV';
  if (work === '光环') return 'Game/Novel';
  if (work === '苍穹浩瀚') return 'Novel/TV';
  if (work === '质量效应') return 'Game';
  if (work === '星际公民') return 'Game (Alpha)';
  if (GAME_WORKS.has(work) || GAME_LIKE.has(work)) return 'Game';
  if (work === '挽救计划' || work === '三体' || work === '星际穿越') return 'Novel/Film';
  return 'Canon';
}

function typeOf(b) {
  const n = (b.name ?? '').toLowerCase();
  if (/station|船厂|空间站|satellite|probe|cannon|摄影|望远镜/.test(n)) return 'station';
  if (b.parentBody) return 'moon';
  if (b.radiusKm >= 20_000) return 'giant';
  return 'planet';
}

function calLevel(id, kind) {
  const entry = cal[id];
  if (!entry?.sources) return { level: undefined, source: undefined, parameter: undefined };
  const wanted = {
    radius: /半径|直径|尺寸/,
    axis: /轨道|公转距离|绕行距离|距离|半长轴/,
    period: /周期/,
    gravity: /重力/,
    mass: /质量/,
  }[kind];
  const hit = entry.sources.find((s) => wanted?.test(s.parameter ?? ''));
  return { level: hit?.level, source: hit?.source, parameter: hit?.parameter };
}

// ---------- CSV ----------
const HEADER = ['work', 'continuity', 'system_id', 'body_id', 'field', 'current_value', 'proposed_value', 'unit', 'status', 'evidence_level', 'source_url', 'source_locator', 'reasoning', 'confidence'];
const rows = [];
const push = (row) => rows.push(HEADER.map((h) => row[h] ?? ''));

for (const b of bodies) {
  const system = b.system ?? '';
  const sysMeta = a.systems[system] ?? {};
  const base = {
    work: b.work, continuity: continuityOf(b), system_id: system, body_id: b.id,
    source_url: sysMeta.source ?? '', confidence: verifiedBodyIds.has(b.id) ? 'high' : 'low',
  };
  const unnamed = /unnamed|未命名/i.test(b.name ?? '') || /-unnamed-/.test(b.id);
  const verified = verifiedBodyIds.has(b.id) || verifiedSystemIds.has(system);
  const evidence = GAME_WORKS.has(b.work) ? 'game' : verified ? 'community' : 'estimate';

  push({
    ...base, field: 'identity',
    current_value: `${typeOf(b)}; parent=${b.host ?? '-'}; system=${system}`,
    proposed_value: `${typeOf(b)}; parent=${b.host ?? '-'}`,
    unit: '', status: unnamed ? 'estimated' : verified ? 'confirmed' : 'unresolved',
    evidence_level: evidence,
    source_url: sysMeta.source ?? '',
    source_locator: sysMeta.note ? `系统说明：${sysMeta.note}` : '',
    reasoning: unnamed
      ? '临时编号成员；身份为星图占位，数量来自资料但名称/尺寸/轨道为示意。'
      : verified
        ? '系统成员关系已由本次核验的来源覆盖；字段级物理值见后续行。'
        : '本次未取得可核对来源；仅确认其存在于项目数据中，身份级别待查。',
  });

  if (b.radiusKm !== undefined && !findingKeys.has(b.id + '|radius')) {
    const c = calLevel(b.id, 'radius');
    const official = c.level === 'official' || c.level === 'game';
    push({
      ...base, field: 'radius', current_value: String(Math.round(b.radiusKm)), proposed_value: String(Math.round(b.radiusKm)), unit: 'km',
      status: unnamed ? 'estimated' : b.work === 'EVE Online' ? 'confirmed' : official ? 'unresolved' : 'estimated',
      evidence_level: b.work === 'EVE Online' ? 'game' : official ? c.level : 'estimate',
      source_url: c.source ?? '', source_locator: c.parameter ? `校准参数：${c.parameter}` : '无校准来源',
      reasoning: b.work === 'EVE Online'
        ? 'CCP SDE mapPlanets/mapMoons 半径字段直录。'
        : official
          ? '代码引用了原始资料，但本次未取得该页原文，按“待复核”处理。'
          : unnamed
            ? '未命名成员的参考半径，非观测值。'
            : '按同类天体参考密度/尺寸推算，属星图模拟值。',
    });
  }
  if (b.aAU !== undefined && !findingKeys.has(b.id + '|semi_major_axis')) {
    const c = calLevel(b.id, 'axis');
    push({
      ...base, field: 'semi_major_axis', current_value: b.aAU.toPrecision(6), proposed_value: b.aAU.toPrecision(6), unit: 'AU',
      status: b.work === 'EVE Online' ? 'confirmed' : 'estimated',
      evidence_level: b.work === 'EVE Online' ? 'game' : c.level === 'official' || c.level === 'game' ? c.level : 'estimate',
      source_url: c.source ?? '', source_locator: c.parameter ? `校准参数：${c.parameter}` : '无校准来源，按系统次序排布',
      reasoning: b.work === 'EVE Online'
        ? '由 SDE 位置向量换算半长轴。'
        : c.level === 'official' || c.level === 'game'
          ? '代码引用了资料值；本次按来源等级保留，但未逐条重算。'
          : '无官方距离，按成员次序的示意轨道（estimate），只用于可视排布。',
    });
  }
  if (b.periodYears !== undefined && !findingKeys.has(b.id + '|period')) {
    const c = calLevel(b.id, 'period');
    push({
      ...base, field: 'period', current_value: (b.periodYears * 365.25).toPrecision(6), proposed_value: (b.periodYears * 365.25).toPrecision(6), unit: 'd',
      status: b.work === 'EVE Online' ? 'confirmed' : c.level === 'official' ? 'unresolved' : 'estimated',
      evidence_level: b.work === 'EVE Online' ? 'game' : c.level === 'official' ? 'official' : 'estimate',
      source_url: c.source ?? '', source_locator: c.parameter ? `校准参数：${c.parameter}` : '由半长轴与母体 GM 求解',
      reasoning: b.work === 'EVE Online'
        ? 'CCP SDE mapPlanets/mapMoons 周期字段（秒）换算。'
        : c.level === 'official'
          ? '代码按资料周期换算；本次未取得原文，待复核。'
          : '由半长轴与母体 GM 用开普勒第三定律求解。',
    });
  }
  if (b.e !== undefined && !findingKeys.has(b.id + '|eccentricity')) {
    push({
      ...base, field: 'eccentricity', current_value: String(b.e), proposed_value: String(b.e), unit: '',
      status: b.work === 'EVE Online' ? 'confirmed' : 'estimated',
      evidence_level: b.work === 'EVE Online' ? 'game' : 'estimate',
      source_url: '', source_locator: b.work === 'EVE Online' ? 'SDE 偏心率字段' : '默认/示意值',
      reasoning: b.work === 'EVE Online' ? 'SDE 直录。' : b.e === 0 ? '圆轨道假设，非观测值。' : '示意偏心率，非观测值。',
    });
  }
  if (b.iDeg !== undefined && !findingKeys.has(b.id + '|inclination')) {
    push({
      ...base, field: 'inclination', current_value: String(b.iDeg), proposed_value: String(b.iDeg), unit: 'deg',
      status: b.work === 'EVE Online' ? 'confirmed' : 'estimated',
      evidence_level: b.work === 'EVE Online' ? 'game' : 'estimate',
      source_url: '', source_locator: b.work === 'EVE Online' ? '由 SDE 位置向量构造的最小倾角轨道' : '默认 2° 或示意值',
      reasoning: b.work === 'EVE Online' ? '由 SDE 位置构造，非直接观测。' : '示意轨道面，非观测值；不用于真实历元定位。',
    });
  }
}

// findings rows
const findingRows = [];
for (const w of allWorks) {
  for (const f of w.findings ?? []) {
    const body = f.body_id ? byId.get(f.body_id) : undefined;
    const row = {
      work: w.work, continuity: f.continuity ?? continuityOf(body ?? { work: w.work, system: f.system_id, id: f.body_id }),
      system_id: f.system_id ?? body?.system ?? '', body_id: f.body_id ?? '',
      field: f.field ?? '', current_value: f.current ?? '', proposed_value: f.proposed ?? '', unit: f.unit ?? '',
      status: f.status ?? 'unresolved', evidence_level: f.evidence_level ?? 'community',
      source_url: f.source_url ?? '', source_locator: f.source_locator ?? '',
      reasoning: f.reasoning ?? '', confidence: f.confidence ?? 'medium',
      _origin: w._file,
    };
    push(row);
    findingRows.push(row);
  }
}

fs.writeFileSync(path.join(outDir, 'fiction-audit.csv'), '\ufeff' + [HEADER.join(','), ...rows.map((r) => r.map((v) => {
  const s = v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? '');
  return /[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
}).join(','))].join('\n'));

// ---------- missing bodies ----------
const MISSING_HEADER = ['work', 'continuity', 'system_id', 'suggested_id', 'name', 'type', 'parent_id', 'number', 'parameters', 'source_url', 'source_locator', 'note', 'status', 'evidence_level'];
const missingRows = [];
const seenMissing = new Set();
const existingIds = new Set([
  ...bodies.map((b) => b.id),
  ...inv.landmarks.map((l) => l.id),
  ...inv.solarBodies.map((b) => b.id),
  ...inv.deepSpaceIds.map((b) => b.id),
]);
for (const w of allWorks) {
  for (const m of w.missing ?? []) {
    const key = [w.work, m.system_id, (m.name ?? '').toLowerCase().trim()].join('|');
    if (seenMissing.has(key) || existingIds.has(m.suggested_id)) continue;
    seenMissing.add(key);
    missingRows.push({
      work: w.work, continuity: m.continuity ?? continuityOf({ work: w.work, system: m.system_id, id: m.suggested_id }),
      system_id: m.system_id, suggested_id: m.suggested_id, name: m.name, type: m.type,
      parent_id: m.parent_id ?? m.system_id, number: m.number ?? '', parameters: m.params ?? '',
      source_url: m.source_url, source_locator: m.source_locator, note: m.note ?? '',
      status: m.status ?? 'unresolved', evidence_level: m.evidence_level ?? 'community',
    });
  }
}
// auto: systems whose own note states a minimum or exact roster larger than coverage
for (const [sysId, sys] of Object.entries(a.systems)) {
  const note = sys.note ?? '';
  const m = /至少\s*(\d+)\s*颗行星/.exec(note);
  const top = bodies.filter((b) => b.system === sysId && !b.parentBody).length;
  if (m && top < Number(m[1])) {
    for (let i = top + 1; i <= Number(m[1]); i++) {
      missingRows.push({
        work: sys.work, continuity: 'Canon', system_id: sysId,
        suggested_id: `${sysId}-unnamed-planet-${i}`, name: `${sys.name} Unnamed Planet ${i}`,
        type: 'planet', parent_id: sysId, number: String(i), parameters: '半径 3400 km / 轨道示意（estimate）',
        source_url: '', source_locator: `系统说明：${note}`, note: '由系统说明的数量下限自动补齐，名称与参数待查。',
        status: 'unresolved', evidence_level: 'community',
      });
    }
  }
}
fs.writeFileSync(path.join(outDir, 'fiction-missing-bodies.csv'), '\ufeff' + [MISSING_HEADER.join(','), ...missingRows.map((r) => MISSING_HEADER.map((h) => {
  const v = r[h];
  const s = v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? '');
  return /[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
}).join(','))].join('\n'));

// ---------- stats ----------
const byStatus = {};
for (const r of rows) byStatus[r[8]] = (byStatus[r[8]] ?? 0) + 1;
const perWork = {};
for (const b of bodies) {
  const w = (perWork[b.work] ??= { work: b.work, systems: new Set(), bodies: 0, verifiedBodies: 0, corrected: 0, missing: 0, conflicts: 0, unresolved: 0, findings: 0 });
  w.bodies++;
  if (b.system) w.systems.add(b.system);
}
for (const w of allWorks) {
  const p = (perWork[w.work] ??= { work: w.work, systems: new Set(), bodies: 0, verifiedBodies: 0, corrected: 0, missing: 0, conflicts: 0, unresolved: 0, findings: 0 });
  p.findings += w.findings?.length ?? 0;
  p.missing += w.missing?.length ?? 0;
  p.conflicts += w.conflicts?.length ?? 0;
  for (const f of w.findings ?? []) {
    if (f.status === 'corrected') p.corrected++;
    if (f.status === 'unresolved') p.unresolved++;
  }
}
for (const b of bodies) {
  const p = perWork[b.work];
  if (p && (verifiedBodyIds.has(b.id) || verifiedSystemIds.has(b.system))) p.verifiedBodies++;
}
const stats = {
  generatedAt: new Date().toISOString(),
  counts: { ...a.counts, bodies: bodies.length, fictionalBodies: bodies.length },
  systemsWithBodies: new Set(bodies.map((b) => b.system)).size,
  fieldRows: rows.length,
  findingRows: findingRows.length,
  missingRows: missingRows.length,
  byStatus,
  perWork: Object.fromEntries(Object.entries(perWork).map(([k, v]) => [k, { ...v, systems: v.systems.size }])),
  findingsFiles: allWorks.map((w) => `${w.work} <- ${w._file}`),
};
// per-work status counts from the CSV rows (not just findings)
for (const r of rows) {
  const w = r[0], s = r[8];
  const p = stats.perWork[w];
  if (!p) continue;
  p.rowStatus ??= {};
  p.rowStatus[s] = (p.rowStatus[s] ?? 0) + 1;
}
fs.writeFileSync(path.join(outDir, 'stats.json'), JSON.stringify(stats, null, 1));
console.log(JSON.stringify({ fieldRows: rows.length, findingRows: findingRows.length, missingRows: missingRows.length, byStatus, works: Object.keys(perWork).length }, null, 1));


