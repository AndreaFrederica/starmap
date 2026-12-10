export type FictionWorld = readonly [
  id: string, name: string, zh: string, description: string,
  color?: string | undefined, parentId?: string | undefined, realBodyId?: string,
];
export type FictionSystem = readonly [
  id: string, name: string, zh: string, description: string, worlds: readonly FictionWorld[],
  sky?: readonly [raDeg: number, decDeg: number, distanceLy: number] | undefined,
  realHost?: { id: string; source: string },
];

type FictionWork = { title: string; aliases: string[]; source: string; systems: readonly FictionSystem[] };

export const FICTION_WORKS: FictionWork[] = [
  {
    title: '奥特曼', aliases: ['Ultraman', '奥特系列'], source: 'https://tsuburaya-prod.com/heroes/ultraman',
    systems: [
      ['m78-ultra-system', 'Nebula M78 Ultra Star', 'M78 光之国星系', '圆谷奥特系列中光之国所在的虚构天区，星图把它放在真实 M78 的附近以便浏览。', [
        ['land-of-light', 'Land of Light', '光之国（奥特之星）', '初代奥特曼的故乡，也是宇宙警备队所在地。等离子火花塔照耀着光之国。', '#83e9ff'],
      ], [86.8, 0.17, 1604]],
      ['l77-ultra-system', 'L77', '狮子座 L77 星系', '雷欧和阿斯特拉的故乡。星图展示其故乡尚存的设定。', [
        ['l77-ultra-world', 'Planet L77', 'L77 星', '雷欧出身的行星，故事中遭马格马星人入侵并毁灭。'],
      ], [153, 14, 530]],
      ['o50-ultra-system', 'O-50', 'O-50 星系', '欧布等奥特战士故事中的世界，坐标采用示意位置。', [
        ['o50-ultra-world', 'Planet O-50', 'O-50 星', '战士之巅所在的星球，凯在这里获得欧布之光。', '#99b8df'],
      ]],
      ['u40-ultra-system', 'U40', 'U40 星系', '《乔尼亚斯奥特曼》中奥特一族的故乡。', [
        ['u40-ultra-world', 'Planet U40', 'U40 星', '乔尼亚斯和他族人的母星，奥特一族在这里维系自己的文明。'],
      ]],
    ],
  },
  {
    title: '崩坏：星穹铁道', aliases: ['星穹铁道', '崩铁', 'Honkai Star Rail'], source: 'https://hsr.hoyoverse.com/',
    systems: [
      ['jarilo-system-hsr', 'Jarilo', '雅利洛星系', '星穹列车旅途中到访的世界，围绕星核引发的寒潮展开。', [
        ['jarilo-vi-hsr', 'Jarilo-VI', '雅利洛-Ⅵ', '寒潮覆盖了大部分地表。贝洛伯格在风雪中维持城市运转，上下层区曾长期隔绝。', '#a2cfe8'],
      ]],
      ['penacony-system-hsr', 'Asdana', '阿斯德纳星系', '匹诺康尼所在的星系，忆质与梦境塑造了当地的社会和旅行体验。', [
        ['penacony-hsr', 'Penacony', '匹诺康尼', '曾用作边陲监狱，后来成为盛会之星。游客能进入由家族经营的梦境。', '#bc91ef'],
      ]],
      ['pier-point-system-hsr', 'Pier Point', '庇尔波因特星区', '星际和平公司总部所在的地点，星图为它分配示意轨道。', [
        ['pier-point-hsr', 'Pier Point', '庇尔波因特', '星际和平公司的总部，与公司在星际贸易和信贷体系中的扩张相连。'],
      ]],
      ['talia-system-hsr', 'Talia', '塔利亚星区', '故事与位面饰品中出现的边缘世界。', [
        ['talia-hsr', 'Talia', '盗贼公国塔利亚', '废土上的盗贼与流亡者筑起定居点，遗物设定呈现了当地的淘金与生存。', '#b68a64'],
      ]],
      ['salsotto-system-hsr', 'Salsotto', '萨尔索图星区', '位面饰品记述的世界，以移动城市追逐宜居带。', [
        ['salsotto-hsr', 'Salsotto', '停转的萨尔索图', '行星停转后，居民依靠移动城市在明暗交界附近寻找适合生存的环境。', '#c18f70'],
      ]],
      ['vonwacq-system-hsr', 'Vonwacq', '翁瓦克星区', '位面饰品记述的生命繁茂的世界。', [
        ['vonwacq-hsr', 'Vonwacq', '翁瓦克', '以丛林、岛屿和奇异生物为特色。当地有关周期性灾厄的故事与生态相关。', '#6da788'],
      ]],
      ['sigonia-system-hsr', 'Sigonia', '茨冈尼亚星系', '砂金的故事与茨冈尼亚的族群历史相连。', [
        ['sigonia-iv-hsr', 'Sigonia-IV', '茨冈尼亚-Ⅳ', '干旱环境中的族群长期面临生存竞争。砂金的出身与当地的埃维金人有关。', '#b59466'],
      ]],
      ['punklorde-system-hsr', 'Punklorde', '朋克洛德星区', '银狼出身的黑客文化世界。', [
        ['punklorde-hsr', 'Punklorde', '朋克洛德', '活跃的黑客使用以太编辑技术，把现实与游戏规则联系在一起。', '#82a9ed'],
      ]],
    ],
  },
  {
    title: '明日方舟：终末地', aliases: ['终末地', 'Arknights Endfield'], source: 'https://endfield.gryphline.com/',
    systems: [
      ['talos-system-endfield', 'Talos', '塔罗斯星区', '塔卫二是终末地工业活动和拓荒故事的舞台，母体与轨道采用示意值。', [
        ['talos-ii-endfield', 'Talos-II', '塔卫二', '管理员与终末地工业在塔卫二拓荒，铺设生产设施，面对天灾与陌生地带。', '#b8a38e'],
      ]],
    ],
  },
  {
    title: '来自星尘', aliases: ['Ex Astris', '星尘'], source: 'https://exa.gryphline.com/',
    systems: [
      ['allindo-system-exa', 'Allindo', '阿尔林铎星系', '调查员前往的异星系统，星图用示意恒星呈现当地显著的昼夜差异。', [
        ['allindo-exa', 'Allindo', '阿尔林铎', '调查员与当地伙伴探索的行星，昼夜环境截然不同，文明和生态围绕这种条件发展。', '#8fadd2'],
      ]],
    ],
  },
  {
    title: '鸣潮', aliases: ['Wuthering Waves', '库洛'], source: 'https://wutheringwaves.kurogames.com/',
    systems: [
      ['solaris-system-wuwa', 'Solaris', '索拉里斯星系', '悲鸣改变了这里的文明与环境，索拉里斯-3是漂泊者旅程的舞台。', [
        ['solaris-3-wuwa', 'Solaris-3', '索拉里斯-3（索拉里斯第三行星）', '悲鸣带来异常灾害与残象，共鸣者在各地聚落与文明遗迹之间行动。', '#699dae'],
      ]],
    ],
  },
  {
    title: '绝区零', aliases: ['ZZZ', 'Zenless Zone Zero'], source: 'https://zenless.hoyoverse.com/',
    systems: [
      ['new-eridu-system-zzz', 'New Eridu', '新艾利都所在星系（示意）', '作品主要提供城市和空洞的设定，目录以独立恒星点表示故事世界。', [
        ['new-eridu-world-zzz', 'World of New Eridu', '新艾利都所在世界', '空洞灾害吞噬旧有城市，新艾利都借对以太的开发延续运转，绳匠引导队伍进入空洞。'],
      ]],
    ],
  },
];

FICTION_WORKS.push(
  {
    title: '星球大战', aliases: ['Star Wars', '星战'], source: 'https://www.starwars.com/databank',
    systems: [
      ['alderaan-sw-system', 'Alderaan', '奥德朗星系', '阿米达拉家族的双胞胎之一莱娅在奥德朗长大。', [
        ['alderaan-sw-world', 'Alderaan', '奥德朗', '因支持反抗军受到帝国威胁。星图展示死星摧毁行星之前的世界。'],
      ]],
      ['bespin-sw-system', 'Bespin', '贝斯平星系', '位于外环的天然气开采地点。', [
        ['bespin-sw-world', 'Bespin', '贝斯平', '气态巨行星，兰多经营的云城悬浮在适宜人类活动的大气层中。', '#e4b086'],
      ]],
      ['hoth-sw-system', 'Hoth', '霍斯星系', '反抗军曾利用偏远环境躲避帝国。', [
        ['hoth-sw-world', 'Hoth', '霍斯', '冰封星球，回声基地与帝国步行机的交战在这里发生。', '#c9e5fb'],
      ]],
      ['endor-sw-system', 'Endor', '恩多星系', '银河帝国在恩多附近建设第二颗死星。', [
        ['endor-sw-world', 'Endor', '恩多', '其森林卫星是伊沃克人的家园，第二死星的护盾发生器曾建在卫星上。', '#74a880'],
        ['forest-moon-endor-sw', 'Forest Moon of Endor', '恩多森林卫星', '伊沃克人的故乡，帝国为第二死星建造的护盾发生器位于这里。', '#679052', 'endor-sw-world'],
      ]],
      ['yavin-sw-system', 'Yavin', '雅文星系', '以第一颗死星的攻防战闻名。', [
        ['yavin-sw-world', 'Yavin', '雅文', '红橙色气态巨行星。第四卫星上的古庙曾是反抗军基地。', '#da815e'],
        ['yavin-4-sw', 'Yavin 4', '雅文四号', '雅文的第四颗卫星，义军曾在热带雨林的马萨西古庙设立基地。', '#65a477', 'yavin-sw-world'],
      ]],
      ['mustafar-sw-system', 'Mustafar', '穆斯塔法星系', '分离主义势力在克隆人战争末期撤往这里。', [
        ['mustafar-sw-world', 'Mustafar', '穆斯塔法', '熔岩地貌与采矿设施随处可见，欧比旺与阿纳金在这里交锋。', '#ca5b37'],
      ]],
      ['kamino-sw-system', 'Kamino', '卡米诺星系', '位于共和国常规星图边缘，曾被人为抹去记录。', [
        ['kamino-sw-world', 'Kamino', '卡米诺', '暴风雨频繁的海洋行星。当地的克隆技术被用来培育共和国军队。', '#719fb7'],
      ]],
      ['geonosis-sw-system', 'Geonosis', '吉奥诺西斯星系', '分离主义势力在此部署主力工厂。', [
        ['geonosis-sw-world', 'Geonosis', '吉奥诺西斯', '干燥岩石行星，吉奥诺西斯人修建巢穴和机器人生产线，克隆人战争在此爆发。'],
      ]],
      ['kashyyyk-sw-system', 'Kashyyyk', '卡希克星系', '伍基人的母星系统。', [
        ['kashyyyk-sw-world', 'Kashyyyk', '卡希克', '大片森林由高耸巨树组成，伍基人在树冠之间修筑聚落与交通网络。', '#729e6f'],
      ]],
      ['utapau-sw-system', 'Utapau', '尤塔帕星系', '共和国末期，格里弗斯一度在这里指挥分离主义部队。', [
        ['utapau-sw-world', 'Utapau', '尤塔帕', '地表遍布巨型天坑，城市沿坑壁建造，居民以飞行器与地表生物穿行其间。'],
      ]],
      ['felucia-sw-system', 'Felucia', '费卢西亚星系', '克隆人战争中的边境战区。', [
        ['felucia-sw-world', 'Felucia', '费卢西亚', '潮湿的丛林里生长着色彩鲜明的巨型菌类与植物。', '#a68bd1'],
      ]],
      ['dathomir-sw-system', 'Dathomir', '达索米尔星系', '暗夜姐妹的故事主要发生于此。', [
        ['dathomir-sw-world', 'Dathomir', '达索米尔', '红色地貌与危险野生动物环绕聚落，暗夜姐妹在此发展自己的传统。', '#a65363'],
      ]],
      ['mandalore-sw-system', 'Mandalore', '曼达洛星系', '曼达洛人历史与政治的中心。', [
        ['mandalore-sw-world', 'Mandalore', '曼达洛', '战争改变了地表环境，居民一度生活在穹顶城市中。'],
        ['concordia-sw-world', 'Concordia', '康科迪亚', '曼达洛的卫星，曾作为流放地，也与死神卫的活动有关。', '#8c9b84', 'mandalore-sw-world'],
      ]],
      ['jakku-sw-system', 'Jakku', '贾库星系', '帝国残部与新共和国在这里进行大战。', [
        ['jakku-sw-world', 'Jakku', '贾库', '沙漠上散落着大战留下的飞船残骸，蕾伊曾靠回收零件谋生。'],
      ]],
      ['exegol-sw-system', 'Exegol', '埃克西戈尔星系', '位于未知区域，与西斯永恒教团相关。', [
        ['exegol-sw-world', 'Exegol', '埃克西戈尔', '地表风暴和闪电频繁，地下设施被用于隐藏舰队。', '#6d79a8'],
      ]],
      ['jedha-sw-system', 'Jedha', '杰达星系', '信徒曾到杰达圣城朝圣，帝国在当地开采凯伯水晶。', [
        ['jedha-sw-world', 'Jedha', '杰达', '以圣城、寺庙和凯伯矿藏闻名的沙漠卫星。'],
      ]],
      ['scarif-sw-system', 'Scarif', '斯卡里夫星系', '帝国将军事项目档案保存在这里。', [
        ['scarif-sw-world', 'Scarif', '斯卡里夫', '热带海面散布岛屿，轨道护盾保护地表的帝国档案库。', '#60b5b4'],
      ]],
      ['corellia-sw-system', 'Corellia', '科雷利亚星系', '银河核心世界的重要造船中心。', [
        ['corellia-sw-world', 'Corellia', '科雷利亚', '汉·索罗的故乡，船坞和相关产业塑造了当地的经济。'],
      ]],
      ['mon-cala-sw-system', 'Mon Cala', '蒙卡拉星系', '蒙卡拉人和夸润人共享的家园。', [
        ['mon-cala-sw-world', 'Mon Cala', '蒙卡拉', '海洋世界，水下聚落与造船传统帮助当地文明参与银河事务。', '#5b93bf'],
      ]],
      ['kessel-sw-system', 'Kessel', '凯塞尔星系', '与香料运输及走私航线有关。', [
        ['kessel-sw-world', 'Kessel', '凯塞尔', '矿区因香料开采而闻名，航行者常提到穿过周边区域的凯塞尔航程。'],
      ]],
      ['nal-hutta-sw-system', 'Nal Hutta', '纳尔赫塔星系', '赫特人势力的核心区域之一。', [
        ['nal-hutta-sw-world', 'Nal Hutta', '纳尔赫塔', '沼泽地貌广布，赫特家族在此建立据点并经营其势力网络。', '#7c9b68'],
        ['nar-shaddaa-sw-world', 'Nar Shaddaa', '纳沙达', '纳尔赫塔的卫星，城市覆盖广阔，是走私者和雇佣兵的活动中心。', '#a38571', 'nal-hutta-sw-world'],
      ]],
      ['rishi-sw-system', 'Rishi', '里希星系', '共和国在里希卫星部署过预警设施。', [
        ['rishi-sw-world', 'Rishi', '里希', '外环行星，邻近的卫星曾设有共和国预警哨。'],
        ['rishi-moon-sw', 'Rishi Moon', '里希卫星', '共和国克隆人士兵驻守外环的预警哨直到分离势力发动袭击。', '#a79c8f', 'rishi-sw-world'],
      ]],
      ['cato-neimoidia-sw-system', 'Cato Neimoidia', '卡托内莫伊迪亚星系', '贸易联盟富裕的据点之一。', [
        ['cato-neimoidia-sw-world', 'Cato Neimoidia', '卡托内莫伊迪亚', '大桥式城市横跨山谷，克隆人战争后期发生过激战。'],
      ]],
      ['malastare-sw-system', 'Malastare', '马拉斯塔尔星系', '燃料开采和竞速活动使当地为外界熟知。', [
        ['malastare-sw-world', 'Malastare', '马拉斯塔尔', '达格人的故乡，地表有大量燃料矿藏。'],
      ]],
    ],
  },
  {
    title: '星际迷航', aliases: ['Star Trek', '星舰奇航记'], source: 'https://www.startrek.com/',
    systems: [
      ['cardassia-st-system', 'Cardassia', '卡达西星系', '卡达西联盟的政治中心。', [
        ['cardassia-prime-st-world', 'Cardassia Prime', '卡达西主星', '卡达西文明的母星，自治同盟战争末期遭受严重破坏。'],
      ]],
      ['andoria-st-system', 'Andoria', '安多利亚星系', '《Star Trek Star Charts》将安多利亚系对应到南河三。星图用南河三主星定位。', [
        ['andor-st', 'Andor', '安多尔', '安多利亚所环绕的气态巨行星。', '#a8accc'],
        ['andoria-st-world', 'Andoria', '安多利亚', '寒冷的卫星，安多利亚人在冰下发展出城市与航天文明。', '#a0daf6', 'andor-st'],
      ], undefined, { id: 'hyg-37173', source: 'https://memory-alpha.fandom.com/wiki/Andorian_system' }],
      ['tellar-st-system', 'Tellar', '泰拉尔星系', '《Star Trek Star Charts》将泰拉尔系对应到天鹅座 61。星图用 A 星定位。', [
        ['tellar-st-world', 'Tellar Prime', '泰拉尔主星', '泰拉尔人社会以辩论文化闻名，与地球、瓦肯及安多利亚共同推动联邦成立。'],
      ], undefined, { id: 'hyg-103879', source: 'https://memory-alpha.fandom.com/wiki/Tellar_system' }],
      ['betazed-st-system', 'Betazed', '贝塔泽德星系', '贝塔泽德人的母星系统。', [
        ['betazed-st-world', 'Betazed', '贝塔泽德', '迪安娜·特洛伊的家乡，许多居民具有心灵感应能力。'],
      ]],
      ['ferenginar-st-system', 'Ferenginar', '费伦吉纳星系', '费伦吉联盟的中心。', [
        ['ferenginar-st-world', 'Ferenginar', '费伦吉纳', '经常下雨的世界，贸易、契约与利润在当地社会中具有重要地位。', '#8a9c66'],
      ]],
      ['risa-st-system', 'Risa', '瑞萨星系', '星际舰队成员熟悉的休假地点。', [
        ['risa-st-world', 'Risa', '瑞萨', '当地借气候控制设施维持宜人的度假环境。', '#69b0b6'],
      ]],
      ['talos-st-system', 'Talos', '塔洛斯星系（星际迷航）', '《牢笼》中企业号调查的系统。', [
        ['talos-iv-st-world', 'Talos IV', '塔洛斯四号', '地表残破，幸存居民居于地下，并能以心灵能力制造逼真的幻象。'],
      ]],
      ['ceti-alpha-st-system', 'Ceti Alpha', '塞蒂阿尔法星系', '可汗一行被安置于这个系统。', [
        ['ceti-alpha-v-st-world', 'Ceti Alpha V', '塞蒂阿尔法五号', '邻近的六号行星毁灭后，当地环境剧变，幸存者长期被困于荒凉地表。'],
      ]],
      ['khitomer-st-system', 'Khitomer', '基托默星系', '联邦与克林贡关系史上的重要地点。', [
        ['khitomer-st-world', 'Khitomer', '基托默', '联邦与克林贡在这里签署协定，开启新的外交关系。'],
      ]],
      ['hobus-st-system', 'Hobus', '霍布斯星区', '《星际迷航》不同叙事版本中与罗穆卢斯灾难有关的区域，星图采用示意坐标。', [
        ['hobus-st-world', 'Hobus Region', '霍布斯星区锚点', '供浏览和路线规划使用的区域标记。影视版本对超新星的位置和过程有不同表述。'],
      ]],
      ['galorndon-st-system', 'Galorndon', '加洛恩登星系', '靠近罗穆卢斯中立区的系统。', [
        ['galorndon-core-st-world', 'Galorndon Core', '加洛恩登核心星', '环境恶劣，电磁干扰令救援和通讯困难。'],
      ]],
      ['organia-st-system', 'Organia', '奥加尼亚星系', '联邦与克林贡对峙曾在这里发生。', [
        ['organia-st-world', 'Organia', '奥加尼亚', '外表看似普通的聚落背后，是能够阻止双方冲突的奥加尼亚人。'],
      ]],
    ],
  },
);


FICTION_WORKS.push(
  {
    title: '光环', aliases: ['Halo'], source: 'https://www.halowaypoint.com/',
    systems: [
      ['epsilon-eridani-halo', 'Epsilon Eridani', '波江座 ε 星系（光环）', '人类的重要殖民与军事系统，致远星在这条世界线中属于该星系。', [
        ['tribute-halo', 'Tribute', '贡品星', 'UNSC 人类殖民地，致远星战事同样波及了贡品星上的居民。'],
        ['circumstance-halo', 'Circumstance', '环境星', '以大学和司法机构闻名的殖民地。'],
        ['beta-gabriel-halo', 'Beta Gabriel', '贝塔加百列', '水域广阔的殖民行星，2552 年遭遇星盟入侵。', '#709bc4'],
        ['tantalus-halo', 'Tantalus', '坦塔罗斯', '2552 年在星盟围攻波江座 ε 星系期间被玻璃化的人类殖民地。'],
      ], undefined, { id: 'hyg-16496', source: 'https://www.halopedia.org/Epsilon_Eridani_system' }],
      ['epsilon-indi-halo', 'Epsilon Indi', '印第安座 ε 星系', '人类殖民地丰饶星的所在地。', [
        ['harvest-halo', 'Harvest', '丰饶星', '为许多殖民地供应食物的农业世界，人类与星盟在此发生初次公开军事冲突。', '#8ba66e'],
      ], undefined, { id: 'hyg-108526', source: 'https://www.halopedia.org/Epsilon_Indi_system' }],
      ['sigma-octanus-halo', 'Sigma Octanus', '西格玛·奥克塔努斯星系', '人类与星盟围绕这个虚构双星系统的殖民世界交战。', [
        ['sigma-octanus-iv-halo', 'Sigma Octanus IV', '西格玛·奥克塔努斯四号', '星盟曾在这里搜寻先行者遗物，地面争夺与太空战同时展开。'],
      ]],
      ['hestia-halo', 'Hestia', '赫斯提亚星系', '军械与军事设施构成该地早期开发的重要部分。', [
        ['hestia-v-halo', 'Hestia V', '赫斯提亚五号', '气态巨行星，子午线是它的第七颗天然卫星。', '#cfb39a'],
        ['meridian-halo', 'Meridian', '子午线', '人类殖民地，在星盟攻击后由幸存居民重建，地下的先行者设施后来再度引起关注。', '#9a8e78', 'hestia-v-halo'],
      ]],
      ['tau-ceti-halo', 'Tau Ceti', '鲸鱼座 τ 星系（光环）', '《光环：初次反击》中，星盟的舰队和整备站集结于此。', [
      ], undefined, { id: 'hyg-8087', source: 'https://www.halopedia.org/Tau_Ceti_system' }],
    ],
  },
  {
    title: '基地', aliases: ['Foundation', '阿西莫夫'], source: 'https://www.apple.com/tv-pr/originals/foundation/',
    systems: [
      ['anacreon-foundation-system', 'Anacreon', '安纳克里昂星系', '银河帝国边缘的地方势力。', [
        ['anacreon-foundation-world', 'Anacreon', '安纳克里昂', '帝国衰微后成为独立王国，与端点星的基地发生冲突。'],
      ]],
      ['smyrno-foundation-system', 'Smyrno', '士麦那星系', '基地之外的四王国之一。', [
        ['smyrno-foundation-world', 'Smyrno', '士麦那', '银河边缘的地方王国，在帝国退潮后形成自己的权力中心。'],
      ]],
      ['korell-foundation-system', 'Korell', '科瑞尔星系', '《基地》中的商贸扩张场景。', [
        ['korell-foundation-world', 'Korell', '科瑞尔', '由科瑞尔共和国统治的世界，哈里·谢顿计划中的一次危机与基地对它的贸易关系有关。'],
      ]],
      ['kalgan-foundation-system', 'Kalgan', '卡尔根星系', '银河边缘的休闲与贸易世界。', [
        ['kalgan-foundation-world', 'Kalgan', '卡尔根', '骡子夺取行星后把它纳入自己的势力范围，用于经营其在银河的权力。'],
      ]],
      ['sayshell-foundation-system', 'Sayshell', '塞谢尔星系', '以塞谢尔联盟为背景的一组世界。', [
        ['sayshell-foundation-world', 'Sayshell', '塞谢尔', '贸易和地区政治的重要节点，位于盖娅相关旅程所经过的区域。'],
      ]],
      ['gaia-foundation-system', 'Gaia', '盖娅星系', '《基地边缘》中的关键地点。', [
        ['gaia-foundation-world', 'Gaia', '盖娅', '生物和环境运行在同一个集体意识之中，银河未来的几个方案在这里相遇。', '#70a898'],
      ]],
    ],
  },
  {
    title: '质量效应', aliases: ['Mass Effect', 'BioWare'], source: 'https://www.ea.com/games/mass-effect',
    systems: [
      ['arcturus-me-system', 'Arcturus', '大角星星系（质量效应）', '星联的近地军事枢纽，这里的科幻行星与现实中同名的大角星关联。', [
        ['themis-me-world', 'Themis', '忒弥斯', '大角星星系的行星之一。星联在附近的大角星空间站组织舰队活动。'],
      ], undefined, { id: 'hyg-69451', source: 'https://masseffect.fandom.com/wiki/Arcturus' }],
      ['utopia-me-system', 'Utopia', '乌托邦星系', '包含人类殖民世界伊甸主星的地方。', [
        ['eden-prime-me-world', 'Eden Prime', '伊甸主星', '星联较早建立的人类殖民地之一。普洛仙信标的发掘引来桀斯袭击。'],
      ]],
      ['helios-me-system', 'Eriksson', '埃里克松星系', '《质量效应：仙女座》中位于仙女座星系赫利俄斯星团，星图在 M31 内示意其位置。', [
        ['habitat-7-me-world', 'Habitat 7', '栖息地七号', '开拓者最先登陆的候选世界之一，强烈放电和异常浮空岩石构成地表环境。'],
      ], [10.9, 41.5, 2_538_000]],
      ['aralakh-me-system', 'Aralakh', '阿拉拉克星系', '克洛根母星所在的系统。', [
        ['tuchanka-me-world', 'Tuchanka', '图岑卡', '核战争后地表荒凉，克洛根氏族在严酷生态下建立新的生存秩序。', '#ae7d51'],
      ]],
      ['tikkun-me-system', 'Tikkun', '提昆星系', '奎利人与桀斯争夺母星所处的系统。', [
        ['rannoch-me-world', 'Rannoch', '兰诺克', '奎利人的故乡，晨曦战争后由桀斯控制。游戏中围绕是否重返行星出现重大抉择。'],
      ]],
      ['pranas-me-system', 'Pranas', '普拉纳斯星系', '赛拉睿母星所在系统。', [
        ['surkesh-me-world', 'Sur’Kesh', '苏尔凯什', '森林和湿地广布，当地研究设施与克洛根基因噬体的故事相连。', '#749d76'],
      ]],
    ],
  },
  {
    title: '沙丘', aliases: ['Dune', '弗兰克·赫伯特'], source: 'https://www.dunenovels.com/',
    systems: [
      ['delta-pavonis-dune-system', 'Delta Pavonis', '孔雀座 δ 星系（沙丘）', '厄崔迪家族在前往厄拉科斯之前的封地。', [
        ['caladan-dune-world', 'Caladan', '卡拉丹', '海洋与雨水塑造了当地生态。保罗在厄崔迪家族接管香料产地之前在这里成长。', '#6496b1'],
      ], undefined, { id: 'hyg-98924', source: 'https://www.dunenovels.com/' }],
      ['ophiuchi-dune-system', '36 Ophiuchi', '蛇夫座 36 星系（沙丘）', '《沙丘》词汇表所列的 36 Ophiuchi B（B Ophiuchi）是吉迪主星的母星。', [
        ['giedi-prime-dune-world', 'Giedi Prime', '吉迪主星', '密集工业设施与严酷的统治方式构成哈克南家族封地的特色。'],
      ], undefined, { id: 'hyg-119135', source: 'https://www.dunenovels.com/' }],
      ['alkaurops-dune-system', 'Alkaurops', '阿尔卡乌洛普斯星系（沙丘）', '伊克斯是 Alkalurops（牧夫座 μ）系统的第九颗行星，以精密机械闻名。', [
        ['ix-dune-world', 'Ix', '伊克斯', '以精密机械与复杂技术产品闻名的世界。'],
      ], undefined, { id: 'hyg-75182', source: 'https://www.dunenovels.com/' }],
      ['thalim-dune-system', 'Thalim', '萨利姆星系', '特莱拉工业体系所在地。', [
        ['tleilax-dune-world', 'Tleilax', '特莱拉', '贝尼·特莱拉人以生物工程闻名，培养技术参与了帝国政治和交易。'],
      ]],
      ['sigma-draconis-dune-system', 'Sigma Draconis', '天龙座 σ 星系（沙丘）', '科里诺统治时期的监狱行星所在区域。', [
        ['salusa-dune-world', 'Salusa Secundus', '萨卢萨·塞康达斯', '帝国的监狱世界，也是训练萨多卡军团的地方。'],
      ], undefined, { id: 'hyg-95799', source: 'https://www.dunenovels.com/' }],
    ],
  },
  {
    title: '苍穹浩瀚', aliases: ['The Expanse', '太空无垠'], source: 'https://www.amazon.com/dp/B08B49T7TZ',
    systems: [
      ['laconia-expanse-system', 'Laconia', '拉科尼亚星系', '经环门到达的星系，后成为杜阿尔特政权的基地。', [
        ['laconia-expanse-world', 'Laconia', '拉科尼亚', '殖民者在这里发现了外星基础设施，并以其支持造舰与政治扩张。'],
      ]],
      ['freehold-expanse-system', 'Freehold', '自由领星系', '环门网络开放后的一处人类殖民区。', [
        ['freehold-expanse-world', 'Freehold', '自由领', '建立自治传统的边疆殖民地，与其他殖民地通过环门发生贸易和往来。'],
      ]],
      ['bara-gaon-expanse-system', 'Bara Gaon', '巴拉高昂星系', '环门世界之一，人类定居点逐渐发展为区域节点。', [
        ['bara-gaon-expanse-world', 'Bara Gaon', '巴拉高昂', '与拉科尼亚扩张时期的跨系统活动有关的殖民世界。'],
      ]],
    ],
  },
  {
    title: 'EVE Online', aliases: ['星战前夜', '新伊甸'], source: 'https://universe.eveonline.com/',
    systems: [
      ['amarr-eve-system', 'Amarr', '艾玛星系', '艾玛帝国核心系统。', [['amarr-prime-eve', 'Amarr Prime', '艾玛主星', '帝国的政治与宗教中心，星际城市和帝国权力围绕其发展。']]],
      ['luminaire-eve-system', 'Luminaire', '卢米纳尔星系', '盖伦特和加达里文明均发源于这个系统。', [
        ['gallente-prime-eve', 'Gallente Prime', '盖伦特主星', '盖伦特文明的发源地，也是联邦早期历史的核心。'],
        ['caldari-prime-eve', 'Caldari Prime', '加达里主星', '加达里文明的故乡，在联邦与加达里合众国的冲突中多次成为焦点。'],
      ]],
      ['new-caldari-eve-system', 'New Caldari', '新加达里星系', '加达里政治与企业力量的重要中心。', [['new-caldari-eve-world', 'New Caldari Prime', '新加达里主星', '行政和企业设施与加达里合众国的运转相连。']]],
      ['pator-eve-system', 'Pator', '帕托尔星系', '米玛塔尔人的历史和共和国政治中心。', [['matar-eve-world', 'Matar', '玛塔尔', '米玛塔尔人的祖源世界，也是部族社会的重要象征。']]],
      ['jita-eve-system', 'Jita', '吉他星系', '新伊甸交易最活跃的恒星系统之一。', [['jita-iv-eve', 'Jita IV', '吉他 IV', '著名的吉他 IV 第四卫星贸易枢纽位于这一行星的卫星附近。']]],
      ['dodixie-eve-system', 'Dodixie', '多迪谢星系', '盖伦特空间的地区交易系统。', [['dodixie-ix-eve', 'Dodixie IX', '多迪谢 IX', '附近的轨道站连接货运、商贸和独立飞行员。']]],
      ['rens-eve-system', 'Rens', '伦斯星系', '米玛塔尔空间的传统贸易枢纽。', [['rens-vi-eve', 'Rens VI', '伦斯 VI', '邻近的轨道站长期服务于区域买卖和物流。']]],
      ['hek-eve-system', 'Hek', '赫克星系', '新伊甸米玛塔尔区域的贸易和航行系统。', [['hek-viii-eve', 'Hek VIII', '赫克 VIII', '该行星周边的空间站是区域交易活动的一部分。']]],
    ],
  },
);


FICTION_WORKS.push(
  {
    title: '异形', aliases: ['Alien', 'Aliens'], source: 'https://www.20thcenturystudios.com/movies/alien',
    systems: [
      ['zeta-reticuli-alien-system', 'Zeta II Reticuli', '网罟座 ζ² 星系（异形）', '《异形》及授权桌游的星图把卡尔帕莫斯系统放在网罟座 ζ²。', [
        ['calpamos-alien', 'Calpamos', '卡尔帕莫斯', '气态巨行星，拥有阿刻戎与 LV-223 两颗故事涉及的卫星。', '#c8a484'],
        ['lv426-alien', 'LV-426', 'LV-426（阿刻戎）', '发现废弃飞船的岩石卫星，后来建立了哈德利希望殖民地。', '#778a9c', 'calpamos-alien'],
        ['lv223-alien', 'LV-223', 'LV-223', '《普罗米修斯》中的远征目标，地表留有工程师的设施。', '#978a84', 'calpamos-alien'],
      ], undefined, { id: 'hyg-15333', source: 'https://freeleaguepublishing.com/games/alien/' }],
    ],
  },
  {
    title: '星空', aliases: ['Starfield', '贝塞斯达'], source: 'https://bethesda.net/en/game/starfield',
    systems: [
      ['alpha-centauri-starfield', 'Alpha Centauri', '半人马座 α 星系（星空）', '联合殖民地的重要行政区域。', [
        ['jemison-starfield', 'Jemison', '杰米森', '新亚特兰蒂斯所在的行星，同时也是群星组织的活动中心。', '#78a895'],
        ['bondar-starfield', 'Bondar', '邦达尔', '靠近主星的炽热岩质行星，火山地貌广布。'],
        ['gagarin-starfield', 'Gagarin', '加加林', '加加林登陆点曾服务于殖民战争期间的机甲工业。'],
        ['olivas-starfield', 'Olivas', '奥利瓦斯', '星系外侧的气态巨行星，拥有多颗卫星。', '#caad90'],
      ], undefined, { id: 'hyg-71456', source: 'https://starfieldwiki.net/wiki/Starfield:Alpha_Centauri' }],
      ['cheyenne-starfield', 'Cheyenne', '夏延星系', '自由星系联盟的权力中心之一。游戏星表编号为 Gl 566 A，对应牧夫座 ξ A。', [
        ['akila-starfield', 'Akila', '阿基拉', '阿基拉城及其外围荒野塑造了殖民地的生活方式，城墙外有危险野生动物。'],
      ], undefined, { id: 'hyg-72432', source: 'https://starfieldwiki.net/wiki/Starfield:Cheyenne' }],
      ['volii-starfield', 'Volii', '沃利星系', '以霓虹城的工业与商业闻名。', [
        ['volii-alpha-starfield', 'Volii Alpha', '沃利 α', '海洋行星，霓虹城最初依托渔业平台发展起来。', '#4da9ba'],
      ], undefined, { id: 'hyg-64720', source: 'https://starfieldwiki.net/wiki/Starfield:Volii' }],
      ['narion-starfield', 'Narion', '纳里昂星系', '人类殖民战争的历史地点之一。', [
        ['anselon-starfield', 'Anselon', '安塞隆', '气态巨行星，维克特拉和克里特均为它的卫星。', '#c5a58a'],
        ['vectera-starfield', 'Vectera', '维克特拉', '开场采矿任务发生的卫星，阿尔戈斯公司的设施位于这里。', '#8d959d', 'anselon-starfield'],
        ['kreet-starfield', 'Kreet', '克里特', '安塞隆的卫星，联合殖民地曾在这里建立研究设施。', '#9caca7', 'anselon-starfield'],
      ], undefined, { id: 'hyg-88327', source: 'https://starfieldwiki.net/wiki/Starfield:Narion' }],
      ['porrima-starfield', 'Porrima', '波里马星系', '人类边疆上的一组殖民天体。', [
        ['porrima-ii-starfield', 'Porrima II', '波里马二号', '天堂度假设施所在地，也是古老殖民飞船抵达时发生争议的目的地。'],
      ], undefined, { id: 'hyg-61748', source: 'https://starfieldwiki.net/wiki/Starfield:Porrima' }],
    ],
  },
  {
    title: '星际公民', aliases: ['Star Citizen', 'RSI'], source: 'https://robertsspaceindustries.com/starmap',
    systems: [
      ['stanton-sc', 'Stanton', '斯坦顿星系', '企业在这里经营城市、工业和航运。', [
        ['arccorp-sc', 'ArcCorp', '弧光星', '地表开发密集，18 区是飞行员常用的城市入口。'],
        ['hurston-sc', 'Hurston', '赫斯顿', '工业企业统治下的行星，洛维尔是主要着陆点。'],
        ['microtech-sc', 'microTech', '微科星', '寒冷行星，新巴贝奇与微科公司研发设施集中于此。', '#b4d2e4'],
        ['crusader-sc', 'Crusader', '十字军', '气态巨行星，云层中的奥里森以造船和悬浮建筑闻名。', '#c29198'],
      ]],
      ['pyro-sc', 'Pyro', '派罗星系', '边境系统，长期由独立团体和帮派争夺资源。', [
        ['monox-sc', 'Monox', '莫诺克斯', '派罗的行星之一，偏远聚落靠当地资源和跨星系补给运转。'],
      ]],
      ['terra-sc', 'Terra', '泰拉星系', '人类帝国的重要政治与商业系统。', [
        ['terra-iii-sc', 'Terra III', '泰拉三号', '泰拉的核心世界。繁忙的城市和贸易连接使其成为帝国政治中的重要地点。'],
      ]],
    ],
  },
);


