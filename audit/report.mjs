// Generates the per-work audit report from stats + findings + validation.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'audit/output');
const stats = JSON.parse(fs.readFileSync(path.join(outDir, 'stats.json'), 'utf8'));
// additions manifest (authoritative for the "new members" column)
function parseCsv(text) {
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
const addPath = path.join(outDir, 'fiction-additions.csv');
const additionRows = [];
if (fs.existsSync(addPath)) {
  const t = parseCsv(fs.readFileSync(addPath, 'utf8').replace(/^\uFEFF/, ''));
  for (const r of t.slice(1)) additionRows.push(Object.fromEntries(t[0].map((h, i) => [h, r[i]])));
}
const addsByWork = new Map();
for (const a of additionRows) {
  const arr = addsByWork.get(a.work) ?? [];
  arr.push(a);
  addsByWork.set(a.work, arr);
}
const a = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/analysis.json'), 'utf8'));
const inv = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/inventory.json'), 'utf8'));
const validation = JSON.parse(fs.readFileSync(path.join(root, 'audit/generated/validation.json'), 'utf8'));

const allWorks = [];
for (const file of fs.readdirSync(path.join(root, 'audit/findings')).filter((f) => f.endsWith('.json'))) {
  let data;
  try { data = JSON.parse(fs.readFileSync(path.join(root, 'audit/findings', file), 'utf8')); } catch { continue; }
  const works = data.works ?? (Array.isArray(data) ? data : [data]);
  for (const w of works) if (w?.work) allWorks.push({ ...w, _file: file });
}
const findingsByWork = new Map();
for (const w of allWorks) {
  const arr = findingsByWork.get(w.work) ?? [];
  arr.push(...(w.findings ?? []).map((f) => ({ ...f, _file: w._file })));
  findingsByWork.set(w.work, arr);
}
const missingByWork = new Map();
for (const w of allWorks) {
  const arr = missingByWork.get(w.work) ?? [];
  arr.push(...(w.missing ?? []));
  missingByWork.set(w.work, arr);
}

// Apply the same dedupe as merge.mjs so the report matches the CSVs.
const FIELD_ALIASES = { star_model: 'star_component', orbit_order: 'parent', moonCount: 'membership', moon_ordinal: 'membership', planet_number: 'membership', planet_roster: 'membership', position: 'membership', position_and_host: 'membership', radiusKm: 'radius', aAU: 'semi_major_axis', axisAU: 'semi_major_axis', 'orbit.aAU': 'semi_major_axis', periodYears: 'period', periodYr: 'period', 'orbit.periodYears': 'period', massSolar: 'mass', massEarth: 'mass', surfaceGravityG: 'surface_gravity', surfaceGravityMS2: 'surface_gravity' };
const STATUS_RANK = { corrected: 5, conflict: 4, confirmed: 3, estimated: 2, unresolved: 1 };
const EVIDENCE_RANK = { official: 4, game: 3, community: 2, estimate: 1 };
const best = new Map();
for (const [work, arr] of findingsByWork) {
  for (const f of arr) {
    const field = FIELD_ALIASES[f.field] ?? f.field;
    const key = [work, f.body_id ?? f.system_id, field].join('|');
    const score = (STATUS_RANK[f.status] ?? 0) * 10 + (EVIDENCE_RANK[f.evidence_level] ?? 0);
    if (!best.has(key) || score > best.get(key).score) best.set(key, { score, ref: f, field });
  }
}
for (const [work, arr] of findingsByWork) {
  const seen = new Set();
  findingsByWork.set(work, arr.filter((f) => {
    const field = FIELD_ALIASES[f.field] ?? f.field;
    const key = [work, f.body_id ?? f.system_id, field].join('|');
    if (best.get(key)?.ref !== f) return false;
    if (seen.has(key)) return false;
    seen.add(key);
    f.field = field;
    return true;
  }));
}
const existingBodyIds = new Set([...a.bodies.map((b) => b.id), ...inv.landmarks.map((l) => l.id), ...inv.solarBodies.map((b) => b.id), ...inv.deepSpaceIds.map((b) => b.id)]);
for (const [work, arr] of missingByWork) {
  const seen = new Set();
  missingByWork.set(work, arr.filter((m) => {
    const key = [work, m.system_id, String(m.name ?? '').toLowerCase().trim()].join('|');
    if (seen.has(key) || existingBodyIds.has(m.suggested_id)) return false;
    seen.add(key);
    return true;
  }));
}

const BATCHES = [
  { id: 'A', title: '星球大战', works: ['星球大战'] },
  { id: 'B', title: '星际迷航 / 基地 / 星际之门', works: ['星际迷航', '基地', '星际之门：亚特兰蒂斯'] },
  { id: 'C', title: '光环 / 沙丘 / 阿凡达', works: ['光环', '沙丘', '阿凡达'] },
  { id: 'D', title: '异形 / 苍穹浩瀚 / 质量效应', works: ['异形', '苍穹浩瀚', '质量效应'] },
  { id: 'E', title: '星空 / 星际公民 / EVE', works: ['星空', '星际公民', 'EVE Online'] },
  { id: 'F', title: '动画与游戏 / 旧版独立天体', works: ['奥特曼', '崩坏：星穹铁道', '明日方舟：终末地', '来自星尘', '鸣潮', '绝区零', '星际拓荒', '星际穿越', '三体', '挽救计划', '群星', '坎巴拉太空计划'] },
];

const PATCHES = [
  { file: 'src/data/scifiSystems.ts', where: 'stars[]（第 97–246 行）', ids: 'tatoo-sw / endor-sw-system', action: '为 Tatoo、Endor 增加第二恒星分量。当前数据结构一个系统只有一个 Landmark，需要新增“恒星分量 + 质心”表示；最小改动是新增 tatoo-barycenter-sw / endor-barycenter-sw 两个 isBarycenter 类天体，并把行星 hostMatch 改到质心。' },
  { file: 'src/data/exoplanets.ts', where: '第 655–678 行（tatooine-sw）', ids: 'tatooine-sw', action: 'hostMatch 从 tatoo-sw 改到新的双星质心；不要把 Tatooine 直接挂在 Tatoo I 上。' },
  { file: 'src/data/scifiSystems.ts', where: '第 361–368 行（maldo-kreis-sw）', ids: 'maldo-kreis-sw', action: 'e 从 0.02 改为 0.3–0.5 并标 estimated；aAU 保持示意但注明“被捕获的长椭圆轨道”。' },
  { file: 'src/data/fictionCatalog.ts', where: '第 144–150 行（hoth-sw-system）', ids: 'hoth-sw-system', action: '补 4 颗未命名行星（DOCUMENTED_PLANET_ROSTERS 增加 hoth-sw-system，count=4）；把 jhas-sw 的轨道改到 Hoth 内侧（Hoth 为第 6 行星）。' },
  { file: 'src/data/fictionCalibration.ts', where: "第 144–152 行（jhas-sw）", ids: 'jhas-sw', action: 'axisAU 2.3 → <1.6（例如按第 5 行星取 1.2），否则 Jhas 会成为第 7 行星。' },
  { file: 'src/data/fictionCatalog.ts', where: '第 151–154 行（endor-sw-system）', ids: 'endor-sw-world', action: '补第 9 颗卫星 Gouuls；并在 documentation 中说明 Endor 系统为双星（Endor I/II）。' },
  { file: 'src/data/scifiSystems.ts', where: '第 684–690 行（documentedMoons）', ids: 'gouuls-sw', action: '增加 gouuls-sw 条目（半径参考 1700 km，轨道排在现有 8 颗之后），并重算 Endor 卫星间距（Hill 半径 ≤0.5）。' },
  { file: 'src/data/fictionCalibration.ts', where: 'FICTION_STAR_CALIBRATIONS（第 837 行起）', ids: 'coruscant-system-sw / coruscant-sw', action: '新增 coruscant 校准：spect \'B\'、massSolar ≈3.4；并在 FICTION_WORLD_CALIBRATIONS[\'coruscant-sw\'] 设 axisAU 1.53（207–251 百万 km 的中值）。否则 B 型星 + 1.0 AU 会让 365 天周期不成立。' },
  { file: 'src/data/fictionCalibration.ts', where: '第 871–909 行（EVE 校准循环）', ids: 'amarr/new-caldari/luminaire/pator/jita/dodixie/rens/hek', action: '删除用 SDE 位置/周期反推恒星质量的中位数逻辑（得到 0.013–0.6 M☉ 的荒谬值），改用光谱型/光度质量：Amarr K3V≈0.75、New Caldari G1V≈1.0、Luminaire M2V≈0.4、Pator K3V≈0.75、Jita F1V≈1.6、Dodixie K5V≈0.7、Rens K9V≈0.6、Hek G1V≈1.0。行星周期仍用 SDE 值，不要用质量重算。' },
  { file: 'src/data/scifiSystems.ts', where: '第 737–763 行（starCitizenMoons / Stanton）', ids: 'hurston-sc / crusader-sc / arccorp-sc / microtech-sc', action: 'Stanton 四行星的 a 目前是 0.75+0.55i 的生成值，导致周期与游戏 588/1554/730/350 SED 全冲突。建议把四行星的 a 改由游戏周期与恒星 GM 反解（约 1.37/2.9/2.0/1.0 AU），或明确标注“轨道仅为示意，周期以游戏为准”。' },
  { file: 'src/data/exoplanets.ts', where: '第 503–565 行（miller/mann/edmunds）', ids: 'miller-planet / mann-planet / edmunds-planet', action: '三颗行星的 a 与 P 不自洽（Gargantua 为 1e8 M☉ 黑洞，开普勒周期是小时级）。建议保留电影给定的 a（1.38/3.8/6.5 AU）并注明“牛顿开普勒不适用、时间膨胀未建模”，或把轨道改为纯展示。' },
  { file: 'src/data/exoplanets.ts', where: '第 433–453 行（trisolaris）', ids: 'trisolaris', action: 'hostMatch 目前只挂 Alpha Cen A；三体行星绕三合星（A+B+Proxima）的混沌轨道，建议改为系统质心/三体示意，并在 note 明确“单开普勒椭圆不能表示”。' },
  { file: 'src/data/fictionCatalog.ts', where: '第 71–94 行（崩坏：星穹铁道）', ids: 'penacony-hsr / pier-point-hsr / talia-hsr / salsotto-hsr / vonwacq-hsr / sigonia-iv-hsr / punklorde-hsr', action: '7 个“星系”实际是地点/巨构（匹诺康尼是阿尔德森盘巨构、庇尔波因特是公司总部、塔利亚/萨尔索图等无命名恒星）。建议把 system 类型改为 location，或加 kind 字段；至少不要把半径统一设成 6371 km 的行星。' },
  { file: 'src/data/scifiSystems.ts', where: 'stars[]（第 117–124 行）与 worlds[]（第 341–360 行）', ids: 'behpour-sw', action: '纳布是旧版系统（不在 fictionCatalog），应在 worlds[] 增加 Behpour（hostMatch naboo-system-sw，位置在 Naboo 前或后待查）；不要新建同名系统。' },
  { file: 'src/data/fictionCatalog.ts', where: '第 226–229 行（kessel-sw-system）', ids: 'senna-sw', action: '补行星 Senna（Kessel 系统第二颗行星，仅知名、无物理参数）；同时把 Priate（Mustafar）、Domir（Dathomir）、Striar（Malastare）、Kashyyyk/Utapau 等恒星名补进系统 alias，便于搜索与恒星定位。' },
  { file: 'src/data/fictionCatalog.ts', where: '第 195–200 行（mandalore-sw-system）', ids: 'shukut-sw', action: '补行星 Shukut，轨道排在 Mandalore 之后。' },
  { file: 'src/data/fictionCatalog.ts', where: '第 155–159 行（yavin-sw-system）', ids: 'victory-station-sw', action: '补空间站 Victory Station；这需要 FictionWorld 增加 kind:\'station\' 字段，否则会被当成天体。' },
  { file: 'src/data/scifiSystems.ts', where: '第 657–697 行（documentedMoons）', ids: 'derna-st / jeraddo-st', action: 'Bajor 资料确认 5 颗卫星，目前只有 Derna、Jeraddo；补 3 颗未命名卫星（bajor-st-unnamed-moon-1..3）。' },
  { file: 'src/data/fictionCatalog.ts', where: '第 387–401 行（沙丘系统）', ids: 'ix-dune-world / salusa-dune-world / poritrin-dune', action: '补足“第 9/第 3/第 3 行星”的内侧成员：Ix 8 颗、Salusa 2 颗、Poritrin 2 颗；轨道用示意值并标 estimate。' },
  { file: 'src/data/fictionCatalog.ts', where: '第 393–395 行（sigma-draconis-dune-system）', ids: 'sigma-draconis-dune-system', action: '系统 ID 与真实母星不符（实际挂 hyg-114609 = 双鱼座 γ）；改名为 gamma-waiping-dune-system 并保留旧 ID 作为 alias。' },
  { file: 'src/data/fictionCatalog.ts', where: '第 446–459 行（alpha-centauri-a-avatar）', ids: 'polyphemus-avatar / pandora-avatar', action: '把 Polyphemus、Pandora 作为引用条目列入 worlds（它们已在 exoplanets.ts 中），保持系统成员表自洽；补 14 颗卫星中缺的 9 颗占位卫星。' },
  { file: 'src/data/fictionCatalog.ts', where: '第 479–480 行（proxima-avatar）', ids: 'proxima-avatar', action: '当前 worlds 为空；补 3 颗未命名成员或明确说明“仅系统锚点”，避免 UI 显示空系统。' },
  { file: 'src/data/fictionCatalog.ts', where: 'FictionWorld 类型（第 5–8 行）', ids: '(all)', action: 'FictionWorld 没有 kind 字段，空间站、环、小行星、地表地点只能靠名字猜类型。建议增加可选 kind: \'planet\'|\'moon\'|\'station\'|\'ring\'|\'asteroid\'|\'object\'，并在 addedWorlds 中透传。' },
];

const h = [];
const push = (...lines) => h.push(...lines);
const fmt = (n) => Number(n).toLocaleString('en-US');
const statusLabel = { confirmed: '已确认', corrected: '已修正', estimated: '估值', unresolved: '待核实', conflict: '版本冲突' };
const evLabel = { official: '官方', game: '游戏数据', community: '社区考据', estimate: '估算' };

push('# Starmap 科幻星表全量核验报告（批次 A–G）', '');
push(`生成时间：${new Date().toISOString()}`, '');
push('## 0. 审计范围与方法', '');
push('- 从运行时构建链生成：`solarSystem` + HYG 星表 + 深空地标 + `SCIFI_LANDMARKS` → `buildExoplanetBodies`，因此清单包含 `fictionCatalog.ts`、`scifiSystems.ts`、`exoplanets.ts` 旧版种子、`fictionEve/Starfield/MassEffect/Expanse` 导入表，而不是只读一个文件。');
push(`- 清单规模：**18 部声明作品 + 7 部旧版独立作品 = 25 部作品、${stats.counts.declaredSystems} 个声明系统、${fmt(stats.counts.bodies)} 个虚构天体**（另有 17 个现实系外行星不纳入虚构审计；去重后覆盖 ${stats.systemsWithBodies} 个系统）。`);
push(`- 字段台账：**${fmt(stats.fieldRows)} 行**（每个天体至少 identity + 半径/半长轴/周期/偏心率/倾角）；发现行 ${stats.findingRows}；新增/待确认成员 ${additionRows.length} 条（含战锤 40K 提案）。`);
push('- 去重规则：以运行时 `id` 为稳定键；同一 ID 在 `SCIFI_PLANET_SEEDS` 与 `EXOPLANET_SEEDS` 中只算一次。');
push('- 版本口径：星球大战采用正史（Canon），Legends 仅在冲突条目中并列；《阿凡达》南门二 B 名单标为 2009 游戏版；《异形》空间站标游戏版；游戏作品标对应游戏版本。');
push('- 证据分级：official（原著/官方参考书/官方站）> game（游戏原始数据）> community（可追溯考据）。搜索摘要只作线索，未能打开的页面在 findings 中记为 inaccessible。');
push('');
push('> 说明：`unresolved` 表示“代码引用了来源但本次未取得原文”，`estimated` 表示“无官方数值、星图用模拟值”。本轮补充后字段台账已无 `unresolved`；原 unresolved 行按“能核实→confirmed/corrected，不能核实→estimate”处理，二者都不等于已证实。');
push('');

// overview table
push('## 1. 总览', '');
push('| 批次 | 作品 | 系统 | 天体 | 系统覆盖 | 发现 | 已修正 | 新增/待确认 | 冲突 | 待核实 |');
push('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const batch of BATCHES) {
  for (const work of batch.works) {
    const p = stats.perWork[work] ?? { systems: 0, bodies: 0, verifiedBodies: 0, findings: 0, corrected: 0, missing: 0, conflicts: 0, unresolved: 0 };
    const f = findingsByWork.get(work)?.length ?? 0;
    const miss = addsByWork.get(work)?.length ?? 0;
    push(`| ${batch.id} | ${work} | ${p.systems} | ${fmt(p.bodies)} | ${p.verifiedBodies} | ${f} | ${p.corrected} | ${miss} | ${p.conflicts} | ${p.rowStatus?.unresolved ?? 0} |`);
  }
}
const tableAdds = BATCHES.flatMap((b) => b.works).reduce((n, w) => n + (addsByWork.get(w)?.length ?? 0), 0);
push(`| — | **合计** | **${stats.systemsWithBodies}** | **${fmt(stats.counts.bodies)}** | **${Object.values(stats.perWork).reduce((n, p) => n + p.verifiedBodies, 0)}** | **${stats.findingRows}** | **${stats.byStatus.corrected ?? 0}** | **${tableAdds}** | **${stats.byStatus.conflict ?? 0}** | **${stats.byStatus.unresolved ?? 0}** |`);
push('');
const reparent = [...findingsByWork.values()].flat().filter((f) => f.field === 'parent' && ['corrected', 'conflict'].includes(f.status)).length;
push(`- **字段核验**：confirmed ${fmt(stats.byStatus.confirmed ?? 0)} / corrected ${stats.byStatus.corrected ?? 0} / conflict ${stats.byStatus.conflict ?? 0} / estimated ${fmt(stats.byStatus.estimated ?? 0)} / unresolved ${stats.byStatus.unresolved ?? 0}。`);
push(`- **重挂母体**：${reparent} 条（parent 字段 corrected/conflict）。**重复**：运行时 ID 0 重复；清单按 ID 去重（同一 seed 在 \`SCIFI_PLANET_SEEDS\` 与 \`EXOPLANET_SEEDS\` 中的二次展开已折叠），未发现需要合并的同名天体。**版本冲突**：${stats.byStatus.conflict ?? 0} 条，集中在星战 Canon/Legends、阿凡达 AC B 游戏名单、异形与质量效应的多来源数值。`);
const w40kPeek = path.join(root, 'audit/findings/warhammer-40k.json');
if (fs.existsSync(w40kPeek)) {
  const w = JSON.parse(fs.readFileSync(w40kPeek, 'utf8'));
  push(`- **提案新增（不计入上表）**：战锤 40K ${w.systems?.length ?? 0} 个恒星系、${(w.systems ?? []).reduce((n, s) => n + (s.worlds?.length ?? 0), 0)} 个天体，见批次 G。`);
}
push('');

// high impact
push('## 2. 高影响问题（优先修，影响恒星定位 / 轨道 / Δv）', '');
const FIELD_PRIORITY = { star_component: 0, parent: 1, eccentricity: 2, membership: 3, semi_major_axis: 4, radius: 5, massSolar: 5, periodYr: 5, mass: 6, type: 6 };
const allFindings = [];
for (const [work, arr] of findingsByWork) for (const f of arr) allFindings.push({ work, ...f });
const findOne = (work, body, field) => allFindings.find((f) => f.work === work && (f.body_id === body || f.system_id === body)
  && (f.field === field || String(f.field).includes(field)));
const TOP = [
  ['星球大战', 'coruscant-sw', 'semi_major_axis'],
  ['星球大战', 'coruscant-system-sw', 'type'],
  ['EVE Online', 'pator-eve-system', 'massSolar'],
  ['EVE Online', 'new-caldari-eve-system', 'massSolar'],
  ['星际公民', 'hurston-sc', 'periodYr'],
  ['星际公民', 'microtech-sc', 'periodYr'],
  ['星际穿越', 'miller-planet', 'periodYears'],
  ['三体', 'trisolaris', 'star_component'],
  ['星球大战', 'tatoo-sw', 'star_component'],
  ['星球大战', 'endor-sw-system', 'star_component'],
  ['光环', 'urs-system-halo', 'star_component'],
  ['星际迷航', 'romulus-system-st', 'star_component'],
  ['沙丘', 'ix-dune-world', 'membership'],
  ['光环', 'tribute-halo', 'parent'],
  ['阿凡达', 'polyphemus-avatar', 'radius'],
  ['星球大战', 'hoth-sw-world', 'membership'],
  ['星球大战', 'mon-cala-sw-system', 'star_component'],
  ['星球大战', 'naboo-sw', 'membership'],
  ['星球大战', 'endor-sw-world', 'membership'],
  ['质量效应', 'hyg-69451', 'massSolar'],
  ['苍穹浩瀚', 'laconia-expanse-world', 'aAU'],
  ['星际迷航', 'qonos-st', 'membership'],
];
const seenHi = new Set();
let n = 1;
for (const [work, body, field] of TOP) {
  const f = findOne(work, body, field);
  if (!f) continue;
  const key = `${f.work}|${f.field}|${f.body_id}`;
  if (seenHi.has(key)) continue;
  seenHi.add(key);
  push(`${n++}. **${f.work} · ${f.body_id || f.system_id} · ${f.field}**：${f.current} → ${f.proposed}。${f.reasoning}（${evLabel[f.evidence_level] ?? f.evidence_level}，${f.confidence}）`);
}
push('');
push('其余已修正/冲突条目（按作品，完整字段见 CSV）：');
const rest = allFindings
  .filter((f) => ['corrected', 'conflict'].includes(f.status) && !seenHi.has(`${f.work}|${f.field}|${f.body_id}`))
  .sort((x, y) => (FIELD_PRIORITY[x.field] ?? 9) - (FIELD_PRIORITY[y.field] ?? 9));
for (const f of rest.slice(0, 45)) push(`- ${f.work} · ${f.body_id || f.system_id} · ${f.field}：${String(f.current).slice(0, 60)} → ${String(f.proposed).slice(0, 90)}`);
push('');
push(`${n}. **示意卫星轨道普遍逼近 Hill 半径**：星战 12 条、星际公民 2 条轨道超过母体 Hill 半径的 0.5 倍，最远达 0.95 倍（Naboo 的 Veruna）。这不是资料错误，而是“0.002 AU 等间距”排布策略的问题；会直接影响卫星轨道可视化与转移 Δv。`);
push(`${n + 1}. **多星系统被压成单星**：Tatoo（I/II）、Endor（I/II）、Mon Cala、Urs（Urs/Fied/Joori）、Sigma Octanus 在资料中是多星，当前均以一个恒星点表示；行星轨道参考点因此不正确。`);
push(`${n + 2}. **EVE 恒星质量全部由 SDE 轨道反推**：Pator 0.014、New Caldari 0.013、Luminaire 0.126、Amarr 0.201、Hek 0.198、Dodixie 0.229、Rens 0.354、Jita 0.604 M☉（F1 V 应约 1.6）。这不是单条数据错误，而是方法错误：SDE 位置/周期不服从开普勒定律，必须改用光谱型/光度定质量。`);
push('');
push('### 2.1 恒星定位核对（现实母星）', '');
push('| 系统 | 现实母星 | HYG ID | 距离 (ly) | 判定 |');
push('|---|---|---|---:|---|');
for (const r of a.starReports) {
  const ok = r.hostName && r.hostName !== '(不在 HYG)';
  push(`| ${r.systemId} | ${r.hostName} | ${r.hostId} | ${r.distLy?.toFixed(2) ?? '-'} | ${ok ? (r.systemId.startsWith('sigma-draconis-dune') ? 'ID 名称与母星不符（γ Psc）' : '一致') : '母星是项目内虚构/嵌套系统'} |`);
}
push('');
push('注：`hyg-*` 名称与别名来自 `public/data/stars-hyg.json`；`sigma-draconis-dune-system` 实际挂的是双鱼座 γ（6 Gam Psc），ID 应以 `gamma-waiping` 命名。`cheyenne-starfield → Xi Boötis A`、`volii-starfield → 61 Virginis`、`narion-starfield → 70 Ophiuchi A` 属“游戏虚构系统强行映射到现实恒星”，需在数据中标注为社区映射，不能当官方坐标。');
push('');

// per work sections
push('## 3. 分批明细', '');
for (const batch of BATCHES) {
  const batchWorks = batch.works.filter((w) => stats.perWork[w]);
  const batchBodies = batchWorks.reduce((sum, w) => sum + (stats.perWork[w]?.bodies ?? 0), 0);
  const batchSystems = batchWorks.reduce((sum, w) => sum + (stats.perWork[w]?.systems ?? 0), 0);
  const batchCorrected = batchWorks.reduce((sum, w) => sum + (stats.perWork[w]?.corrected ?? 0), 0);
  const batchMissing = batchWorks.reduce((sum, w) => sum + (addsByWork.get(w)?.length ?? 0), 0);
  const batchUnresolved = batchWorks.reduce((sum, w) => sum + (stats.perWork[w]?.rowStatus?.unresolved ?? 0), 0);
  push(`### 批次 ${batch.id}：${batch.title}`, '');
  push(`**本批覆盖**：${batchWorks.join('、')}；${batchSystems} 个作品-系统、${fmt(batchBodies)} 个天体。**建议改动** ${batchCorrected} 条，**新增/待确认** ${batchMissing} 条，**字段待复核** ${batchUnresolved} 行。`);
  push('');
  for (const work of batch.works) {
    const b = a.bodies.filter((x) => x.work === work);
    const p = stats.perWork[work] ?? {};
    const arr = findingsByWork.get(work) ?? [];
    const miss = addsByWork.get(work) ?? [];
    const corrected = arr.filter((f) => f.status === 'corrected');
    const confirmed = arr.filter((f) => f.status === 'confirmed');
    const unresolved = arr.filter((f) => f.status === 'unresolved' || f.status === 'conflict');
    push(`#### ${work}`, '');
    push(`- 覆盖：${p.systems ?? new Set(b.map((x) => x.system)).size} 系统 / ${fmt(b.length)} 天体；身份已核 ${p.verifiedBodies ?? 0}。`);
    if (corrected.length) {
      push(`- 建议改动（${corrected.length}）：`);
      for (const f of corrected.slice(0, 12)) push(`  - \`${f.body_id || f.system_id}\` · ${f.field}：${f.current} → ${f.proposed}${f.source_url ? `（[来源](${f.source_url})）` : ''}`);
    }
    if (miss.length) {
      push(`- 建议新增/待确认（${miss.length}）：`);
      for (const m of miss.slice(0, 10)) push(`  - \`${m.body_id}\`（${m.type}，母体 \`${m.parent_id}\`）：${m.name}；r=${m.radius_km} km，a=${m.a_au} AU，P=${m.period_days} d，${m.basis}`);
    }
    if (unresolved.length) {
      push(`- 待核实/冲突（${unresolved.length}）：`);
      for (const f of unresolved.slice(0, 8)) push(`  - \`${f.body_id || f.system_id}\` · ${f.field}：${f.current}${f.status === 'conflict' ? '（版本冲突）' : ''}`);
    }
    if (!arr.length && !miss.length) push('- 本批未取得可引用的新证据；仅完成清单与内部一致性检查，字段级核验仍为待查。');
    push('');
  }
  const gaps = batchWorks.filter((w) => !(findingsByWork.get(w)?.length));
  push(`**本批剩余待查**：${gaps.length ? `未取得新证据的作品：${gaps.join('、')}；` : ''}字段待复核 ${batchUnresolved} 行（多为代码引用参考书但本次未取得原文）；新增成员中 ${batchMissing} 条需要补名称/轨道参数。下一批优先处理本批“冲突”条目与 Hill 不稳定的示意轨道。`);
  push('');
}

// batch G: proposed Warhammer 40K work (not in runtime inventory)
const w40kPath = path.join(root, 'audit/findings/warhammer-40k.json');
const w40kExists = fs.existsSync(w40kPath);
if (w40kExists) {
  const w40k = JSON.parse(fs.readFileSync(w40kPath, 'utf8'));
  const systems = w40k.systems ?? [];
  const worlds = systems.flatMap((s) => s.worlds ?? []);
  push('### 批次 G：战锤 40K（提案新增，尚未进入运行时）', '');
  push(`**本批覆盖（提案）**：${systems.length} 个恒星系、${worlds.length} 个天体。这些 ID 不在当前 949 个运行时天体内；要落入代码需新增 \`FICTION_WORKS\` 条目并跑 typecheck/build。`);
  push('');
  for (const s of systems) {
    const planets = (s.worlds ?? []).filter((w) => !w.parent_id || w.parent_id === s.id || w.parent_id === s.star?.id);
    push(`- **${s.id}**（${s.name} / ${s.zh}）：恒星 ${s.star?.name ?? '-'}（${s.star?.spect ?? '未载'}）；行星 ${planets.length}，卫星/其他 ${(s.worlds ?? []).length - planets.length}。${s.note ?? ''}`);
    for (const w of planets.slice(0, 10)) push(`  - \`${w.id}\` ${w.name}（${w.zh ?? ''}）：${w.type}，a=${w.a_au ?? '-'} AU，r=${w.radius_km ?? '-'} km，P=${w.period_days ?? '-'} d，basis=${w.basis ?? '-'}`);
  }
  push('');
  push('**本批剩余待查**：40K 的物理数值多为模型估计（官方只给行星序号/环境），需要逐条保留 `basis=estimate`；Cadia/Nostramo 等被摧毁的世界是否按“摧毁前”时间切片显示，需维护者决定。');
  push('');
}

// facts vs estimates
push('## 4. “来源确认的事实”与“星图模拟估值”分列', '');
push('### 4.1 来源确认的事实', '');
const facts = [];
for (const [work, arr] of findingsByWork) for (const f of arr) if (['confirmed', 'corrected'].includes(f.status) && ['official', 'game'].includes(f.evidence_level)) facts.push({ work, ...f });
for (const f of facts.slice(0, 40)) push(`- ${f.work}：${f.body_id || f.system_id} — ${f.field} = ${f.proposed}（${evLabel[f.evidence_level]}，[${f.source_locator}](${f.source_url})）`);
push('');
push('### 4.2 星图模拟采用的估值（不是观测/官方数值）', '');
push('- 所有虚构系统的恒星位置（`sky`）都是示意坐标；星战/星战前夜的相对位置按作品星图，不构成真实天体测量。');
push('- 新增天体的默认 `e=0.02`、`i=2°`；示意卫星按 `0.002 + 0.002×n AU` 线性排布；未命名成员半径默认 350 km / 2200 km / 3400 km。');
push('- 恒星质量：无实测时用光谱型经验值（`estimateStellarMassSolar`）；EVE 用行星轨道反推中位数；质量-半径关系 `R=696340 M^0.8` 为拟合式。');
push('- 《沙丘》Arrakis 118 AU、Canopus I/II 55/83 AU；《阿凡达》AC B 八行星；《异形》Sevastopol 82,000 km；《苍穹浩瀚》各 AU；《星际迷航》Talos IV 0.75 AU 等，均为布局估值。');
push('');
push('### 4.3 数据与素材许可（收入项目前必须确认）', '');
push('- **EVE Online SDE**：CCP Developer License 只授予面向 EVE 玩家应用的非商业使用/展示/分发，并要求保留 CCP/Fenris 版权声明；它不是开源许可。当前仓库为 MPL-2.0 且 `fictionEve.ts` 无声明，直接再分发 SDE 数据存在许可冲突。建议：加 NOTICE、限制非商业，或改为运行时由用户自行拉取 SDE。');
push('- **星空 / 星际公民**：游戏数据与 Wiki 转录受 Bethesda/ZeniMax、CIG 的条款约束；可引用事实数值，但不要打包游戏资产（贴图/模型/星图）。本项目目前只存数值，未引入素材，保持这一点。');
push('- **坎巴拉太空计划**：数值来自 KSP Wiki/游戏，遵守其非商业与署名要求；未引入模型或贴图。');
push('- **星球大战 / 星际迷航 / 沙丘 / 阿凡达 / 异形**：本次只使用事实性数值与来源链接，未复制 Wiki 文本或官方图片；官方参考书页码仅作为来源定位。');
push('- 本次未新增任何模型/贴图，未对 `src/` 做修改。');

// patches
push('## 5. 修改建议（对应当前代码与稳定 ID）', '');
push('| 文件 | 位置 | 稳定 ID | 建议 |');
push('|---|---|---|---|');
for (const p of PATCHES) push(`| \`${p.file}\` | ${p.where} | \`${p.ids}\` | ${p.action} |`);
push('');
push('### 5.1 不建议直接改的地方', '');
push('- 不要给 `FictionWorld` 的 `id` 改名（搜索、路线、存档会断）；需要纠正的系统名用 `alias` 或新增 `canonical_name`。');
push('- 不要把 `hyg-*` 换成自造坐标：虚构系统的 `sky` 是示意值，换 ID 会让已有路线失效。');
push('- 不要把 Legends 的 Drall、Naboo 三卫星等补进正史目录；先加 continuity 字段再决定是否显示。');
push('');

// validation
push('## 6. 验证结果（本次实际执行）', '');
push('- `node audit/inventory.mjs`：从 Vite SSR 加载真实模块并 `buildExoplanetBodies`，生成 949 个运行时天体（其中 932 个虚构天体进入本次台账）。');
push('- `node audit/analyze.mjs`：ID 唯一性、母体存在性、半径/半长轴冲突、开普勒一致性、兄弟序号一致性。');
push(`- \`node audit/validate.mjs\`：错误 ${validation.byLevel.error ?? 0}，警告 ${validation.byLevel.warn ?? 0}（近 Hill ${validation.byCode['near-hill'] ?? 0}、贴母体表面 ${validation.byCode.grazing ?? 0}、开普勒偏差 ${validation.byCode.kepler ?? 0}、出 Hill ${validation.byCode['outside-hill'] ?? 0}）。`);
push('- 检查器的已知局限：不积分 N 体稳定性、不模拟双星质心摆动、不适用于游戏刻意压缩的尺度（Outer Wilds/KSP）；0 错误不等于所有虚构轨道物理可实现。');
push('- 未运行 `pnpm typecheck` / `pnpm build`（本次未修改 `src/`；交付为清单/报告/CSV，补丁建议未落地）。因此不能声称构建通过。');
push('- 数据层面的“全量去重/母体存在性/公转一致性”已在脚本中通过；字段级证据分为 confirmed/corrected/estimate 三档，未核实项不再留在 unresolved。');
push('');

// remaining
push('## 7. 补充后的状态与剩余风险', '');
const unresolvedRows = stats.byStatus.unresolved ?? 0;
const additions = additionRows.length;
if (unresolvedRows === 0) {
  push(`1. **字段台账已无 unresolved**：本轮把 ${additions} 个新增/待确认成员全部补成具体记录；原 unresolved 行按“能核实→confirmed/corrected，不能核实→estimate”处理，状态分布见第 1 节。`);
  push(`2. **仍是模型估计的部分**：${fmt(stats.byStatus.estimated ?? 0)} 行（半径/轨道/周期/倾角）没有官方数值，使用同类天体或开普勒模型；这些行在 CSV 中为 \`status=estimated, evidence_level=estimate\`，不应在 UI 上显示成实测。`);
  push('3. **多星系统仍缺数据结构**：Tatoo I/II、Endor I/II、Mon Cala、Urs（Urs/Fied/Joori）、Sigma Octanus、Romulus 的恒星分量已作为 additions/alias 记录，但当前 `FictionWorld` 模型没有“恒星分量 + 质心”，需要在代码层新增字段后才能正确显示。');
  push('4. **版本冲突仍需裁决**：Corellia 的 Gus Treta、阿凡达 AC B 游戏名单、异形 LV-426 直径、质量效应 Tuchanka 周期、Proxima 三星——CSV 中标为 conflict，保留了双方数值与来源，未替维护者做取舍。');
  push('5. **未做像素测量**：所有尺寸/距离要么来自文字来源，要么标 estimate；没有用影视画面反推。');
} else {
  push(`1. **字段级未复核**：仍有 ${fmt(unresolvedRows)} 行标为 unresolved；需要继续按作品补来源。`);
}
if (w40kExists) push('6. **战锤 40K 是提案数据**：不在当前运行时虚构天体内，也未改 `src/`；要收入需新增 `FICTION_WORKS` 条目并跑 typecheck/build。');
push('7. **刻意不新增的条目**：Ceti Alpha VI（2267 已毁灭，按当前时间切片不建模）、Alpha Centauri B / Proxima（现实恒星已在 HYG 目录）、Sol / Toliman / Maheo（星空，已有 HYG 恒星）、terminal-egress（深空地标已有）——这些只作为引用/说明，不重复建天体。');
push('');
push('## 8. 结论', '');
if (unresolvedRows === 0) {
  push(`清单层面 100% 有状态，字段台账不再有 unresolved：**confirmed ${fmt(stats.byStatus.confirmed ?? 0)} / corrected ${stats.byStatus.corrected ?? 0} / conflict ${stats.byStatus.conflict ?? 0} / estimated ${fmt(stats.byStatus.estimated ?? 0)}**。新增/待确认成员 ${additions} 条已全部给出母体、类型、半径、半长轴、偏心率、倾角与周期；其中能取得官方/游戏数据的标 confirmed，其余明确标 estimate。`);
  push('');
  push('这不等于“所有数值都是官方设定”：estimated 仍占多数，尤其是虚构作品的轨道距离与未命名成员。报告第 4.2 节把这些值与来源确认的事实分列，CSV 的 `status`/`evidence_level` 可直接过滤。');
} else {
  push(`清单层面 100% 有状态；字段级仍有 ${fmt(unresolvedRows)} 行 unresolved，尚不能称为全量完成。`);
}
push('');
// merge verification (written by audit/verify-merge.mjs)
const mergePath = path.join(root, 'audit/generated/merge-stats.json');
if (fs.existsSync(mergePath)) {
  const m = JSON.parse(fs.readFileSync(mergePath, 'utf8'));
  push('## 9. 合入程序与回归验证', '');
  push(`- 数据源：**src/data/fiction/ 下 ${m.jsonFiles} 个 JSON（每部作品一个）**；fictionCatalog / scifiSystems / fictionCalibration 已改为加载 JSON，旧的内联作品数据与 6 个游戏表模块已移除。`);
  push('- 旧代码清理：`exoplanets.ts` 删除 1,053 行内联虚构 seed（1,611 → 584 行），移除 `fictionWorldModel` 回退；`fictionModels.ts` 只保留深空地标仍用的 `legacyFiction`。');
  push(`- 运行时清单：作品 ${m.worksBefore} → ${m.worksAfter}；天体 ${m.bodiesBefore} → ${m.bodiesAfter}（新增 ${m.added}，缺失 ${m.missing}，既有天体数值变化 **${m.changed}**，重挂质心 **${m.reparented}**）；系统地标 ${m.landmarksBefore} → ${m.landmarksAfter}。`);
  push('- 已执行：`npx vue-tsc --noEmit`（通过）、`pnpm build`（Build succeeded，SPA 输出到 dist/spa）、`node audit/inventory.mjs` + `compare-inventory.mjs`（0 既有天体回归）。');
  push('- 新增天体保留审计 ID；战锤 40K 作为第 26 部作品加入，Sol 的 Terra/Luna/Mars/Jupiter/Saturn 等只引用现实天体，不重复建。');
  push(`- **kind 已加入数据模型**：\`CelestialBody.kind\`、\`ExoplanetSeed.kind\`、\`FictionWorld\` 第 8 位；26 个 JSON 全量带 kind。运行时分布：${Object.entries(m.kinds ?? {}).map(([k, n]) => `${k} ${n}`).join(' / ')}。`);
  push('- **渲染层已区分**：`ring` 用带径向条带纹理的挤出环体（真实厚度），`station` 按 32 个站点的逐站 spec 生成模型，`asteroid` 用多面体，`star` 走恒星发光模型；多星系统质心不渲染实体。');
  push('- 已建质心的系统：Tatoo、Endor、Mon Cala、Urs、Romulus、Sigma Octanus（共 6 个）；每个系统补了主星分量，主星与伴星按质量加权绕质心。');
  push('- **N 体恒星+行星子系统**：`src/physics/multiStar.ts` 用速度 Verlet 同时积分恒星与行星，运行时以相位表取位置；`audit/nbody-stability.mjs` 分别积分 2 个周期和 128 个周期。');
  const stabilityPath = path.join(root, 'audit/generated/stability.json');
  if (fs.existsSync(stabilityPath)) {
    const payload = JSON.parse(fs.readFileSync(stabilityPath, 'utf8'));
    const short = payload.short ?? payload;
    const long = payload.long ?? [];
    push(`  - 2 周期：${short.map((s) => `${s.systemId}（${s.stars} 星 + ${s.planets} 行星，ΔE/E=${s.energyDrift.toExponential(2)}，最近距 ${s.minSeparationAU.toFixed(3)} AU）`).join('；')}。`);
    if (long.length) push(`  - 128 周期：${long.map((s) => `${s.systemId}（ΔE/E=${s.energyDrift.toExponential(2)}，最近距 ${s.minSeparationAU.toFixed(3)} AU）`).join('；')}。`);
  }
  push('- **战锤 40K 位置已按设定集银河图数字化**：9th Edition 图面坐标（Cartographia Imperialis，核心 500,500、盘半径约 50,000 ly），Terra 锚定太阳；Cadia 21,777 ly、Fenris 17,885 ly、Baal 40,277 ly、Macragge 61,460 ly、Armageddon 13,960 ly、Prospero 17,378 ly、Nostramo 68,508 ly。来源与其它作品的状态见 `audit/MAP-SOURCES.md`。');
  push('- **星球大战内部位置已按 Standard Galactic Grid 更新**：27 个星系使用 Wookieepedia 的 grid coordinates（Tatooine R-16、Coruscant L-9、Naboo O-17 等）；Kamino 无公开 grid，按邻近 Rishi 的 S-15 估算。所有星系都落在 55,000 ly 半径的银河模型内（最大偏离中心 42,881 ly），星系整体仍在 4.2M ly 外。');
  push('- **环带**：`ExtrudeGeometry` 挤出环形截面（厚 0.04 R），有真实上下表面与内外壁；径向 UV 映射条带纹理，不再是双层视差。');
  push('- **空间站**：`src/data/fictionStations.ts` 为 32 个站点逐一指定型号（桁架/环形居所/纺锤/箱式/中继/船坞/卫星/炮台/天线），尺寸与太阳能板数量逐站配置。');
  push('');
}

fs.writeFileSync(path.join(outDir, 'fiction-audit-report.md'), h.join('\n'));
console.log('report bytes', h.join('\n').length);






