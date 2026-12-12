// Builds audit/findings/warhammer-40k.json + warhammer-40k.proposed.ts
// Source opened: warhammer40k.fandom.com MediaWiki API (section=0 + full page).
// Lexicanum is Cloudflare-blocked from this host; see "inaccessible".
import fs from 'node:fs';

const api = (page) =>
  `https://warhammer40k.fandom.com/api.php?action=parse&page=${encodeURIComponent(page)}&format=json&prop=wikitext&redirects=1`;

const S = {
  sol: api('Sol System'), terra: api('Terra'), luna: api('Luna'), mars: api('Mars'),
  jupiter: api('Jupiter'), cadia: api('Cadia'), gate: api('Cadian Gate'), eye: api('Eye of Terror'),
  fenris: api('Fenris'), fenrisSys: api('Fenris System'), baal: api('Baal'),
  macragge: api('Macragge'), ultramar: api('Ultramar'), talasa: api('Talasa Prime'),
  armageddon: api('Armageddon'), prospero: api('Prospero'), nostramo: api('Nostramo'),
};

const ALL_EST = ['radius_km', 'a_au', 'e', 'i_deg', 'period_days'];

function w(o) {
  return {
    id: o.id, name: o.name, zh: o.zh, type: o.type,
    parent_id: o.parent ?? '', order: o.order,
    radius_km: o.r, a_au: o.a, e: o.e, i_deg: o.i, period_days: o.p,
    moons: { named: o.named ?? [], count: o.cnt ?? (o.named ? o.named.length : 0) },
    source_url: o.src, source_locator: o.loc, basis: o.basis ?? 'estimate',
    estimated_fields: o.est ?? ALL_EST, note: o.note,
  };
}

const systems = [];

/* ───────────────────────── 1. Sol / Terra ───────────────────────── */
systems.push({
  id: 'sol-system-40k',
  name: 'Sol System',
  zh: '太阳系（泰拉星系）',
  note: '人类的母星系与帝国首都所在。40k 设定把真实太阳系的天体直接沿用：Terra=地球、Luna=月球、Mars=火星、Jupiter=木星、Saturn=土星。来源明确"共有八颗主行星"，并逐一列出水星到海王星及谷神星的 40k 面貌。',
  star: {
    name: 'Sol', spect: 'G2V', mass_solar: 1.0, radius_km: 695700,
    companions: [],
    source_url: S.sol,
    source_locator: '首段："named after its sun, Sol"；"eight major planets"',
    basis: 'estimate',
    note: '40k 未给恒星参数；按真实太阳取值（G2V，1 M☉，R=695,700 km）。',
  },
  objects: [
    { name: 'Imperial Palace', zh: '帝皇宫殿', kind: 'location', source_url: S.terra, source_locator: 'Terra："The Imperial Palace alone employed an entire mountain range -- the Himalazias"', basis: 'community', note: '建在喜马拉雅山脉基座上的宫殿群，是泰拉地表的地点，不是独立天体。' },
    { name: 'Phalanx', zh: '方阵（帝国之拳移动要塞）', kind: 'ship', source_url: S.sol, source_locator: 'The Solar Fastness："the Imperial Fists\' mighty mobile battle station Phalanx hanging in geostationary orbit above Terra"', basis: 'community', note: '帝国之拳的巨型移动战斗空间站，常驻泰拉同步轨道；是舰船/要塞，不是天体。' },
    { name: 'Jovian Shipyards', zh: '木卫星船坞', kind: 'station', source_url: S.jupiter, source_locator: '首段：Jovian Shipyards "centred on Ganymede"', basis: 'community', note: '以盖尼米德为中心的轨道船坞群，帝国主要造舰设施之一。' },
    { name: 'Ring of Iron', zh: '铁环（火星轨道环）', kind: 'station', source_url: S.sol, source_locator: 'Mars 条目："its equatorial Ring of Iron"', basis: 'community', note: '火星赤道上空的轨道工业环。' },
    { name: 'Mandeville Point', zh: '曼德维尔点', kind: 'region', source_url: S.sol, source_locator: 'The Solar Fastness："the Mandeville Point -- that region of a star system\'s outer boundaries"', basis: 'community', note: '亚空间跃迁的安全边界；星系尺度概念，非天体。' },
    { name: 'Battlefleet Solar', zh: '太阳舰队', kind: 'fleet', source_url: S.sol, source_locator: '首段："guarded by Battlefleet Solar"', basis: 'community', note: '帝国最大的舰队编制，防区覆盖太阳系与太阳星区。' },
  ],
  worlds: [
    w({ id: 'mercury-40k', name: 'Mercury', zh: '水星', type: 'terrestrial', order: 1, r: 2440, a: 0.387, e: 0.2056, i: 7.0, p: 87.97, src: S.sol, loc: 'Notable Planets: Mercury（Mining World，靠近 Sol）', basis: 'estimate', note: '40k 中为死寂世界兼采矿世界；轨道与半径为真实水星值。' }),
    w({ id: 'venus-40k', name: 'Venus', zh: '金星', type: 'terrestrial', order: 2, r: 6052, a: 0.723, e: 0.0068, i: 3.39, p: 224.7, src: S.sol, loc: 'Notable Planets: Venus（Industrial World，第二靠内）', basis: 'estimate', note: '旧夜时期为战争女巫所据，帝国时代遍布度假轨道站；数值取真实金星。' }),
    w({ id: 'terra-40k', name: 'Terra', zh: '泰拉（地球）', type: 'terrestrial', order: 3, r: 6371, a: 1.0, e: 0.0167, i: 0.0, p: 365.25, named: ['Luna'], src: S.terra, loc: '信息框 orbital_radius=1 AU、gravity=1.0 G；"Terra has one moon, Luna"', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '帝国的王座世界，地表为全球城市；来源给 1 AU 与 1.0 G，半径按地球取值。' }),
    w({ id: 'luna-40k', name: 'Luna', zh: '露娜（月球）', type: 'terrestrial', parent: 'terra-40k', order: 1, r: 1737, a: 0.00257, e: 0.0549, i: 5.145, p: 27.32, src: S.luna, loc: '信息框 orbital_radius=1 AU（距太阳）/ 约 400,000 km 距 Terra；gravity=0.164 G', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '泰拉唯一的天然卫星，地下蜂巢城与基因实验室所在；a_au 为绕泰拉的半长轴。' }),
    w({ id: 'mars-40k', name: 'Mars', zh: '火星', type: 'terrestrial', order: 4, r: 3390, a: 1.524, e: 0.0934, i: 1.85, p: 686.98, named: ['Phobos', 'Deimos'], src: S.mars, loc: '信息框 orbital_radius=1.524 AU、gravity=0.38 G；Notable Planets: Phobos（11 km 直径）、Deimos', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '机械神教圣地与最大铸造世界；来源给 1.524 AU 与 0.38 G，半径按火星取值。' }),
    w({ id: 'phobos-40k', name: 'Phobos', zh: '火卫一', type: 'dwarf', parent: 'mars-40k', order: 1, r: 5.5, a: 0.0000627, e: 0.0151, i: 1.08, p: 0.3189, src: S.sol, loc: 'Mars 条目："Phobos is Mars\' only remaining natural satellite. A small moon only 11 kilometres in diameter"', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '40k 记为火卫一且直径写作 11 km（真实约 22 km），整颗卫星被要塞化为轨道堡垒；半径取 5.5 km 以符合来源文本。a_au 为绕火星。' }),
    w({ id: 'deimos-40k', name: 'Deimos', zh: '火卫二', type: 'dwarf', parent: 'mars-40k', order: 2, r: 6.2, a: 0.0001568, e: 0.0002, i: 1.79, p: 1.263, src: S.sol, loc: 'Deimos 条目："previously the second moon of Mars... the moon was displaced from realspace and into the Warp alongside Titan"', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '原火卫二，荷鲁斯之乱时随泰坦被马尔卡多移入亚空间，数世纪后复现并改绕土卫六；此处保留其原始火星轨道。' }),
    w({ id: 'ceres-40k', name: 'Ceres', zh: '谷神星', type: 'dwarf', order: 4.5, r: 473, a: 2.77, e: 0.0758, i: 10.6, p: 1680, src: S.sol, loc: 'Notable Planets："Ceres is a small dwarf planet located within the Sol System\'s inner asteroid belt"', basis: 'estimate', note: '小行星带内的矮行星，曾有轨道采矿居所；序号取 4.5，表示位于火星（4）与木星（5）之间的小行星带；40k 仍称木星为"第五行星"。' }),
    w({ id: 'jupiter-40k', name: 'Jupiter', zh: '木星', type: 'gas giant', order: 5, r: 69911, a: 5.203, e: 0.0489, i: 1.3, p: 4332.6, named: ['Io', 'Europa', 'Ganymede', 'Callisto'], cnt: 69, src: S.jupiter, loc: '信息框：Gas Giant/Forge World、gravity=2.528 G、"at least 69 moons"；Notable Planets: Jupiter "fifth planet"', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '第五行星、铸造与采矿世界；来源称至少 69 颗卫星，星图命名其中四颗伽利略卫星。' }),
    w({ id: 'io-40k', name: 'Io', zh: '木卫一', type: 'terrestrial', parent: 'jupiter-40k', order: 1, r: 1821.6, a: 0.00282, e: 0.0041, i: 0.05, p: 1.769, src: S.sol, loc: 'Jupiter 条目：Io "uninhabitable volcanic wasteland"', basis: 'estimate', note: '伽利略卫星中最内侧的一颗，火山荒原；轨道取真实值。' }),
    w({ id: 'europa-40k', name: 'Europa', zh: '木卫二', type: 'terrestrial', parent: 'jupiter-40k', order: 2, r: 1560.8, a: 0.00449, e: 0.009, i: 0.47, p: 3.551, src: S.sol, loc: 'Jupiter 条目：Europa "geo-engineered into an ocean-moon"', basis: 'estimate', note: '荷鲁斯之乱前已被改造为海洋卫星。' }),
    w({ id: 'ganymede-40k', name: 'Ganymede', zh: '木卫三（Aquila Adamant）', type: 'terrestrial', parent: 'jupiter-40k', order: 3, r: 2634.1, a: 0.00716, e: 0.0013, i: 0.2, p: 7.155, src: S.sol, loc: 'Jupiter 条目：Ganymede（Aquila Adamant）"central hub of ... the orbital Jovian Shipyards"', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '木卫星船坞的中枢，机械神教船厂与轨道设施集中于此。' }),
    w({ id: 'callisto-40k', name: 'Callisto', zh: '木卫四', type: 'terrestrial', parent: 'jupiter-40k', order: 4, r: 2410.3, a: 0.01259, e: 0.0074, i: 0.19, p: 16.689, src: S.sol, loc: 'Jupiter 条目：Callisto "known to hold residential orbitals"', basis: 'estimate', note: '荷鲁斯之乱时其上空已有居住轨道站。' }),
    w({ id: 'saturn-40k', name: 'Saturn', zh: '土星', type: 'gas giant', order: 6, r: 58232, a: 9.537, e: 0.0565, i: 2.49, p: 10759, named: ['Titan', 'Mimas', 'Iapetus'], src: S.sol, loc: 'Notable Planets: Saturn "sixth planet"；卫星群为审判庭基地与船坞', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '第六行星、带环气巨行星；来源未给卫星总数，按已命名成员计数（3）。' }),
    w({ id: 'titan-40k', name: 'Titan', zh: '土卫六（泰坦）', type: 'terrestrial', parent: 'saturn-40k', order: 1, r: 2574.7, a: 0.00817, e: 0.0288, i: 0.35, p: 15.945, src: S.sol, loc: 'Saturn 条目：Titan "largest moon of the gas giant Saturn"，审判庭要塞世界/灰骑士母星', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '土星最大卫星，审判庭要塞世界与灰骑士母星；荷鲁斯之乱时曾被整体移入亚空间。' }),
    w({ id: 'mimas-40k', name: 'Mimas', zh: '土卫一', type: 'dwarf', parent: 'saturn-40k', order: 2, r: 198.2, a: 0.00124, e: 0.0196, i: 1.57, p: 0.942, src: S.sol, loc: 'Saturn 条目：Mimas（Inquisition Prison World）', basis: 'estimate', note: '土星最内侧的主要卫星，被设为审判庭监狱世界。' }),
    w({ id: 'iapetus-40k', name: 'Iapetus', zh: '土卫八', type: 'terrestrial', parent: 'saturn-40k', order: 3, r: 734.5, a: 0.02382, e: 0.0286, i: 15.47, p: 79.32, src: S.sol, loc: 'Saturn 条目：Iapetus "furthermost major moon ... vast naval fortress"', basis: 'estimate', note: '土星最外侧的主要卫星，海军要塞与灰骑士打击舰队船坞。' }),
    w({ id: 'uranus-40k', name: 'Uranus', zh: '天王星', type: 'gas giant', order: 7, r: 25362, a: 19.191, e: 0.0472, i: 0.77, p: 30687, named: ['Ariel', 'Umbriel', 'Oberon'], src: S.sol, loc: 'Notable Planets: Uranus "seventh world of the Sol System"', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '第七行星；轨道站聚落（如 Azurites）与卫星采矿业。来源未给卫星总数，按命名成员计数（3）。' }),
    w({ id: 'ariel-40k', name: 'Ariel', zh: '天卫一', type: 'terrestrial', parent: 'uranus-40k', order: 1, r: 578.9, a: 0.00128, e: 0.0012, i: 0.26, p: 2.52, src: S.sol, loc: 'Uranus 条目：Ariel "home to Imperial mining operations"', basis: 'estimate', note: '天王星主要卫星，帝国采矿作业区。' }),
    w({ id: 'umbriel-40k', name: 'Umbriel', zh: '天卫二', type: 'terrestrial', parent: 'uranus-40k', order: 2, r: 584.7, a: 0.00178, e: 0.0039, i: 0.13, p: 4.144, src: S.sol, loc: 'Uranus 条目：Umbriel "heavily fortified fleet station"', basis: 'estimate', note: '荷鲁斯之乱时作为重装舰队站。' }),
    w({ id: 'oberon-40k', name: 'Oberon', zh: '天卫四', type: 'terrestrial', parent: 'uranus-40k', order: 3, r: 761.4, a: 0.00391, e: 0.0014, i: 0.07, p: 13.463, src: S.sol, loc: 'Uranus 条目：Oberon "heavily fortified fleet station"', basis: 'estimate', note: '荷鲁斯之乱时作为重装舰队站。' }),
    w({ id: 'neptune-40k', name: 'Neptune', zh: '海王星', type: 'gas giant', order: 8, r: 24622, a: 30.07, e: 0.0086, i: 1.77, p: 60190, named: ['Triton'], src: S.sol, loc: 'Notable Planets：Neptune "eighth and furthest major planet from Sol"', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '第八与最外侧主行星；来源未列卫星，Triton 按真实天体补入。' }),
    w({ id: 'triton-40k', name: 'Triton', zh: '海卫一', type: 'terrestrial', parent: 'neptune-40k', order: 1, r: 1353.4, a: 0.00237, e: 0.000016, i: 156.9, p: 5.877, src: S.sol, loc: 'Neptune 条目（未列卫星）；数值取真实海卫一', basis: 'estimate', note: '逆行轨道（i≈157°），40k 来源未单列，按真实海王星系统映射。' }),
  ],
});

/* ───────────────────────── 2. Cadia ───────────────────────── */
systems.push({
  id: 'cadian-system-40k',
  name: 'Cadian System',
  zh: '卡迪安星系',
  note: '"卡迪安之门"所在星系，帝国最重要的要塞世界卡迪安为其第四颗行星。来源只点名卡迪安与冰卫星 Klaisus，并说明星系内还有其他世界但没有命名；星图因此只收录已具名成员。999.M41 卡迪安被黑石要塞"永恒意志"撞击后毁于亚空间。',
  star: {
    name: 'Cadian Star (unnamed)', spect: 'F8V', mass_solar: 1.2, radius_km: 807000,
    companions: [],
    source_url: S.cadia,
    source_locator: '信息框 system=Cadian System；恒星本身未命名、未给光谱型',
    basis: 'estimate',
    note: '来源未命名主星。光谱型由信息框的 20 °C 与 1.32 AU 反推所需光度 L≈3 L☉（A=0.3 时），取 F8V、1.2 M☉、R≈1.16 R☉。',
  },
  objects: [
    { name: 'Cadian Pylons', zh: '卡迪安方尖碑', kind: 'structure', source_url: S.cadia, source_locator: 'Cadian Pylons 段：blackstone monoliths erected by the Necrons', basis: 'community', note: '太空死灵在远古建造的黑石装置，压制恐惧之眼的亚空间能量并维持卡迪安之门。' },
    { name: 'Cadian Gate', zh: '卡迪安之门', kind: 'region', source_url: S.gate, source_locator: '首段：only stable route out of the Eye of Terror', basis: 'community', note: '恐惧之眼唯一稳定的进出通道，星系尺度航线概念。' },
    { name: 'Eye of Terror', zh: '恐惧之眼', kind: 'region', source_url: S.eye, source_locator: '首段', basis: 'community', note: '亚空间裂隙，卡迪安正对其出口；卡迪安被毁后扩张为大裂隙。' },
    { name: 'Klaisus', zh: '克莱苏斯（冰卫星）', kind: 'moon', source_url: S.cadia, source_locator: '"the ice moon of Klaisus in the Cadian System"', basis: 'community', note: '卡迪安星系内的冰卫星，藏有网道之门；来源未给出其母行星，故不并入 worlds 的 parent 链。' },
    { name: 'Will of Eternity', zh: '永恒意志（黑石要塞）', kind: 'ship', source_url: S.cadia, source_locator: '13th Black Crusade 段：Blackstone Fortress Will of Eternity', basis: 'community', note: '被阿巴顿用作动能撞击体，摧毁卡迪安方尖碑网络；是舰船而非天体。' },
    { name: 'Kasr Kraf', zh: '卡斯尔·克拉夫', kind: 'location', source_url: S.cadia, source_locator: '13th Black Crusade 段', basis: 'community', note: '卡迪安的要塞城市（kasr）之一，战役中的防御节点。' },
  ],
  worlds: [
    w({ id: 'cadia-40k', name: 'Cadia', zh: '卡迪安', type: 'terrestrial', order: 4, r: 7135, a: 1.32, e: 0.02, i: 0.0, p: 506, src: S.cadia, loc: '信息框 orbital_radius=1.32 AU、gravity=1.12 G；首段 "fourth world of the Cadian System"', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '要塞世界，70% 海洋、极地与针叶林；半径由 1.12 G 与地球密度反推，周期按 1.2 M☉ 开普勒计算。999.M41 被毁，现为亚空间/恶魔世界。' }),
  ],
});

/* ───────────────────────── 3. Fenris ───────────────────────── */
systems.push({
  id: 'fenris-system-40k',
  name: 'Fenris System',
  zh: '芬里斯星系',
  note: '太空野狼的家园星系，核心是被称为 "Wolf’s Eye" 的 K 型恒星。Fenris 沿高偏心轨道公转，一个"芬里斯大年"约两个地球年；星系内另有 Midgardia 等世界。',
  star: {
    name: "Wolf’s Eye", spect: 'K5V', mass_solar: 0.7, radius_km: 487000,
    companions: [],
    source_url: S.fenris,
    source_locator: 'Fenris 条目："its pale red K-class sun, called the \'Wolf\'s Eye\'"；Fenris System 条目："a blue-white star named the Wolf\'s Eye"',
    basis: 'community',
    note: '来源明写 K 型（另一页写作 blue-white，互相矛盾，采信行星条目）。K5V 的 0.7 M☉/0.7 R☉ 为估值。Fenris 的液态海洋靠潮汐加热而非恒星辐射，与暗淡 K 星自洽。',
  },
  objects: [
    { name: 'The Fang', zh: '狼牙堡', kind: 'location', source_url: S.fenris, source_locator: '首段："The Fang, the Space Wolves\' massive fortress-monastery"', basis: 'community', note: '太空野狼的要塞修道院，位于 Asaheim 山脉，被视为帝宫之外最坚固的堡垒。' },
    { name: 'Eye of Terror (nearby)', zh: '恐惧之眼（邻近）', kind: 'region', source_url: S.fenris, source_locator: '"not far from the Warp rift known as the Eye of Terror"', basis: 'community', note: '芬里斯位于恐惧之眼方向的银河南方，是防线的北端支点。' },
  ],
  worlds: [
    w({ id: 'fenris-40k', name: 'Fenris', zh: '芬里斯', type: 'terrestrial', order: 1, r: 7710, a: 1.41, e: 0.45, i: 2.0, p: 731, named: ['Valdrmani'], src: S.fenris, loc: '信息框 gravity=0.9-1.21 G、orbital_radius=Unknown；"highly eccentric elliptical orbit ... approximately two Terran standard years"', basis: 'community', est: ['radius_km', 'a_au', 'e', 'i_deg', 'period_days'], note: '死亡世界，0.9–1.21 G；半径为 1.21 G 反推，a 由 2 年周期与 0.7 M☉ 反推，e 按"高偏心"取 0.45，i 为示意。' }),
    w({ id: 'valdrmani-40k', name: 'Valdrmani', zh: '瓦尔德玛尼（狼月）', type: 'terrestrial', parent: 'fenris-40k', order: 1, r: 800, a: 0.004, e: 0.01, i: 1.5, p: 40, src: S.fenris, loc: '"Its single moon is called Valdrmani, the \'Wolf\'s Moon.\'"', basis: 'community', est: ['radius_km', 'a_au', 'e', 'i_deg', 'period_days'], note: '芬里斯唯一的卫星；半径、轨道与周期为估值（0.004 AU 处约 40 天）。' }),
    w({ id: 'midgardia-40k', name: 'Midgardia', zh: '米德加迪亚', type: 'terrestrial', order: 2, r: 6000, a: 2.2, e: 0.05, i: 3.0, p: 1425, src: S.fenris, loc: 'Fenris 历史：Battle for Midgardia (933.M41) "the world of Midgardia in the Fenris System"', basis: 'community', est: ALL_EST, note: '芬里斯星系内的世界，933.M41 遭特拉津率领的太空死灵舰队袭击；轨道与半径为示意。' }),
  ],
});

/* ───────────────────────── 4. Baal ───────────────────────── */
systems.push({
  id: 'baal-system-40k',
  name: 'Baal System',
  zh: '巴尔星系',
  note: '圣血天使的家园星系。Baal 是荒漠死亡世界，轨道半径 3.4 AU，两颗卫星 Baal Prime 与 Baal Secundus 曾是天堂、现为蛮荒世界。整个子星系有异常的本底电离辐射。',
  star: {
    name: "Baal's Star (unnamed)", spect: 'A5V', mass_solar: 2.2, radius_km: 1253000,
    companions: [],
    source_url: S.baal,
    source_locator: '信息框 orbital_radius=3.4 AU、"12 degrees Celsius"；恒星未命名',
    basis: 'estimate',
    note: '由 3.4 AU 处 12 °C 反推所需光度 L≈18 L☉，取 A5V、2.2 M☉、R≈1.8 R☉。这是"恒星-行星能量平衡"估值，不是来源数据。',
  },
  objects: [
    { name: 'Arx Angelicum', zh: '天使堡', kind: 'location', source_url: S.baal, source_locator: '首段："the fortress-monastery ... Arx Angelicum, was built on the desert surface of Baal"', basis: 'community', note: '圣血天使的要塞修道院，建在巴尔地表。' },
    { name: 'Cryptus System', zh: '克里普图斯星系（盾世界群）', kind: 'region', source_url: S.baal, source_locator: '"sacrificing the Shieldworlds of the Cryptus System"', basis: 'community', note: '巴尔星系外的盾世界群，为迟滞利维坦虫群而被放弃；注意它与巴尔不是同一星系。' },
  ],
  worlds: [
    w({ id: 'baal-40k', name: 'Baal', zh: '巴尔', type: 'terrestrial', order: 1, r: 4400, a: 3.4, e: 0.03, i: 1.5, p: 1544, named: ['Baal Prime', 'Baal Secundus'], src: S.baal, loc: '信息框 orbital_radius=3.4 AU、type=Death World、"122,000 (includes moons)"', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '荒漠死亡世界，地表以放射性荒漠为主；来源只给 3.4 AU，半径按火星-地球之间估值，周期按 2.2 M☉ 开普勒计算。' }),
    w({ id: 'baal-prime-40k', name: 'Baal Prime', zh: '巴尔主星（巴尔一号卫星）', type: 'terrestrial', parent: 'baal-40k', order: 1, r: 2900, a: 0.0022, e: 0.01, i: 0.5, p: 40.5, src: S.baal, loc: '"its two moons, Baal Prime and Baal Secundus ... classified as savage Feral Worlds"', basis: 'community', est: ALL_EST, note: '巴尔的两颗卫星之一，荷鲁斯之乱后重新建立人类殖民地；现为蛮荒世界。半径/轨道为估值。' }),
    w({ id: 'baal-secundus-40k', name: 'Baal Secundus', zh: '巴尔二星（巴尔二号卫星）', type: 'terrestrial', parent: 'baal-40k', order: 2, r: 2700, a: 0.003, e: 0.02, i: 1.0, p: 64.4, src: S.baal, loc: '"The gestation pod ... came to rest upon ... Baal Secundus, at ... Angel\'s Fall"', basis: 'community', est: ALL_EST, note: '圣吉列斯的培育舱降落处（Angel\'s Fall），"the Blood" 部族的故乡；半径/轨道为估值。' }),
  ],
});

/* ───────────────────────── 5. Macragge ───────────────────────── */
systems.push({
  id: 'macragge-system-40k',
  name: 'Macragge System',
  zh: '马库拉格星系',
  note: '极限战士母星马库拉格所在的星系，属奥特拉玛。来源另点名星系内的圣祠世界 Laphis 与边缘的带环世界 Circe。注意 Talasa Prime 属"Talasa 星系"，不是马库拉格的卫星。',
  star: {
    name: "Macragge's Star (unnamed)", spect: 'F5V', mass_solar: 1.4, radius_km: 1044000,
    companions: [],
    source_url: S.macragge,
    source_locator: '信息框 orbital_radius=2.01 AU、temperature=Temperate；恒星未命名',
    basis: 'estimate',
    note: '由 2.01 AU 处温带（≈288 K）反推 L≈6.6 L☉，取 F5V、1.4 M☉、R≈1.5 R☉。',
  },
  objects: [
    { name: 'Fortress of Hera', zh: '赫拉堡垒', kind: 'location', source_url: S.macragge, source_locator: '首段："The Fortress of Hera ... built here upon a craggy peak"', basis: 'community', note: '极限战士的要塞修道院，建在马库拉格的山地高峰上。' },
    { name: 'Temple of Correction', zh: '惩戒神殿', kind: 'location', source_url: S.macragge, source_locator: '首段："inside the vast Temple of Correction"', basis: 'community', note: '赫拉堡垒内保存基里曼静置状态的神殿。' },
    { name: 'Talasa Prime', zh: '塔拉萨主星', kind: 'planet', source_url: S.talasa, source_locator: '首段："located in the Talasa System of the Realm of Ultramar"', basis: 'community', note: '奥特拉玛内的死亡守望要塞世界，但属 Talasa 星系——不是马库拉格的卫星，任务里的 "Talasa?" 需要更正。' },
    { name: 'Ultramar', zh: '奥特拉玛', kind: 'region', source_url: S.ultramar, source_locator: '首段：Realm of Ultramar / Sub-sector Ultramar', basis: 'community', note: '极限战士治理的星际领地（"五百世界"），马库拉格是其首府。' },
  ],
  worlds: [
    w({ id: 'macragge-40k', name: 'Macragge', zh: '马库拉格', type: 'terrestrial', order: 3, r: 6371, a: 2.01, e: 0.01, i: 0.0, p: 879, src: S.macragge, loc: '信息框 orbital_radius=2.01 AU、gravity="Close to 1G"、population=400,000,000', basis: 'community', est: ['radius_km', 'e', 'i_deg', 'period_days'], note: '奥特拉玛首府与极限战士母星，四分之三陆地是不宜居的山地；半径按 1 G 取地球值。' }),
    w({ id: 'laphis-40k', name: 'Laphis', zh: '拉菲斯', type: 'terrestrial', order: 2, r: 5800, a: 1.6, e: 0.02, i: 1.0, p: 625, src: S.macragge, loc: '"the Shrine World of Laphis in the Macragge System"', basis: 'community', est: ALL_EST, note: '马库拉格星系内的圣祠世界，伊芙琳与维斯帕克率众由此出网道；a_au 为示意。' }),
    w({ id: 'circe-40k', name: 'Circe', zh: '喀耳刻', type: 'gas giant', order: 8, r: 15000, a: 12.0, e: 0.05, i: 2.0, p: 12830, src: S.macragge, loc: '"the ringed world of Circe at the edge of the Macragge System"', basis: 'community', est: ALL_EST, note: '星系边缘的带环世界，卡拉加率舰队追击虫群至此；类型与半径为估值（按带环气巨行星处理）。' }),
  ],
});

/* ───────────────────────── 6. Armageddon ───────────────────────── */
systems.push({
  id: 'armageddon-system-40k',
  name: 'Armageddon System',
  zh: '阿米吉多顿星系',
  note: '工业蜂巢世界阿米吉多顿为该星系第四颗行星（共十颗）。重要更正：Armageddon Prime 与 Armageddon Secundus 是同一块主大陆的西、东两半，由赤道丛林分隔，不是两颗行星，也不是卫星。前身是乌兰诺（Ullanor）。',
  star: {
    name: "Armageddon's Star (unnamed)", spect: 'F8V', mass_solar: 1.15, radius_km: 835000,
    companions: [],
    source_url: S.armageddon,
    source_locator: '信息框 orbital_radius=Unknown、gravity≈1 G；恒星未命名',
    basis: 'estimate',
    note: '来源只给"十颗行星中的第四颗"与约 1 G，未给轨道半径；按第 4 颗位置取 a=1.5 AU 并据此取 F8V、1.15 M☉。',
  },
  objects: [
    { name: 'Armageddon Prime', zh: '阿米吉多顿主陆西半', kind: 'region', source_url: S.armageddon, source_locator: '"Armageddon Prime is the western half of the main Armageddon continent"', basis: 'community', note: '主大陆的西半部，含 Volcanus、Death Mire、Tempestora 等蜂巢；是大陆的一半，不是行星。' },
    { name: 'Armageddon Secundus', zh: '阿米吉多顿主陆东半', kind: 'region', source_url: S.armageddon, source_locator: '"Armageddon Secundus is the eastern half of the main Armageddon continent"', basis: 'community', note: '主大陆的东半部，含 Hades、Helsreach、Tartarus、Acheron、Infernus 等蜂巢；不是行星。' },
    { name: 'Equatorial Jungle', zh: '赤道丛林', kind: 'region', source_url: S.armageddon, source_locator: '"the thick band of jungle known simply as the \'Equatorial Jungle\'"', basis: 'community', note: '分隔 Prime 与 Secundus 的赤道雨林带。' },
    { name: 'Hive Helsreach', zh: '赫尔斯里奇蜂巢', kind: 'location', source_url: S.armageddon, source_locator: '蜂巢列表：Hives ... Helsreach ... on Armageddon Secundus', basis: 'community', note: '第三次阿米吉多顿战争中的著名围城地点。' },
    { name: 'Ullanor', zh: '乌兰诺（前身）', kind: 'region', source_url: S.armageddon, source_locator: 'Ullanor Crusade 段：world teleported to the edge of Segmentum Solar', basis: 'community', note: '阿米吉多顿即被机械神教整体传送走的乌兰诺；兽人帝国旧都。' },
  ],
  worlds: [
    w({ id: 'armageddon-40k', name: 'Armageddon', zh: '阿米吉多顿', type: 'terrestrial', order: 4, r: 6371, a: 1.5, e: 0.02, i: 0.0, p: 626, src: S.armageddon, loc: '首段："the fourth in its star system of ten planets"；信息框 gravity≈1 G', basis: 'community', est: ['radius_km', 'a_au', 'e', 'i_deg', 'period_days'], note: '工业蜂巢世界，地表为灰烬荒原与污染海洋；来源只给序号 4/10，a_au 为示意。来源未记载天然卫星，故 moons 计数 0。' }),
  ],
});

/* ───────────────────────── 7. Prospero ───────────────────────── */
systems.push({
  id: 'prospero-system-40k',
  name: 'Forzare System',
  zh: '福尔扎雷星系（普罗斯佩罗）',
  note: '千子军团母星普罗斯佩罗所在的星系，40k 资料称 Forzare System。004.M31 太空野狼的"惩戒远征"焚毁了普罗斯佩罗与首都 Tizca，此后为死寂/禁忌世界，现由千子重新拓殖。',
  star: {
    name: "Forzare's Star (unnamed)", spect: 'G2V', mass_solar: 1.0, radius_km: 695700,
    companions: [],
    source_url: S.prospero,
    source_locator: '信息框 system=Forzare System、temperature=Temperate；恒星未命名',
    basis: 'estimate',
    note: '来源未给恒星与轨道；按太阳型 G2V 与 1.2 AU 宜居带位置估值（温带、曾支持 3000 万人口）。',
  },
  objects: [
    { name: 'Tizca', zh: '提兹卡', kind: 'location', source_url: S.prospero, source_locator: '首段："its planetary capital of Tizca"', basis: 'community', note: '普罗斯佩罗的首都，千子的知识之城，焚毁于 004.M31。' },
    { name: 'Prospero (Uranus moon)', zh: '普罗斯佩罗（天王星卫星）', kind: 'moon', source_url: S.prospero, source_locator: '"It is also a satellite of the gas giant Uranus in the Sol System."', basis: 'community', note: '与真实天王星卫星 Prospero 同名；40k 页面以消歧义句提示，星图不要与千子母星混为一体。' },
  ],
  worlds: [
    w({ id: 'prospero-40k', name: 'Prospero', zh: '普罗斯佩罗', type: 'terrestrial', order: 2, r: 5000, a: 1.2, e: 0.03, i: 1.0, p: 480, src: S.prospero, loc: '信息框 orbital_radius=Unknown、population≈30 million (Formerly)、planet capital Tizca', basis: 'community', est: ALL_EST, note: '千子母星，巫术与知识的中心；被焚后长期为死寂世界，现由千子重新占据。半径/轨道为估值，来源未记载卫星。' }),
  ],
});

/* ───────────────────────── 8. Nostramo ───────────────────────── */
systems.push({
  id: 'nostramo-system-40k',
  name: 'Nostramo System',
  zh: '诺斯特拉莫星系',
  note: '午夜领主母星诺斯特拉莫所在星系（Ultima Segmentum / Extremis，靠近 Ghoul Stars）。诺斯特拉莫是永夜蜂巢世界，绕一颗"缓慢死亡的恒星"运行；M31 初期被康拉德·库尔兹用舰队轨道轰炸击碎核心，仅存碎片与要塞卫星 Tenebror。',
  star: {
    name: "Nostramo's dying star (unnamed)", spect: 'M0V', mass_solar: 0.55, radius_km: 382600,
    companions: [],
    source_url: S.nostramo,
    source_locator: '"it circled a slowly dying star whose light was unable to penetrate this toxic haze"',
    basis: 'estimate',
    note: '来源只说"缓慢死亡的恒星"。按 0.3 AU 处仅赤道可居（T≈239 K）取 M0V、0.55 M☉、0.55 R☉。',
  },
  objects: [
    { name: 'Nostramo Quintus', zh: '诺斯特拉莫·昆图斯', kind: 'location', source_url: S.nostramo, source_locator: '"Night Haunter\'s rule over Nostramo Quintus and its surrounding hive cities"', basis: 'community', note: '诺斯特拉莫的首要蜂巢城，库尔兹在此建立恐怖统治。' },
    { name: 'Destruction of Nostramo', zh: '诺斯特拉莫之毁', kind: 'event', source_url: S.nostramo, source_locator: '"destroyed by Curze himself ... orbital bombardment ... destabilised its volatile core"', basis: 'community', note: 'M31 初，库尔兹因母星背弃其秩序而令舰队轰击，击碎行星核心。' },
  ],
  worlds: [
    w({ id: 'nostramo-40k', name: 'Nostramo', zh: '诺斯特拉莫', type: 'terrestrial', order: 2, r: 6400, a: 0.3, e: 0.04, i: 2.0, p: 81, named: ['Tenebror'], src: S.nostramo, loc: '信息框 type=Hive World (Formerly)、temperature=Frigid、"only habitable at the equator"', basis: 'community', est: ALL_EST, note: '永夜蜂巢世界，大气被污染堵塞、只有赤道可居；行星已在 M31 初被击碎，此处呈现毁灭前状态。a_au 与半径均为估值。' }),
    w({ id: 'tenebror-40k', name: 'Tenebror', zh: '特内布罗尔（要塞卫星）', type: 'terrestrial', parent: 'nostramo-40k', order: 1, r: 700, a: 0.0026, e: 0.01, i: 0.5, p: 27.7, src: S.nostramo, loc: '"Nostramo\'s single satellite, the fortress-moon of Tenebror, had survived"', basis: 'community', est: ALL_EST, note: '诺斯特拉莫唯一的卫星，被建成要塞卫星；行星毁灭后它幸存，大清洗时期被血天使发现已荒废。' }),
  ],
});

const doc = {
  work: '战锤 40K',
  continuity: 'Canon (40k)',
  systems,
  inaccessible: [
    { url: 'https://wh40k.lexicanum.com/mediawiki/api.php?action=parse&page=Sol&format=json&prop=wikitext&section=0', reason: 'HTTP 403 — Cloudflare managed challenge（JS 校验页），非内容页', tried: '2026-12-12, Invoke-WebRequest + curl + web_fetch' },
    { url: 'https://wh40k.lexicanum.com/mediawiki/api.php?action=parse&page=Cadia&format=json&prop=wikitext&section=0', reason: 'HTTP 403 — 同上', tried: '2026-12-12' },
    { url: 'https://wh40k.lexicanum.com/wiki/Cadia', reason: 'HTTP 403 — 返回 "Just a moment..." 校验页，无正文', tried: '2026-12-12' },
    { url: 'https://wh40k.lexicanum.com/w/index.php?title=Cadia&action=raw', reason: 'HTTP 403 — 同上', tried: '2026-12-12' },
    { url: 'https://web.archive.org/web/2024/https://wh40k.lexicanum.com/wiki/Cadia', reason: 'HTTP 429 — Wayback 反爬限流', tried: '2026-12-12' },
    { url: 'https://www.warhammer-community.com/en-gb/articles/wvxehbcj/return-to-cadia-watch-the-trailer-and-catch-up-on-the-story-of-a-broken-world/', reason: 'HTTP 200 但正文由客户端渲染，抓取只得到导航壳，无可引用的设定文本', tried: '2026-12-12' },
  ],
  coverage:
    '8 个星系、19 颗行星、18 颗卫星（共 37 个天体），另有 29 条地点/空间站/舰船/区域条目。主来源为 warhammer40k.fandom.com 的 MediaWiki API（section=0 信息框 + 整页正文，均已实际打开）；Lexicanum 在本机被 Cloudflare 全站拦截，Warhammer Community 正文为客户端渲染，二者列入 inaccessible，因此没有任何一行标为 official。' +
    'basis 口径：community = 星系成员、序号、轨道半径、卫星数、类型等由来源正文/信息框明确给出；estimate = 来源未给值的半径、偏心率、倾角、周期，或整行按类比模型推算。' +
    '方法：40k 只给出极少实测量——Cadia 1.32 AU、Baal 3.4 AU、Macragge 2.01 AU、Terra 1 AU、Mars 1.524 AU、Luna 距泰拉 40 万 km、木星"至少 69 颗卫星"；其余半径按 0.38–1.21 G 的重力约束或地球/火星类比，轨道按"第 N 颗行星"的示意次序 + 开普勒第三定律（P=365.25·√(a³/M)）取值。' +
    '恒星：Fenris 的 "Wolf’s Eye" 来源明写 K 型（另一页作 blue-white，冲突已记）；其余七颗主星来源均未命名，光谱型由行星平衡温度反推（A=0.3）。' +
    '已修正的三处任务预设：(1) Armageddon Prime/Secundus 是同一大陆的东西两半，不是两颗行星，也不是卫星；(2) Talasa Prime 属 Talasa 星系，不是 Macragge 的卫星；(3) 40k 的 Sol 就是真实太阳系，Terra/Luna/Mars/Jupiter/Saturn 直接对应地球/月球/火星/木星/土星，故其物理量取真实天体参数并标 estimate。' +
    '未覆盖：Cadian System 除 Cadia 与冰卫星 Klaisus 外没有具名成员（来源只说"其他世界"），因此该星系只有 1 行；Armageddon 十个行星位置中只具名一颗；Prospero 与 Nostramo 的母星均无名。所有缺失处均未编造名称或数值。八个星系的主星在来源中均未记为双星/多星系统，故 star.companions 一律为空数组，没有任何 separation_au 可填。',
};

fs.writeFileSync('audit/findings/warhammer-40k.json', JSON.stringify(doc, null, 2) + '\n', 'utf8');

/* ───────────────────────── TS fragment ───────────────────────── */
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const sky = (id) => {
  let h = 0;
  for (const c of id) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  return [(h % 36000) / 100, ((h >>> 8) % 140) - 70, 50 + ((h >>> 15) % 1200)];
};

const W = {
  'mercury-40k': ['Mercury', '水星', '40k 中是被采空的死寂世界，靠轨道浅滩设施维持矿业。', '#9c948c'],
  'venus-40k': ['Venus', '金星', '旧夜时期由战争女巫统治，帝国时代遍布供精英休憩的度假轨道站。', '#c9a978'],
  'terra-40k': ['Terra', '泰拉（地球）', '帝国的王座世界与人类母星，整颗行星被城市与宫殿群覆盖。', '#8d9db0'],
  'luna-40k': ['Luna', '露娜（月球）', '泰拉唯一的天然卫星，地下蜂巢城与基因实验室所在。', '#a8a8a8'],
  'mars-40k': ['Mars', '火星', '机械神教的圣地与帝国最大的铸造世界，赤道上空有铁环船坞。', '#b4654a'],
  'phobos-40k': ['Phobos', '火卫一', '小小的火卫一被整体要塞化，用作保护火星的轨道堡垒。', '#8c8378'],
  'deimos-40k': ['Deimos', '火卫二', '原火卫二，荷鲁斯之乱时被移入亚空间，后改绕泰坦运行。', '#8c8378'],
  'ceres-40k': ['Ceres', '谷神星', '小行星带内的矮行星，曾有轨道采矿聚落。', '#9a938a'],
  'jupiter-40k': ['Jupiter', '木星', '第五行星与铸造世界，木卫星船坞以盖尼米德为中心。', '#c8a97a'],
  'io-40k': ['Io', '木卫一', '伽利略卫星中最内侧的一颗，整颗是火山荒原。', '#c9b06a'],
  'europa-40k': ['Europa', '木卫二', '荷鲁斯之乱前已被改造为海洋卫星。', '#a9c0cc'],
  'ganymede-40k': ['Ganymede', '木卫三（Aquila Adamant）', '木卫星船坞的中枢，机械神教的轨道船厂集中于此。', '#b3a894'],
  'callisto-40k': ['Callisto', '木卫四', '荷鲁斯之乱时其上空已有居住轨道站。', '#9c968c'],
  'saturn-40k': ['Saturn', '土星', '第六行星，环系与卫星群由审判庭设防，接近的不明舰船会被击毁。', '#cbb98c'],
  'titan-40k': ['Titan', '土卫六（泰坦）', '土星最大的卫星，审判庭要塞世界与灰骑士母星。', '#b9a98c'],
  'mimas-40k': ['Mimas', '土卫一', '土星最内侧的主要卫星，被设为审判庭监狱世界。', '#a8a49c'],
  'iapetus-40k': ['Iapetus', '土卫八', '土星最外侧的主要卫星，海军要塞与灰骑士舰队船坞。', '#9d968a'],
  'uranus-40k': ['Uranus', '天王星', '第七行星，轨道站聚落与卫星采矿业维持着帝国边角的经济。', '#a8c8cc'],
  'ariel-40k': ['Ariel', '天卫一', '天王星主要卫星，帝国采矿作业区。', '#a9aeb0'],
  'umbriel-40k': ['Umbriel', '天卫二', '荷鲁斯之乱时作为重装舰队站使用。', '#8e9294'],
  'oberon-40k': ['Oberon', '天卫四', '荷鲁斯之乱时作为重装舰队站使用。', '#94989a'],
  'neptune-40k': ['Neptune', '海王星', '第八与最外侧的主行星，风暴带终年不歇。', '#7f9ec4'],
  'triton-40k': ['Triton', '海卫一', '逆行轨道上的冰质卫星，星图按真实海王星系统补入。', '#a6b6c2'],
  'cadia-40k': ['Cadia', '卡迪安', '帝国最重要的要塞世界，把守恐惧之眼唯一稳定的出口。999.M41 被黑石要塞撞击后毁于亚空间。', '#7d8a7a'],
  'fenris-40k': ['Fenris', '芬里斯', '太空野狼的冰封死亡世界，沿高偏心轨道绕 K 型恒星 Wolf\'s Eye 运行。', '#9fc0cf'],
  'valdrmani-40k': ['Valdrmani', '瓦尔德玛尼（狼月）', '芬里斯唯一的卫星，芬里斯人称之为"狼月"。', '#a9b4bc'],
  'midgardia-40k': ['Midgardia', '米德加迪亚', '芬里斯星系内的世界，933.M41 遭太空死灵舰队袭击。', '#8fa1a8'],
  'baal-40k': ['Baal', '巴尔', '圣血天使的荒漠死亡世界，地表遍布放射性荒漠与废墟。', '#b98a6a'],
  'baal-prime-40k': ['Baal Prime', '巴尔主星（卫星）', '巴尔的卫星之一，曾是天堂，如今是蛮荒世界。', '#a88a72'],
  'baal-secundus-40k': ['Baal Secundus', '巴尔二星（卫星）', '圣吉列斯的培育舱降落于此，"the Blood" 部族的故乡。', '#a8846a'],
  'macragge-40k': ['Macragge', '马库拉格', '极限战士母星与奥特拉玛首府，四分之三的陆地是不宜居的山地。', '#8a9db4'],
  'laphis-40k': ['Laphis', '拉菲斯', '马库拉格星系内的圣祠世界，伊芙琳一行由此出网道。', '#b3a894'],
  'circe-40k': ['Circe', '喀耳刻', '马库拉格星系边缘的带环世界，卡拉加曾在此追击虫群。', '#b3a08a'],
  'armageddon-40k': ['Armageddon', '阿米吉多顿', '十颗行星中的第四颗，工业蜂巢世界；地表被灰烬荒原与污染海洋覆盖。', '#9a8d7a'],
  'prospero-40k': ['Prospero', '普罗斯佩罗', '千子的母星，知识的中心；004.M31 被太空野狼焚毁，现由千子重新占据。', '#c0a878'],
  'nostramo-40k': ['Nostramo', '诺斯特拉莫', '永夜蜂巢世界，午夜领主的母星；M31 初被库尔兹击碎。', '#6f7278'],
  'tenebror-40k': ['Tenebror', '特内布罗尔（要塞卫星）', '诺斯特拉莫唯一的卫星，被建成要塞卫星并逃过了行星的毁灭。', '#7a7d82'],
};

const color = {
  'terra-40k': '#8d9db0', 'luna-40k': '#a8a8a8', 'mars-40k': '#b4654a', 'jupiter-40k': '#c8a97a',
  'saturn-40k': '#cbb98c', 'uranus-40k': '#a8c8cc', 'neptune-40k': '#7f9ec4', 'titan-40k': '#b9a98c',
  'europa-40k': '#a9c0cc', 'io-40k': '#c9b06a', 'cadia-40k': '#7d8a7a', 'fenris-40k': '#9fc0cf',
  'baal-40k': '#b98a6a', 'macragge-40k': '#8a9db4', 'armageddon-40k': '#9a8d7a',
  'prospero-40k': '#c0a878', 'nostramo-40k': '#6f7278', 'laphis-40k': '#b3a894',
};

const realBody = {
  'mercury-40k': 'mercury', 'venus-40k': 'venus', 'terra-40k': 'earth', 'luna-40k': 'moon',
  'mars-40k': 'mars', 'phobos-40k': 'phobos', 'ceres-40k': 'ceres', 'jupiter-40k': 'jupiter',
  'io-40k': 'io', 'europa-40k': 'europa', 'ganymede-40k': 'ganymede', 'callisto-40k': 'callisto',
  'saturn-40k': 'saturn', 'titan-40k': 'titan', 'uranus-40k': 'uranus', 'neptune-40k': 'neptune',
  'triton-40k': 'triton',
};

const sysDesc = {
  'sol-system-40k': '人类的母星系与帝国首都所在，八颗主行星中有两颗是帝国的双首都。',
  'cadian-system-40k': '卡迪安之门所在的星系，帝国的门户；卡迪安本身已于 999.M41 毁灭。',
  'fenris-system-40k': '太空野狼的家园星系，核心是一颗被称为 Wolf\'s Eye 的 K 型恒星。',
  'baal-system-40k': '圣血天使的家园星系，巴尔与它的两颗卫星都是放射性的蛮荒世界。',
  'macragge-system-40k': '极限战士母星马库拉格所在的星系，属奥特拉玛的核心。',
  'armageddon-system-40k': '十颗行星的星系，第四颗就是无数次大战的阿米吉多顿。',
  'prospero-system-40k': '千子母星普罗斯佩罗所在的星系，资料称 Forzare System。',
  'nostramo-system-40k': '午夜领主的母星系，主星已在一万年前被自己的原体击碎。',
};

const sysZhName = Object.fromEntries(systems.map((s) => [s.id, s.zh]));

let ts = '';
ts += '// ── 战锤 40K / Warhammer 40,000 ──────────────────────────────────────────────\n';
ts += '// 追加到 src/data/fictionCatalog.ts（放在末尾的 FICTION_WORKS.push( ... ) 之前合并进同一个\n';
ts += '// FICTION_WORKS.push 调用也可以，本片段自身是一段完整调用）。\n';
ts += '//\n';
ts += '// ID 与数值口径：\n';
ts += '//  · 星系 ID（*-system-40k）与天体 ID（*-40k）全部是星图为本次研究新增的标识，不是官方编号。\n';
ts += '//  · 只有 5 个数是设定/资料明写的：Cadia a=1.32 AU、Baal a=3.4 AU、Macragge a=2.01 AU、\n';
ts += '//    Terra a=1 AU、Mars a=1.524 AU；木星"至少 69 颗卫星"。其余半径、偏心率、倾角和周期\n';
ts += '//    都是估值（按重力约束 / 地球-火星类比 + 开普勒第三定律推算），详见 warhammer-40k.json\n';
ts += '//    每行的 estimated_fields。\n';
ts += '//  · 七颗主星在资料中没有名字；只有 Fenris 的 "Wolf\'s Eye" 明写 K 型。Sol 使用真实太阳\n';
ts += '//    并挂到 realHost { id: \'sol\' }，因此八个系统里只有它不是虚构天区。\n';
ts += '//  · 巴尔/马库拉格/阿米吉多顿/普罗斯佩罗/诺斯特拉莫的恒星光谱型是由行星平衡温度反推的估值。\n';
ts += 'FICTION_WORKS.push(\n';
ts += '  {\n';
ts += "    title: '战锤 40K', aliases: ['Warhammer 40,000', 'Warhammer 40K', '40K', '战锤40K'], source: 'https://www.warhammer-community.com/en-gb/',\n";
ts += '    systems: [\n';
for (const s of systems) {
  const isSol = s.id === 'sol-system-40k';
  const skyArr = isSol ? '' : `[${sky(s.id).map((v) => v.toFixed(2)).join(', ')}]`;
  ts += `      ['${s.id}', '${esc(s.name)}', '${esc(s.zh)}', '${esc(sysDesc[s.id])}', [\n`;
  for (const wd of s.worlds) {
    const [name, zh, desc] = W[wd.id];
    const c = color[wd.id];
    const parent = wd.parent_id || undefined;
    const real = realBody[wd.id];
    const parts = [`'${wd.id}'`, `'${esc(name)}'`, `'${esc(zh)}'`, `'${esc(desc)}'`];
    if (c) parts.push(`'${c}'`);
    if (parent) { if (!c) parts.push('undefined'); parts.push(`'${parent}'`); }
    if (real) { if (!parent) { if (!c) parts.push('undefined'); parts.push('undefined'); } parts.push(`'${real}'`); }
    ts += `        [${parts.join(', ')}],\n`;
  }
  ts += '      ]';
  ts += isSol ? ", undefined, { id: 'sol', source: '" + S.sol + "' }],\n" : `, ${skyArr}],\n`;
}
ts += '    ],\n';
ts += '  },\n';
ts += ');\n';

fs.writeFileSync('audit/findings/warhammer-40k.proposed.ts', ts, 'utf8');

const worlds = systems.flatMap((s) => s.worlds);
const moons = worlds.filter((x) => x.parent_id);
console.log('systems', systems.length);
console.log('worlds', worlds.length, 'planets', worlds.length - moons.length, 'moons', moons.length);
console.log('ts bytes', ts.length, 'json bytes', fs.statSync('audit/findings/warhammer-40k.json').size);
