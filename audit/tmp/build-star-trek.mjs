// Builds audit/findings/complete-star-trek.json from Memory Alpha wikitext
// (fetched into audit/tmp/st/*.txt) for work 星际迷航.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const AU = 149_597_870.7; // km
const MU_SUN = 1.32712440018e11; // km^3/s^2
const MU_EARTH = 398_642.79; // km^3/s^2, same value the audit uses for Earth-mass bodies
const DAY = 86_400;

function muFromOrbit(aAU, periodDays) {
  const a = aAU * AU;
  const p = periodDays * DAY;
  return (4 * Math.PI ** 2 * a ** 3) / p ** 2;
}
function periodDays(aAU, muHost) {
  const a = aAU * AU;
  return (2 * Math.PI * Math.sqrt(a ** 3 / muHost)) / DAY;
}
function hillKm(aParentAU, muParent, muStar) {
  return aParentAU * AU * Math.cbrt(muParent / (3 * muStar));
}

// Host-star GM values, cross-checked against the periods already in the catalog.
const MU = {
  'hyg-19799': muFromOrbit(0.54, 166.136), // 40 Eridani A, from Vulcan's catalog orbit
  'hyg-37173': muFromOrbit(0.75, 204.793), // Procyon A, from the Andorian gas giant's orbit
  'hyg-103879': muFromOrbit(0.75, 304.869), // 61 Cygni A
  'klingon-system-st': 0.75 * MU_SUN, // K-type primary per the system landmark
  'romulus-system-st': MU_SUN,
  'bajor-system-st': MU_SUN, // B'hava'el
  'ceti-alpha-st-system': MU_SUN,
  'talos-st-system': MU_SUN,
  'galorndon-st-system': MU_SUN,
  'betazed-st-system': 1.01 * MU_SUN,
};
// GM of the moon-hosting bodies (from audit/generated/analysis.json).
const MU_BODY = {
  'bajor-st': 398_642.79,
  'tkhut-st': MU_EARTH, // class G companion of Vulcan, assumed 1 Earth mass
  'galorndon-core-st-world': 42_817.88,
  'betazed-st-world': 358_192.14,
};
const R_BODY = {
  'bajor-st': 6371,
  'tkhut-st': 6000,
  'galorndon-core-st-world': 3389.5,
  'betazed-st-world': 6148,
};

const API = (page) =>
  `https://memory-alpha.fandom.com/api.php?action=parse&page=${page}&format=json&prop=wikitext&section=0`;
const P = {
  bajor: API('Bajor'),
  bajoran: API('Bajoran_system'),
  andorian: API('Andorian_system'),
  tkhut: API('T%27Khut'),
  tkhutMoon: API('T%27Khut_moon'),
  eridaniA: API('40_Eridani_A'),
  qonosSystem: API("Qo%27noS_system"),
  qonos: API("Qo%27noS"),
  romulusSystem: API('Romulus_system'),
  cetiStar: API('Ceti_Alpha_star_system'),
  cetiV: API('Ceti_Alpha_V'),
  galorndon: API('Galorndon_Core'),
  talosI: API('Talos_I'),
  talosII: API('Talos_II'),
  talosIII: API('Talos_III'),
  talosIV: API('Talos_IV'),
  betazed: API('Betazed'),
  risa: API('Risa'),
  ferenginar: API('Ferenginar'),
};

// Fields: system, id, name, zh, type, parent, r, a, [basis, url, locator, note]
const rows = [
  // ---- Bajor: three moons attested only by count (moons 1-3; Derna is 4th, Jeraddo 5th)
  {
    system: 'bajor-system-st', id: 'bajor-moon-i-st', name: "Bajor's first moon", zh: '贝久第一卫星',
    type: 'moon', parent: 'bajor-st', r: 500, a: 0.0015,
    url: P.bajor, locator: "Infobox satellites: 'Derna', 'Jeraddo', 'Three additional moons'; lead: 'had five moons, including Derna and Jeraddo'",
    note: 'canon 未命名；Bajor 共 5 颗卫星，Derna 为第 4、Jeraddo 为第 5，此颗按最内侧槽位排布；半径按 Derna 量级取 500 km。',
  },
  {
    system: 'bajor-system-st', id: 'bajor-moon-ii-st', name: "Bajor's second moon", zh: '贝久第二卫星',
    type: 'moon', parent: 'bajor-st', r: 500, a: 0.0020,
    url: P.bajor, locator: "Infobox satellites: 'Three additional moons'; body: 'five moons'",
    note: 'canon 未命名；三颗未命名卫星的第 2 颗，轨道排在 Derna（0.003 AU）以内；半径为示意值。',
  },
  {
    system: 'bajor-system-st', id: 'bajor-moon-iii-st', name: "Bajor's third moon", zh: '贝久第三卫星',
    type: 'moon', parent: 'bajor-st', r: 500, a: 0.0025,
    url: P.bajor, locator: "Infobox satellites: 'Three additional moons'; body: 'five moons'",
    note: 'canon 未命名；三颗未命名卫星的第 3 颗，紧邻 Derna 轨道内侧；半径为示意值。',
  },

  // ---- Procyon (Andorian system): V is the fifth planet, so I-IV exist; the ringed gas giant is taken as I
  {
    system: 'andoria-st-system', id: 'procyon-ii-st', name: 'Procyon II', zh: '南河三 II',
    type: 'planet', parent: 'hyg-37173', r: 5000, a: 1.2,
    url: P.andorian, locator: "Sidebar planets: 'Andorian gas giant (moon Andoria)', 'Procyon V', 'and at least three other planets'",
    note: 'canon 未命名；Procyon V 为第 5 行星，故 I–IV 必然存在。气态巨行星（andor-st，0.75 AU）占第 1 槽位，本颗为第 2 行星。',
  },
  {
    system: 'andoria-st-system', id: 'procyon-iii-st', name: 'Procyon III', zh: '南河三 III',
    type: 'planet', parent: 'hyg-37173', r: 5000, a: 1.7,
    url: P.andorian, locator: "Sidebar planets: 'Procyon V and at least three other planets'",
    note: 'canon 未命名；位于气态巨行星与 Procyon V 之间的示意轨道。',
  },
  {
    system: 'andoria-st-system', id: 'procyon-iv-st', name: 'Procyon IV', zh: '南河三 IV',
    type: 'planet', parent: 'hyg-37173', r: 6000, a: 2.1,
    url: P.andorian, locator: "Sidebar planets: 'Procyon V and at least three other planets'",
    note: 'canon 未命名；紧邻 Procyon V 内侧，半径按类地/亚巨行星量级取 6000 km。',
  },
  {
    system: 'andoria-st-system', id: 'procyon-v-st', name: 'Procyon V', zh: '南河三 V',
    type: 'planet', parent: 'hyg-37173', r: 6300, a: 2.5,
    url: P.andorian, locator: "Sidebar planets: 'Procyon V'; lead (Procyon V page): 'fifth planet in the Andorian system'",
    note: '系统第 5 行星；26 世纪“Procyon V 战役”发生地。0.75 AU 的 andor-st 是第 1 行星。',
  },

  // ---- 40 Eridani A / Vulcan system
  {
    system: 'hyg-19799', id: 'tkhut-st', name: "T'Khut", zh: '提库特',
    type: 'planet', parent: 'hyg-19799', r: 6000, a: 0.54,
    url: P.tkhut, locator: "Sidebar: type=Planet, class=G, location 'In orbit of 40 Eridani A', satellites='T'Khut moon'; lead: 'binary pair with Ni'Var, both of which orbited the star 40 Eridani A'",
    note: '与 Ni\'Var（瓦肯）组成双行星，共用 0.54 AU 的质心轨道（与 vulcan-startrek 同轨道，非独立轨道）；G 型、无人居住。',
  },
  {
    system: 'hyg-19799', id: 'tkhut-moon-st', name: "T'Khut moon", zh: '提库特卫星',
    type: 'moon', parent: 'tkhut-st', r: 800, a: 0.0025,
    url: P.tkhutMoon, locator: "Sidebar: type=Moon, class=D, location 'In orbit of T'Khut'; lead: 'the class D moon of the planet T'Khut'",
    note: 'D 型卫星；瓦肯本身无卫星，这是双行星系统中唯一的天然卫星；0.0025 AU 在母体 0.5 Hill 半径（约 0.0029 AU）以内。',
  },
  {
    system: 'hyg-19799', id: '40-eri-a-i-st', name: '40 Eridani A I', zh: '波江座40 A I',
    type: 'planet', parent: 'hyg-19799', r: 5000, a: 0.30,
    url: P.eridaniA, locator: "Lead: 'there were three planets – the binary planets Ni'Var and T'Khut and 40 Eridani A I – and a dwarf planet – Delta Vega'",
    note: '最内侧行星，位于 0.54 AU 的双行星轨道以内；canon 未给出半径，取 5000 km 示意值。',
  },
  {
    system: 'hyg-19799', id: 'delta-vega-vulcan-st', name: 'Delta Vega (Vulcan system)', zh: '德尔塔维加（瓦肯星系）',
    type: 'planet', parent: 'hyg-19799', r: 2500, a: 3.0,
    url: P.eridaniA, locator: "Lead: 'a dwarf planet – Delta Vega'; Delta Vega page sidebar: class=M, type=Planet, 'In orbit of 40 Eridani A'",
    note: '与银河障壁附近的同名行星无关。40 Eridani A 条目称其为矮行星，自身条目称 M 型行星；半径取矮行星量级 2500 km，轨道为示意值。',
  },
  {
    system: 'hyg-19799', id: 'vulcan-asteroid-belt-st', name: 'Vulcan system asteroid belt', zh: '瓦肯星系小行星带',
    type: 'asteroid', parent: 'hyg-19799', r: 1, a: 9.0,
    url: P.eridaniA, locator: "Lead: 'On the outer reaches of the star's system, there was an asteroid belt that acted as a boundary between this system and 40 Eridani B/C'",
    note: '系统外缘小行星带，作为 40 Eridani A 行星系统与 B/C 双星的边界；以单一天体标记表示，半径 1 km 仅为占位。',
  },

  // ---- Qo'noS: third planet, two inner members
  {
    system: 'klingon-system-st', id: 'qonos-i-st', name: "Qo'noS I", zh: '克罗诺斯 I',
    type: 'planet', parent: 'klingon-system-st', r: 5000, a: 0.30,
    url: P.qonosSystem, locator: "Sidebar satellites: 'Qo'noS III' and 'at least 2 other planets'; Qo'noS page: 'the third planet in the Qo'noS system'",
    note: 'canon 未命名；Qo\'noS 为第 3 行星（0.93 AU），故内侧至少有 I、II 两颗。',
  },
  {
    system: 'klingon-system-st', id: 'qonos-ii-st', name: "Qo'noS II", zh: '克罗诺斯 II',
    type: 'planet', parent: 'klingon-system-st', r: 5000, a: 0.60,
    url: P.qonosSystem, locator: "Sidebar satellites: 'Qo'noS III and at least 2 other planets'",
    note: 'canon 未命名；位于 Qo\'noS I 与 Qo\'noS III（0.93 AU）之间的示意轨道。',
  },

  // ---- Romulus: second planet, one inner and at least one outer member
  {
    system: 'romulus-system-st', id: 'romulus-i-st', name: 'Romulus I (inner planet)', zh: '罗穆卢斯 I（内行星）',
    type: 'planet', parent: 'romulus-system-st', r: 5000, a: 0.60,
    url: P.romulusSystem, locator: "Sidebar planets: 'One inner planet', 'Romulus', 'Remus', 'At least one outer planet'",
    note: 'canon 未命名；Romulus 为第 2 行星（1.13 AU），其内侧还有一颗行星，否则罗穆卢斯会被渲染成第 1 行星。',
  },
  {
    system: 'romulus-system-st', id: 'romulus-outer-st', name: 'Romulus system outer planet', zh: '罗穆卢斯星系外行星',
    type: 'planet', parent: 'romulus-system-st', r: 6000, a: 2.5,
    url: P.romulusSystem, locator: "Sidebar planets: 'At least one outer planet'",
    note: 'canon 未命名；位于 Remus（1.24 AU）之外，说明系统延伸到 Remus 以外。',
  },

  // ---- Ceti Alpha: V is the fifth planet; I-IV are the inner members. VI destroyed, not modelled.
  {
    system: 'ceti-alpha-st-system', id: 'ceti-alpha-i-st', name: 'Ceti Alpha I', zh: '塞蒂阿尔法一号',
    type: 'planet', parent: 'ceti-alpha-st-system', r: 5000, a: 0.15,
    url: P.cetiStar, locator: "Sidebar planets: 'Ceti Alpha IV', 'Ceti Alpha V', 'Ceti Alpha VI', 'and at least 3 other planets'",
    note: 'canon 未命名；Ceti Alpha V（0.75 AU）为第 5 行星，I–IV 为内侧成员。',
  },
  {
    system: 'ceti-alpha-st-system', id: 'ceti-alpha-ii-st', name: 'Ceti Alpha II', zh: '塞蒂阿尔法二号',
    type: 'planet', parent: 'ceti-alpha-st-system', r: 5000, a: 0.30,
    url: P.cetiStar, locator: "Sidebar planets: 'Ceti Alpha IV, Ceti Alpha V, Ceti Alpha VI and at least 3 other planets'",
    note: 'canon 未命名；内侧第 2 行星，半径为示意值。',
  },
  {
    system: 'ceti-alpha-st-system', id: 'ceti-alpha-iii-st', name: 'Ceti Alpha III', zh: '塞蒂阿尔法三号',
    type: 'planet', parent: 'ceti-alpha-st-system', r: 5000, a: 0.45,
    url: P.cetiStar, locator: "Sidebar planets: 'Ceti Alpha IV, Ceti Alpha V, Ceti Alpha VI and at least 3 other planets'",
    note: 'canon 未命名；内侧第 3 行星，半径为示意值。',
  },
  {
    system: 'ceti-alpha-st-system', id: 'ceti-alpha-iv-st', name: 'Ceti Alpha IV', zh: '塞蒂阿尔法四号',
    type: 'planet', parent: 'ceti-alpha-st-system', r: 5000, a: 0.62,
    url: P.cetiStar, locator: "Sidebar planets: 'Ceti Alpha IV' (explicitly named); 'Ceti Alpha V', 'Ceti Alpha VI', 'at least 3 other planets'",
    note: 'canon 明确列名；位于 Ceti Alpha V（0.75 AU）以内。Ceti Alpha VI 已于 2267 年前毁灭，未建模。',
  },

  {
    system: 'ceti-alpha-st-system', id: 'ceti-alpha-vi-st', name: 'Ceti Alpha VI (debris field)', zh: '塞蒂阿尔法六号（残骸带）',
    type: 'asteroid', parent: 'ceti-alpha-st-system', r: 1, a: 1.0,
    url: P.cetiStar, locator: "Sidebar planets: 'Ceti Alpha VI'; status: 'Intact, albeit missing one planet'; Ceti Alpha V page: 'its orbit shifted' after the destruction",
    note: '原第 6 行星，2267 年前已毁灭（2285 年时系统“少了一颗行星”）。此处按残骸带标记（asteroid、r=1 km）而非行星建模；若需 2267 年前的状态，应另建 epoch 快照。',
  },

  // ---- Galorndon Core: at least one moon
  {
    system: 'galorndon-st-system', id: 'galorndon-core-moon-1-st', name: 'Galorndon Core moon', zh: '加洛恩登核心星卫星',
    type: 'moon', parent: 'galorndon-core-st-world', r: 600, a: 0.0015,
    url: P.galorndon, locator: "Sidebar satellites: 'At least one moon'; lead: 'It had at least one moon'",
    note: 'canon 未命名；母星半径 3390 km，0.0015 AU 大于母星半径且在 0.5 Hill 半径（约 0.0018 AU）以内。',
  },

  // ---- Talos: I-IV documented; I and II have on-screen distances
  {
    system: 'talos-st-system', id: 'talos-i-st', name: 'Talos I', zh: '塔洛斯一号',
    type: 'planet', parent: 'talos-st-system', r: 3400, a: 1.0,
    url: P.talosI, locator: "Body: 'located over one astronomical unit from the stars at the system's center' (TOS production art)",
    note: '第 1 行星；剧中内系统图显示距系统中心 1 AU 余，取 1.0 AU。B 类行星，半径 3400 km 为示意值。',
  },
  {
    system: 'talos-st-system', id: 'talos-ii-st', name: 'Talos II', zh: '塔洛斯二号',
    type: 'planet', parent: 'talos-st-system', r: 3400, a: 1.8,
    url: P.talosII, locator: "Body: 'located at 1.8 astronomical units from the stars at the system's center' (TOS production art)",
    note: '第 2 行星，剧中内系统图明确 1.8 AU。H 类行星，半径 3400 km 为示意值。',
  },
  {
    system: 'talos-st-system', id: 'talos-iii-st', name: 'Talos III', zh: '塔洛斯三号',
    type: 'planet', parent: 'talos-st-system', r: 6000, a: 2.4,
    url: P.talosIII, locator: "Sidebar: satellites='A ring system', status='Habitable'; lead: 'the inhabited ringed third planet'",
    note: '第 3 行星，有环、可居住，位于 Talos II（1.8 AU）之外。注意：catalog 现把 Talos IV 放在 0.75 AU，应移到 2.4 AU 以外。',
  },

  // ---- Betazed: three moons
  {
    system: 'betazed-st-system', id: 'betazed-moon-a-st', name: 'Betazed Moon A', zh: '贝塔泽德卫星 A',
    type: 'moon', parent: 'betazed-st-world', r: 800, a: 0.0020,
    url: P.betazed, locator: "Sidebar planet: satellites='Three moons'",
    note: 'canon 未命名；Betazed 有三颗卫星，此颗为内侧第 1 颗；半径与轨道为示意值。',
  },
  {
    system: 'betazed-st-system', id: 'betazed-moon-b-st', name: 'Betazed Moon B', zh: '贝塔泽德卫星 B',
    type: 'moon', parent: 'betazed-st-world', r: 600, a: 0.0030,
    url: P.betazed, locator: "Sidebar planet: satellites='Three moons'",
    note: 'canon 未命名；三颗卫星的第 2 颗；半径与轨道为示意值。',
  },
  {
    system: 'betazed-st-system', id: 'betazed-moon-c-st', name: 'Betazed Moon C', zh: '贝塔泽德卫星 C',
    type: 'moon', parent: 'betazed-st-world', r: 700, a: 0.0045,
    url: P.betazed, locator: "Sidebar planet: satellites='Three moons'",
    note: 'canon 未命名；三颗卫星的最外侧一颗；半径与轨道为示意值。',
  },
];

const additions = rows.map((x) => {
  const muHost = MU[x.parent] ?? MU_BODY[x.parent];
  if (!muHost) throw new Error(`no GM for ${x.parent}`);
  return {
    system_id: x.system,
    suggested_id: x.id,
    name: x.name,
    zh: x.zh,
    type: x.type,
    parent_id: x.parent,
    radius_km: x.r,
    a_au: x.a,
    e: 0,
    i_deg: 0,
    period_days: Number(periodDays(x.a, muHost).toPrecision(8)),
    basis: 'community',
    source_url: x.url,
    source_locator: x.locator,
    note: x.note,
  };
});

const resolutions = [
  {
    work: '星际迷航', body_id: 'betazed-st-world', field: 'identity', status: 'confirmed',
    proposed_value: 'planet; parent=betazed-st-system', unit: '',
    evidence_level: 'community', source_url: P.betazed,
    source_locator: "Sidebar planet: type=Planet, class=M; lead: 'was an inhabited Class M planet in the Beta Zeta system'",
    reasoning: 'Memory Alpha 贝塔泽德条目明确其为 Beta Zeta 星系中的 M 型行星，与 catalog 的 planet/parent 一致；原先仅因未取到原文而挂起。',
    confidence: 0.95,
  },
  {
    work: '星际迷航', body_id: 'betazed-st-world', field: 'radius', status: 'confirmed',
    proposed_value: 6148, unit: 'km',
    evidence_level: 'community', source_url: P.betazed,
    source_locator: "Sidebar planet: diameter='12,296 kilometers'",
    reasoning: '信息框给出直径 12,296 km，除以 2 即 6,148 km，与 catalog 现用半径完全一致，故改为已确认。',
    confidence: 0.95,
  },
  {
    work: '星际迷航', body_id: 'ferenginar-st-world', field: 'identity', status: 'confirmed',
    proposed_value: 'planet; parent=ferenginar-st-system', unit: '',
    evidence_level: 'community', source_url: P.ferenginar,
    source_locator: "Sidebar planet: type=Planet, class=M, location=Ferenginar system; lead: 'was an inhabited Class M planet in the Ferenginar system'",
    reasoning: 'Memory Alpha 条目确认费伦吉纳为费伦吉纳星系中的 M 型行星（费伦吉人母星），identity 与 catalog 一致。',
    confidence: 0.95,
  },
  {
    work: '星际迷航', body_id: 'risa-st-world', field: 'identity', status: 'confirmed',
    proposed_value: 'planet; parent=risa-st-system', unit: '',
    evidence_level: 'community', source_url: P.risa,
    source_locator: "Sidebar planet: type=Planet, class=M, location='In orbit of Epsilon Ceti B / Risa system'; lead: 'was an inhabited Class M Federation planet'",
    reasoning: 'Memory Alpha 确认瑞萨为 M 型行星，绕 Epsilon Ceti B；catalog 用 risa-st-system 表示该系统，parent 一致。',
    confidence: 0.95,
  },
  {
    work: '星际迷航', body_id: 'risa-moon-a-st', field: 'identity', status: 'confirmed',
    proposed_value: 'moon; parent=risa-st-world', unit: '',
    evidence_level: 'community', source_url: P.risa,
    source_locator: "Sidebar planet: satellites='Two moons' (Risa moons 001); lead: 'This planet and its moons orbited the star Epsilon Ceti B'",
    reasoning: 'Memory Alpha 明确瑞萨有“两颗卫星”，catalog 的两颗卫星与 parent 关系成立；具体尺寸未记载，保留示意半径。',
    confidence: 0.9,
  },
  {
    work: '星际迷航', body_id: 'risa-moon-b-st', field: 'identity', status: 'confirmed',
    proposed_value: 'moon; parent=risa-st-world', unit: '',
    evidence_level: 'community', source_url: P.risa,
    source_locator: "Sidebar planet: satellites='Two moons'; body: 'Risa moons 001'",
    reasoning: '同上：瑞萨确有两颗卫星，本节把第二颗标为已确认；删除场景另提到三颗，但不属于屏幕正史。',
    confidence: 0.9,
  },
];

// ---------- validation ----------
// reference semi-major axis of each moon's parent (for Hill radius)
const MU_REF = {
  'bajor-st': 1.23,
  'tkhut-st': 0.54,
  'galorndon-core-st-world': 0.75,
  'betazed-st-world': 3.154,
};
const problems = [];
const ids = new Set();
const fam = new Map();
for (const a of additions) {
  for (const k of ['system_id', 'suggested_id', 'name', 'zh', 'type', 'parent_id', 'radius_km', 'a_au', 'e', 'i_deg', 'period_days', 'basis', 'source_url', 'source_locator', 'note']) {
    if (a[k] === null || a[k] === undefined || a[k] === '') problems.push(`${a.suggested_id}: empty ${k}`);
  }
  if (ids.has(a.suggested_id)) problems.push(`duplicate id ${a.suggested_id}`);
  ids.add(a.suggested_id);
  if (a.type === 'moon') {
    const key = a.parent_id;
    const famKey = `${a.system_id}|${a.parent_id}`;
    const parentIsStar = Boolean(MU[a.parent_id]);
    if (parentIsStar) problems.push(`${a.suggested_id}: moon parent is a star`);
    const muStar = MU[a.system_id];
    const muP = MU_BODY[a.parent_id];
    const rP = R_BODY[a.parent_id];
    if (!muP || !rP || !muStar) { problems.push(`${a.suggested_id}: no parent data`); continue; }
    const aKm = a.a_au * AU;
    if (aKm <= rP) problems.push(`${a.suggested_id}: a <= parent radius`);
    const halfHill = 0.5 * hillKm(MU_REF[a.parent_id], muP, muStar);
    if (aKm >= halfHill) problems.push(`${a.suggested_id}: a >= 0.5 Hill (${(halfHill / AU).toFixed(5)} AU)`);
    fam.set(famKey, [...(fam.get(famKey) ?? []), a]);
  } else if (a.type === 'planet' || a.type === 'asteroid') {
    const famKey = `${a.system_id}|${a.parent_id}`;
    fam.set(famKey, [...(fam.get(famKey) ?? []), a]);
  }
}

// re-run moon checks now that MU_REF exists
for (const a of additions.filter((x) => x.type === 'moon')) {
  const muStar = MU[a.system_id];
  const muP = MU_BODY[a.parent_id];
  const aKm = a.a_au * AU;
  const halfHill = 0.5 * hillKm(MU_REF[a.parent_id], muP, muStar);
  if (aKm >= halfHill) problems.push(`${a.suggested_id}: a >= 0.5 Hill (${(halfHill / AU).toFixed(5)} AU)`);
}

// ordinal ordering per family
for (const [key, list] of fam) {
  const sorted = [...list].sort((x, y) => x.a_au - y.a_au);
  const ord = list.map((x) => x.suggested_id).sort();
  // just report the physical order for eyeballing
  console.log(key, '=>', sorted.map((x) => `${x.suggested_id}@${x.a_au}`).join(' < '));
}

const out = { work: '星际迷航', additions, resolutions };
fs.mkdirSync(path.join(root, 'audit/findings'), { recursive: true });
fs.writeFileSync(path.join(root, 'audit/findings/complete-star-trek.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');

console.log('\nadditions', additions.length, 'resolutions', resolutions.length);
console.log('problems', problems.length ? problems : 'none');
for (const a of additions) {
  console.log(a.suggested_id.padEnd(26), a.type.padEnd(8), `a=${a.a_au}`, `r=${a.radius_km}`, `P=${a.period_days}d`);
}


