# cross/starfield — 星空核验中顺带得到的可复用资料

## starfieldwiki.net 的 MediaWiki API 可用，但模板表格只在渲染结果里
- 事实：`https://starfieldwiki.net/w/api.php?action=parse&page=Starfield:XXX&prop=wikitext&format=json&formatversion=2` 可直接取整页 wikitext（无需 section）；但系统页的行星/卫星/人造天体表由 `{{System Table}}` 模板 + SMW 查询生成，wikitext 里只有一行模板调用，必须改用 `prop=text`（或直接读渲染页）才能拿到 “Artificial Satellites / Planets / Moons” 表。
- 来源：https://starfieldwiki.net/w/api.php?action=parse&page=Starfield:Alpha_Centauri_System&prop=text&format=json&formatversion=2
- 定位：渲染文本 §Artificial Satellites：`There are three artificial satellites in the system` 及三行表（Deimos Armored Transport | Derelict Ship | Grissom；Starstation RE-939 | Starstation | Voss；The Eye | Starstation | Jemison）
- 可用于：任何要抓 Starfield Wiki 表格的核验；也可提醒“只看 wikitext 会漏掉全部表格成员”
- 可信度：community（游戏 Wiki 转录，API 行为可复现）

## 星空的 `eid` 就是本仓库 HYG 表的行号，可直接当真实恒星外键
- 事实：Starfield Wiki 系统信息框的 `eid` 与 `public/data/stars-hyg.json` 的元组第 0 列（本仓库 `hyg-<n>` 的 n）逐位相同：Toliman `eid=71453`、`id=Gl 559B`（= Alpha Cen B，HYG 71453 别名 Toliman / Alp Cen B / HIP 71681）；Cheyenne `eid=72432`、`id=Gl 566A`（= 牧夫座 ξ A，HYG 72432 `37Xi Boo`，谱型 G8V+K4V）；Maheo `eid=118988`、`id=Gl 566B`（HYG 118988 `Gl 566B`，K4 Ve，21.85 ly，Wiki Notes 明言对应 Xi Boötis B）；Volii `eid=64720`；Narion `eid=88327`；Sol `eid=0`。Porrima 页例外，没有 eid 字段，只有 `id=GL 482A`。
- 来源：https://starfieldwiki.net/w/api.php?action=parse&page=Starfield:Toliman_System&prop=wikitext&format=json&formatversion=2 ；Starfield:Maheo_System、Starfield:Cheyenne_System、Starfield:Sol_System 同接口；public/data/stars-hyg.json
- 定位：各页 `{{System Infobox}}` 的 eid / id 行；HYG 元组 [71453,"Toliman",…] 与 aliases["71453"]
- 可用于：任何把虚构系统锚到真实恒星的核验（星空本身、以及需要 Alpha Cen B / 牧夫座 ξ B 的其他作品）：不必再靠光谱/距离猜映射，`eid` 即 HYG 行号；也说明“同一真实双星的两颗子星在本目录里是两行”（A/B 各有 id），新增虚构恒星前先查 `hyg-<eid>` 是否已存在
- 可信度：community（Wiki 转录）+ official（游戏数据字段），映射本身可验证

## 半人马座 α 三星与牧夫座 ξ 的真实 id
- 事实：HYG 表把半人马座 α 拆成三行：71456（Rigil Kentaurus / Alp Cen A / HIP 71683）、71453（Toliman / Alp Cen B / HIP 71681）、70666（Alpha Centauri C / 比邻星 / HIP 70890）；牧夫座 ξ 拆成 72432（A，G8V+K4V 合成谱）与 118988（B，K4 Ve）。太阳不在这套 `hyg-` id 空间里：元组 [0,"Sol",…] 在加载时被跳过，太阳以 `solarBodies` 的 `sol` 存在。
- 来源：public/data/stars-hyg.json（aliases 表）；src/pages/index/(index).vue 第 3547 行 `if (t[0] === 0) continue; // Sun is in solarBodies`
- 定位：aliases 的 71456 / 71453 / 70666 条目；stars 元组中 118988 行
- 可用于：阿凡达（Proxima = hyg-70666）、任何使用半人马座 α / 牧夫座 ξ 的作品；避免为 B 子星另造恒星而重复
- 可信度：official（HYG v4.1 数据）

## 恒星星表与游戏数值不一致（星空）
- 事实：游戏星表给 Alpha Centauri A 半径 862,420 km、质量 1.10、温度 5790、星等 4.37；HYG 71456 的值不同。Toliman 601,086 km / 0.90 / 5035；Maheo 530,580 km / 0.70 / 4540。游戏为玩法压缩了距离（系统内行星 a=0.75+0.55i AU 是导入器公式，不是实测），真实半人马座 α 的行星并不存在。
- 来源：同上的系统信息框；audit/findings/starfield-starcitizen-eve.json
- 定位：`{{System Infobox}}` 的 radius / mass / temp / magnitude 行
- 可用于：任何把“游戏内恒星参数”当真实恒星参数的核验：应保留 HYG 真实值，游戏值只作展示注记
- 可信度：community（Wiki 转录游戏值）

## 中文译名无法从 bilibili 星空 Wiki 取得
- 事实：`https://wiki.biligame.com/starfield/api.php?action=parse&page=…` 与 `action=query&list=search` 全部返回 HTTP 567（被拦截），无法核对 “The Eye”“Starstation RE-939” 等官方简中译名；英文 Wiki 无中文跨语言版本。故本次 zh 留空、由 name 回退，不臆造译名。
- 来源：https://wiki.biligame.com/starfield/api.php（inaccessible，567）
- 定位：任意页面/搜索请求
- 可用于：提醒后续核验“不要凭印象写官方中文名”；也标出该站点在当前离线环境下不可用
- 可信度：estimate（仅记录不可达状态）

## 星空 Alpha Centauri 的人造天体共 3 个，导入器只读了行星/卫星表
- 事实：Alpha Centauri System 有 3 个人造天体：Deimos Armored Transport（Derelict Ship，orbits=Grissom，废弃运输船，可能刷 Spacers/Crimson Fleet）、Starstation RE-939（Starstation，orbits=Voss，UC 研究站，被 Va'ruun Zealots 袭击，可探索）、The Eye（Starstation，orbits=Jemison，Constellation 所有、Vladimir Sall 维护的深空扫描站，预告片中编号 LO-868）。三者在 `{{System Table}}` 渲染表里，wikitext 与行星/卫星导入逻辑都不会读到，所以整个分类缺失；Deimos 是残骸飞船，不是空间站，本次未新增。
- 来源：https://starfieldwiki.net/w/api.php?action=parse&page=Starfield:The_Eye&prop=wikitext…；Starfield:Starstation_RE-939 同接口；Starfield:Alpha_Centauri_System&prop=text
- 定位：各站 `{{Place Infobox}}` 的 orbits / type；系统页 §Artificial Satellites 渲染表
- 可用于：任何“只导入行星/卫星”的星表都会漏掉空间站与飞船残骸；后续补齐同类作品（星际公民、EVE）时应单独扫描 station/satellite 表
- 可信度：game（Wiki 转录游戏数据）
