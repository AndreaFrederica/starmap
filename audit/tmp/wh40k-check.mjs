const FICTION_WORKS = [];
// ── 战锤 40K / Warhammer 40,000 ──────────────────────────────────────────────
// 追加到 src/data/fictionCatalog.ts（放在末尾的 FICTION_WORKS.push( ... ) 之前合并进同一个
// FICTION_WORKS.push 调用也可以，本片段自身是一段完整调用）。
//
// ID 与数值口径：
//  · 星系 ID（*-system-40k）与天体 ID（*-40k）全部是星图为本次研究新增的标识，不是官方编号。
//  · 只有 5 个数是设定/资料明写的：Cadia a=1.32 AU、Baal a=3.4 AU、Macragge a=2.01 AU、
//    Terra a=1 AU、Mars a=1.524 AU；木星"至少 69 颗卫星"。其余半径、偏心率、倾角和周期
//    都是估值（按重力约束 / 地球-火星类比 + 开普勒第三定律推算），详见 warhammer-40k.json
//    每行的 estimated_fields。
//  · 七颗主星在资料中没有名字；只有 Fenris 的 "Wolf's Eye" 明写 K 型。Sol 使用真实太阳
//    并挂到 realHost { id: 'sol' }，因此八个系统里只有它不是虚构天区。
//  · 巴尔/马库拉格/阿米吉多顿/普罗斯佩罗/诺斯特拉莫的恒星光谱型是由行星平衡温度反推的估值。
FICTION_WORKS.push(
  {
    title: '战锤 40K', aliases: ['Warhammer 40,000', 'Warhammer 40K', '40K', '战锤40K'], source: 'https://www.warhammer-community.com/en-gb/',
    systems: [
      ['sol-system-40k', 'Sol System', '太阳系（泰拉星系）', '人类的母星系与帝国首都所在，八颗主行星中有两颗是帝国的双首都。', [
        ['mercury-40k', 'Mercury', '水星', '40k 中是被采空的死寂世界，靠轨道浅滩设施维持矿业。', undefined, undefined, 'mercury'],
        ['venus-40k', 'Venus', '金星', '旧夜时期由战争女巫统治，帝国时代遍布供精英休憩的度假轨道站。', undefined, undefined, 'venus'],
        ['terra-40k', 'Terra', '泰拉（地球）', '帝国的王座世界与人类母星，整颗行星被城市与宫殿群覆盖。', '#8d9db0', undefined, 'earth'],
        ['luna-40k', 'Luna', '露娜（月球）', '泰拉唯一的天然卫星，地下蜂巢城与基因实验室所在。', '#a8a8a8', 'terra-40k', 'moon'],
        ['mars-40k', 'Mars', '火星', '机械神教的圣地与帝国最大的铸造世界，赤道上空有铁环船坞。', '#b4654a', undefined, 'mars'],
        ['phobos-40k', 'Phobos', '火卫一', '小小的火卫一被整体要塞化，用作保护火星的轨道堡垒。', undefined, 'mars-40k', 'phobos'],
        ['deimos-40k', 'Deimos', '火卫二', '原火卫二，荷鲁斯之乱时被移入亚空间，后改绕泰坦运行。', undefined, 'mars-40k'],
        ['ceres-40k', 'Ceres', '谷神星', '小行星带内的矮行星，曾有轨道采矿聚落。', undefined, undefined, 'ceres'],
        ['jupiter-40k', 'Jupiter', '木星', '第五行星与铸造世界，木卫星船坞以盖尼米德为中心。', '#c8a97a', undefined, 'jupiter'],
        ['io-40k', 'Io', '木卫一', '伽利略卫星中最内侧的一颗，整颗是火山荒原。', '#c9b06a', 'jupiter-40k', 'io'],
        ['europa-40k', 'Europa', '木卫二', '荷鲁斯之乱前已被改造为海洋卫星。', '#a9c0cc', 'jupiter-40k', 'europa'],
        ['ganymede-40k', 'Ganymede', '木卫三（Aquila Adamant）', '木卫星船坞的中枢，机械神教的轨道船厂集中于此。', undefined, 'jupiter-40k', 'ganymede'],
        ['callisto-40k', 'Callisto', '木卫四', '荷鲁斯之乱时其上空已有居住轨道站。', undefined, 'jupiter-40k', 'callisto'],
        ['saturn-40k', 'Saturn', '土星', '第六行星，环系与卫星群由审判庭设防，接近的不明舰船会被击毁。', '#cbb98c', undefined, 'saturn'],
        ['titan-40k', 'Titan', '土卫六（泰坦）', '土星最大的卫星，审判庭要塞世界与灰骑士母星。', '#b9a98c', 'saturn-40k', 'titan'],
        ['mimas-40k', 'Mimas', '土卫一', '土星最内侧的主要卫星，被设为审判庭监狱世界。', undefined, 'saturn-40k'],
        ['iapetus-40k', 'Iapetus', '土卫八', '土星最外侧的主要卫星，海军要塞与灰骑士舰队船坞。', undefined, 'saturn-40k'],
        ['uranus-40k', 'Uranus', '天王星', '第七行星，轨道站聚落与卫星采矿业维持着帝国边角的经济。', '#a8c8cc', undefined, 'uranus'],
        ['ariel-40k', 'Ariel', '天卫一', '天王星主要卫星，帝国采矿作业区。', undefined, 'uranus-40k'],
        ['umbriel-40k', 'Umbriel', '天卫二', '荷鲁斯之乱时作为重装舰队站使用。', undefined, 'uranus-40k'],
        ['oberon-40k', 'Oberon', '天卫四', '荷鲁斯之乱时作为重装舰队站使用。', undefined, 'uranus-40k'],
        ['neptune-40k', 'Neptune', '海王星', '第八与最外侧的主行星，风暴带终年不歇。', '#7f9ec4', undefined, 'neptune'],
        ['triton-40k', 'Triton', '海卫一', '逆行轨道上的冰质卫星，星图按真实海王星系统补入。', undefined, 'neptune-40k', 'triton'],
      ], undefined, { id: 'sol', source: 'https://warhammer40k.fandom.com/api.php?action=parse&page=Sol%20System&format=json&prop=wikitext&redirects=1' }],
      ['cadian-system-40k', 'Cadian System', '卡迪安星系', '卡迪安之门所在的星系，帝国的门户；卡迪安本身已于 999.M41 毁灭。', [
        ['cadia-40k', 'Cadia', '卡迪安', '帝国最重要的要塞世界，把守恐惧之眼唯一稳定的出口。999.M41 被黑石要塞撞击后毁于亚空间。', '#7d8a7a'],
      ], [276.30, -33.00, 530.00]],
      ['fenris-system-40k', 'Fenris System', '芬里斯星系', '太空野狼的家园星系，核心是一颗被称为 Wolf\'s Eye 的 K 型恒星。', [
        ['fenris-40k', 'Fenris', '芬里斯', '太空野狼的冰封死亡世界，沿高偏心轨道绕 K 型恒星 Wolf\'s Eye 运行。', '#9fc0cf'],
        ['valdrmani-40k', 'Valdrmani', '瓦尔德玛尼（狼月）', '芬里斯唯一的卫星，芬里斯人称之为"狼月"。', undefined, 'fenris-40k'],
        ['midgardia-40k', 'Midgardia', '米德加迪亚', '芬里斯星系内的世界，933.M41 遭太空死灵舰队袭击。'],
      ], [174.25, -43.00, 841.00]],
      ['baal-system-40k', 'Baal System', '巴尔星系', '圣血天使的家园星系，巴尔与它的两颗卫星都是放射性的蛮荒世界。', [
        ['baal-40k', 'Baal', '巴尔', '圣血天使的荒漠死亡世界，地表遍布放射性荒漠与废墟。', '#b98a6a'],
        ['baal-prime-40k', 'Baal Prime', '巴尔主星（卫星）', '巴尔的卫星之一，曾是天堂，如今是蛮荒世界。', undefined, 'baal-40k'],
        ['baal-secundus-40k', 'Baal Secundus', '巴尔二星（卫星）', '圣吉列斯的培育舱降落于此，"the Blood" 部族的故乡。', undefined, 'baal-40k'],
      ], [86.60, -17.00, 917.00]],
      ['macragge-system-40k', 'Macragge System', '马库拉格星系', '极限战士母星马库拉格所在的星系，属奥特拉玛的核心。', [
        ['macragge-40k', 'Macragge', '马库拉格', '极限战士母星与奥特拉玛首府，四分之三的陆地是不宜居的山地。', '#8a9db4'],
        ['laphis-40k', 'Laphis', '拉菲斯', '马库拉格星系内的圣祠世界，伊芙琳一行由此出网道。', '#b3a894'],
        ['circe-40k', 'Circe', '喀耳刻', '马库拉格星系边缘的带环世界，卡拉加曾在此追击虫群。'],
      ], [39.59, 17.00, 577.00]],
      ['armageddon-system-40k', 'Armageddon System', '阿米吉多顿星系', '十颗行星的星系，第四颗就是无数次大战的阿米吉多顿。', [
        ['armageddon-40k', 'Armageddon', '阿米吉多顿', '十颗行星中的第四颗，工业蜂巢世界；地表被灰烬荒原与污染海洋覆盖。', '#9a8d7a'],
      ], [62.68, 59.00, 1132.00]],
      ['prospero-system-40k', 'Forzare System', '福尔扎雷星系（普罗斯佩罗）', '千子母星普罗斯佩罗所在的星系，资料称 Forzare System。', [
        ['prospero-40k', 'Prospero', '普罗斯佩罗', '千子的母星，知识的中心；004.M31 被太空野狼焚毁，现由千子重新占据。', '#c0a878'],
      ], [285.50, -52.00, 498.00]],
      ['nostramo-system-40k', 'Nostramo System', '诺斯特拉莫星系', '午夜领主的母星系，主星已在一万年前被自己的原体击碎。', [
        ['nostramo-40k', 'Nostramo', '诺斯特拉莫', '永夜蜂巢世界，午夜领主的母星；M31 初被库尔兹击碎。', '#6f7278'],
        ['tenebror-40k', 'Tenebror', '特内布罗尔（要塞卫星）', '诺斯特拉莫唯一的卫星，被建成要塞卫星并逃过了行星的毁灭。', undefined, 'nostramo-40k'],
      ], [12.27, -3.00, 1025.00]],
    ],
  },
);

export const OUT = FICTION_WORKS;
