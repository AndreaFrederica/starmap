# CROSS-WORK 公共资料夹

各作品的核验子智能体在这里汇总“顺手发现的、不属于本作品”的可复用资料，方便其他作品直接查，不必重复开网页。

## 使用规则

1. 每个子智能体只负责**一个作品**的补齐与 unresolved 处理。
2. 若在核验中看到对其他作品有用的资料（例如同一颗现实恒星、同一套天文数据、同一本书的页码、可复用的模型/许可信息），写进 `audit/findings/cross/<作品或主题>.md`，不要写进本文件（避免并发覆盖）。
3. 协调者会把 `cross/*.md` 合并回本文件；合并后本文件是唯一公共入口。
4. 每条资料写：**主题 / 事实 / 来源 URL / 定位（信息框/章节/表）/ 对其他作品有什么用 / 可信度**。
5. 只写真正打开过的页面；打不开的标 `inaccessible`。

## 已合并条目

### alien

# 异形（Alien）跨作品资料

本文件由「异形」核验子智能体写入。下列事实均来自本次实际打开的页面（avp.fandom.com MediaWiki API `action=parse&page=<PAGE>&format=json&prop=wikitext`，以及 NASA NSSDCA fact sheet）。异形相关页均可访问，无 `inaccessible`。

## Zeta Reticuli 是宽双星，且 Xenopedia 的行星名册把两份分量的成员分开列

- 事实：**Zeta Reticuli System** 被明确称为 “a wide binary star system”，含 **两颗黄矮星** ζ¹ Reticuli 与 ζ² Reticuli，距地球 **39.16 ly / 12.01 pc**（信息框 `type=Yellow dwarf (Zeta1 and Zeta2 Reticuli)`）。§Planets 名册：**KG-348 绕 ζ¹**；**三颗未命名行星 + Calpamos（含 LV-426、LV-223、一颗未命名卫星）绕 ζ²**。也就是说“ζ¹ 只有 KG-348、ζ² 是 Calpamos 系”是资料本身的分法，不是星图臆断。
- 来源：https://avp.fandom.com/wiki/Zeta_Reticuli_System
- 定位：信息框（type / ly / parsec / region / sector）+ 导言 + §Planets 列表
- 可用于：异形（hyg-15293 = ζ¹、hyg-15333 = ζ²）；任何把 HYG 的 ζ¹/ζ² 两颗宿主当独立系统、但作品又把它们当“一个 Zeta Reticuli System”的条目——需要在 multipleStars 里补一对宽双星，UI 上才能看出二星同系（现实分离为数千 AU 量级，见 `audit/output/fiction-audit.csv` 中 ζ¹+ζ² 那条 `relation` 行；本次未复核该条所引页面）。
- 可信度：community（授权 RPG 银河图转述；39.16 ly 为四舍五入到 ζ¹/ζ² 平均距离）

## KG-348 的“数颗未命名卫星”：信息框为空、正文有一句

- 事实：KG-348 的信息框 **`|Moons=` 是空的**，但 §Description 末句写 “KG-348 also had several unnamed moons.”（ref = *Alien: Isolation*）。全页没有卫星数量、名称、半径或轨道。另：Class=Jovian gas giant，距 “the heart of the system” **6.2 AU**，Sevastopol Station 在轨，2137 年坠入行星大气烧毁。
- 来源：https://avp.fandom.com/wiki/KG-348
- 定位：信息框（Class / Moons / Points of interest）+ 导言 + §Description 末句
- 可用于：异形 / kg-348-alien 的卫星占位；同类“正文说 several、信息框留空”的天体应只按最低数目补占位（本作品补 2 颗）。
- 可信度：community（原作出处为游戏）

## Sevastopol Station 没有任何轨道高度

- 事实：信息框只有 `|location=[[KG-348]] orbit`，正文只有 “a space station orbiting the gas giant KG-348”“in orbit of the planet”“orbit above KG-348”；**全页无高度、半长轴、轨道周期**。站内检索 `insource:"82,000"` 为空，即 82,000 km 在 AVP wiki 上不存在。
- 来源：https://avp.fandom.com/wiki/Sevastopol_Station
- 定位：信息框 location + 导言/§History 各次“in orbit of”“orbit above”表述
- 可用于：异形 / sevastopol-alien 的 `semi_major_axis`：只能标 estimate，用“1.17 R 母体半径”这类显示轨道表达，不可写成有出处的公里数。
- 可信度：community

## Calpamos 的环：确认存在，无内外径

- 事实：Calpamos 是 **ringed gas giant**，第四行星，位于 ζ² 宜居带内或附近，有 **3 颗卫星**（LV-426、LV-223、一颗未命名）；环“much like the planet Saturn”，被认为是 **约 4000 万年前一颗卫星被撕裂的残骸**（LV-426 被捕获时的引力变动所致），引 *Aliens: Colonial Marines Technical Manual* p.137。信息框 Atmosphere = Hydrogen, Helium, trace gasses。**全页无环半径/宽度**。
- 来源：https://avp.fandom.com/wiki/Calpamos
- 定位：信息框（Moons / Atmosphere）+ §Overview 第 1–2 句
- 可用于：异形 / calpamos-ring；任何需要“有环巨行星但只有定性描述”的环体补齐。
- 可信度：community（环成因出自 CMTM，属授权参考书）

## 土星半径口径与环系内外缘（有环巨行星替身的标准尺子）

- 事实：土星**赤道半径（1 bar）60,268 km**、**体积平均半径 58,232 km**；主环系自 **D 环内缘 66,900 km（1.110 R_eq）** 到 **F 环 139,826 km（2.320 R_eq）**；其间 A 环外缘 136,780 km（2.270 R_eq）、Encke 缝 133,410 km（2.214 R_eq）、Keeler 缝 136,487 km（2.265 R_eq）、C 环内缘 74,658 km（1.239 R_eq）。
- 来源：https://nssdc.gsfc.nasa.gov/planetary/factsheet/saturnfact.html ；https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html
- 定位：Saturn Fact Sheet（Equatorial radius / Volumetric mean radius）；Saturnian Rings Fact Sheet 表（Saturn Equator 60,268 / D inner edge 66,900 / A outer edge 136,780 / F ring 139,826）
- 可用于：**所有以土星为替身的有环巨行星**（calpamos-alien、andor-st、任何 ring 类型补齐）：环系取 1.110 R → 2.320 R，乘各自母体半径即可；注意星图多数巨行星半径用的是**体积平均半径**（土星 58,232、木星 69,911），换算环半径时用同一口径，否则会系统性偏大约 3.5%。
- 可信度：official（NASA NSSDCA）

## 木星半径口径

- 事实：木星**赤道半径 71,492 km**、**体积平均半径 69,911 km**、极半径 66,854 km。星图 kg-348-alien 用的 69,911 km 是体积平均半径，不是赤道半径。
- 来源：https://nssdc.gsfc.nasa.gov/planetary/factsheet/jupiterfact.html
- 定位：Jupiter Fact Sheet（Equatorial radius / Polar radius / Volumetric mean radius，与 Earth 列并排）
- 可用于：所有以木星为替身的类木巨行星（kg-348-alien、talos-giant-endfield 等）；引用“木星半径”时须说明是哪一个口径，赤道/平均差 2.2%。
- 可信度：official（NASA NSSDCA）

## API 技巧（avp.fandom.com）

- **`prop=wikitext` 不带 section 参数**即可一次拿到整页 wikitext（几 KB–几十 KB），比逐节抓省事；`section=0` 只给信息框+导言，适合快速核对 infobox。
- **`list=search&srsearch=insource:"82000"`** 可确认某个数值是否真的存在于 wiki 上（本次对 `82,000` 返回空，直接证伪“82,000 km 有出处”）。注意 insource 对数字中的逗号敏感，`82,000` 与 `82000` 要分开试。
- avp.fandom.com 的条目底部都挂 `[[Category:Planets]]`/`[[Category:Zeta Reticuli]]` 之类的分类，但**系统成员关系应以系统页 §Planets 列表为准**（分类页本次未逐页打开核对）。

---

### avatar

# cross: 阿凡达核验时顺手取得的可复用资料

## Alpha Centauri 三合星（可复用于任何以 AC 为舞台的作品：三体、阿凡达、其他）

- 事实：ACA/ACB 为高偏心率双星，e=0.52，间距在 11.2–35.6 AU 之间变化，周期略小于 80 年，近星点年份 1955、2035、2115、2195；ACC（比邻星）距 AB 超过 10,000 AU，受二者弱束缚，绕行约需一百万年，距地球约近 0.13 光年。ACA 比太阳大 20%，ACC 只有太阳的 20%、温度不到其一半。坐标 RA 14h 39.6m，Dec −60°50′。
- 来源：https://james-camerons-avatar.fandom.com/wiki/Alpha_Centauri_System
- 定位：§Stellar system（"Alpha Centauri A and B have a highly elliptical orbit (e = 0.52) … separation ranging from 11.2 to 35.6 AU"；"ACC, located more than 10,000 AU away … takes approximately a million years to orbit"）；信息框星表三行
- 可用于：三体（hyg-71456 即 ACA，Trisolaris 1.18 AU 绕 ACA；目录把 ACA 当作单颗 1 M☉ 恒星处理，双星 11.2–35.6 AU 的扰动未建模）；阿凡达（hyg-71456=ACA、hyg-71453=ACB、hyg-70666=Proxima，同一颗星被这两个作品共用）
- 可信度：community（fandom 转引 An Activist Survival Guide p.3 与 Wikipedia 最亮星表；数值与真实天文一致，可当官方星表用）

## Alpha Centauri A 的候选真实行星 Ab（与三体的 Trisolaris 可能同轨）

- 事实：ACA 有一颗 2021 年发现、2025 年可能再次观测到的候选系外行星 Alpha Centauri Ab（又称 Rigil Kentaurus B / Candidate 1），质量约与土星相当，位于宜居带，可能拥有宜居卫星或特洛伊行星；仍未被确认。
- 来源：https://james-camerons-avatar.fandom.com/wiki/Polyphemus
- 定位：§Real Life（"an actual exoplanet candidate discovered in 2021 and possibly spotted again in 2025 where Polyphemus would be around Alpha Centauri A, named Alpha Centauri Ab … about the mass of Saturn"）
- 可用于：三体（Trisolaris 设在 1.18 AU，正落在 Ab 候选轨道量级，若把真实候选行星加入 ACA 需先解决与 Trisolaris 的同轨问题）；阿凡达（Polyphemus 的 1.12–1.2 AU 同样与之重叠）
- 可信度：official（该段有 Wikipedia 引注，但候选行星本身仍未确认）

## 比邻星（hyg-70666）的真实行星与质量定标

- 事实：Proxima Centauri 质量 0.1221 M☉（GM=1.6204e10 km³/s²）。用该质量对目录既有 proxima-b（a=0.04856 AU）开普勒反解得到 11.186 天，与真实周期 11.19 天吻合，故该 GM 可直接用于任何新增的比邻星天体；目录既有 proxima-d 在 0.02885 AU。
- 来源：https://james-camerons-avatar.fandom.com/wiki/Alpha_Centauri_System
- 定位：§Stars（ACC = Proxima Centauri, red dwarf, "only 20% of the size of the Sun and less than half its temperature"）；质量与周期核对用目录自身 proxima-b 参数
- 可用于：任何在比邻星系统添加虚构天体的作品（阿凡达的 ACC 三星即挂在此）；避免再用 1 M☉ 默认值算周期（会用错 8 倍）
- 可信度：estimate（恒星质量为标准值，周期反解为本次计算）

## 方法：Lagrange 共轨天体不计入卫星数

- 事实：Polyphemus 的 L4/L5 位置各有一颗共轨小行星 Poly-L4（直径 337 km）、Poly-L5（直径 611 km），条目原文 "a planetoid, meaning it is neither a planet or a moon … a co-orbital asteroid that orbits the gas giant Polyphemus … in the L4 Lagrangian point"。因此系统页把 L4/L5 列入"14 颗卫星"属于行文松散，物理上 Hill 球内的卫星与三角点上的共轨体互斥，计数时必须排除。
- 来源：https://james-camerons-avatar.fandom.com/wiki/Poly-L4 、https://james-camerons-avatar.fandom.com/wiki/Poly-L5
- 定位：两页导言首段；信息框 diameter=337 km / 611 km；Poly-L5 页称 Poly-L4 为 "its smaller sister planetoid"
- 可用于：其他含特洛伊/共轨天体的作品（星球大战、群星等）；凡"某行星有 N 颗卫星"的表述都要先确认是否把 L4/L5 或环系算进去
- 可信度：game（两页页首均声明内容来自 2009 年《Avatar: The Game》数据挖掘，非正典）

---

### dune

# 沙丘（Dune）跨作品资料

本文件由「沙丘」核验子智能体写入。事实均来自实际打开的 dune.fandom.com MediaWiki API（`api.php?action=parse&page=<PAGE>&format=json&prop=wikitext`），或本仓库 `public/data/stars-hyg.json`（HYG v4.1）。

## 沙丘系真实恒星锚点（其他作品若复用同一颗真实恒星可直接抄）

| 作品名 | HYG id | 光谱 | 距地球 (ly) | 星图取用质量 (M☉) | 来源/定位 |
|---|---|---|---|---|---|
| Canopus / Alpha Carinae | hyg-30365 | F0Ib（白超巨星） | 309.15（Stars 页 312.7） | 17（`estimateStellarMassSolar` Ib+F） | Stars §Alpha Carinae |
| Delta Pavonis | hyg-98924 | G5IV-Vvar | 19.92 | 1.012 | Caladan 页引 Terminology：third planet |
| Gamma Piscium = Gamma Waiping | hyg-114609 | G7III（黄巨星） | 137.97（Stars 页 130.9） | 2.5 | Stars §Gamma Waiping；Salusa 页引 Terminology p.341 |
| Epsilon Ophiuchi = Yed Posterior = Epsilon Alangue | hyg-79640 | G8III | 106.45（Stars 页 107.5） | 2.5 | Stars §Epsilon |
| 36 Ophiuchi B = Guniibuu B | hyg-119135 | K1Ve（Stars 页称“orange giant”） | 19.52（Stars 页 19.5） | 0.7611 | Stars §Ophiuchi |
| Sigma Draconis = Alsafi | hyg-95799 | K0V | 18.77（Stars 页 18.8） | 0.8 | Stars §Sigma Draconis |
| Mu1 Bootis = Alkalurops | hyg-75182 | F0V | 113.13 | 1.4 | Alkalurops 页“home to planet Ix” |

- 可信度：光谱/距离为 HYG 实测（official 级天文数据），质量为星图估算（estimate）。
- 可用于：任何需要“真实恒星 + 虚构行星”的核对；先用这张表确认母星质量，再验开普勒，能避免重复算一遍。

## 星图质量估算的坑：`G7III` 会被读成 `II`

- 事实：`src/data/stellarParameters.ts` 的 `estimateStellarMassSolar` 用正则 `/Ia\+|Ia0|Iab|Ib|Ia|II|III|IV|V/i` 取光度级，`II` 排在 `III` 前面，故 **`G7III`/`G8III` 实际匹配到 `II`**，返回 G 型 II 的 2.5 M☉；按字面 III 应为 1.5 M☉。目录里 Salusa(8 AU/5227.13 d) 与 Poritrin(9 AU/6237.24 d) 反推出来正好是 2.5 M☉，可证。
- 来源：本仓库代码 + 上述两行的周期反算（`M = a³/P²`）。
- 可用于：所有宿主为巨星（`G…III`、`K…III`、`F…III`）的虚构系统；新增成员时用 **2.5** 才能与既有行自洽，改成 1.5 会让同系统周期跳变。
- 可信度：estimate（对代码行为的实测，不是天文结论）。

## 出处分级：原著词汇表 vs Dune Encyclopedia

- 事实：dune.fandom 页面顶部的 `{{Or-DE,Ex}}` 表示内容来自 1984 年 *Dune Encyclopedia*（衍生设定），`{{Original}}` 才是原著；引文若标 `Terminology of the Imperium` 或具体章节（如 `Dune Messiah`）则可回升到 official。
- 定位：Salusa_Secundus、Caladan、Poritrin 等页首均有该模板；Poritrin 的“Epsilon Alangue 第三行星”来自 DE，而 Salusa 的“Gamma Waiping 第三行星”有 Terminology p.341。
- 可用于：任何引用 dune.fandom 的核对——同一句话可能只是 DE 设定，不能与赫伯特正文同级。
- 可信度：community（wiki 模板语义）。

## “satellite of X”不等于卫星

- 事实：`Terminology of the Imperium` 写 `HARMONTHEP: … a no longer existent satellite of Delta Pavonis`，此处 satellite 是旧式“绕恒星的天体”用法，即行星；Harmonthep 页亦写 “a planet orbiting the star Delta Pavonis … eventually totally destroyed”。所以不要把 Harmonthep 建成 Caladan 的卫星。
- 来源：https://dune.fandom.com/api.php?action=parse&page=Harmonthep&format=json&prop=wikitext ；https://dune.fandom.com/api.php?action=parse&page=Delta_Pavonis&format=json&prop=wikitext
- 可用于：所有老科幻文本（19 世纪—20 世纪中期）里“satellite/secondary”的判读。
- 可信度：official（Terminology 原文）+ community（页面转述）。

## Dune wiki API 技巧

- `section=0` 对多数行星页足够（信息框 + 首段）；但 **Stars 页的 section 0 只有 163 字节**，必须去掉 `section` 参数取全文再按 `== 标题 ==` 切节。
- 引文在正文中段时（如 Ix 的“ninth planet of our sun”在 History 之前）同样要取全文，`section=0` 会漏掉关键句。
- `Giedi_Prime` 的 `section=0` 已包含完整信息框与导言，但正文把该行星改名为 Gammu，检索时两个名字都要试。

---

### endfield

# cross/endfield — 明日方舟：终末地核验中顺带取得、可复用的资料

本文件由「明日方舟：终末地」核验子智能体写入。事实来自本次实际打开的 `endfield.wiki.gg` 页面（含 MediaWiki API），以及本仓库 `audit/complete.mjs` 的实现阅读。

## endfield.wiki.gg 是标准 wiki.gg MediaWiki，API 可直接取 wikitext

- 事实：`https://endfield.wiki.gg/api.php?action=parse&page=Talos-II&format=json&prop=wikitext&section=0` 返回 200，`parse.wikitext['*']` 即信息框（`{{Location infobox|type = Moon}}`）与导言；`&section=1` 返回 `==Overview==` 整段（引文模板 `{{Quote|…|"Talos-II", Nexus Files}}`）。用法与 arknights.wiki.gg / starwars.fandom.com 完全一致，无需渲染页面。
- 来源：https://endfield.wiki.gg/api.php?action=parse&page=Talos-II&format=json&prop=wikitext&section=0 ；同 URL `&section=1`
- 定位：API 响应的 `parse.wikitext['*']`；`section=0` 只有信息框+导言，Overview 的长引文必须去掉 section 或取 section=1
- 可用于：任何要补《明日方舟》《终末地》设定数值的子智能体；也再次证明 wiki.gg 系（非 Fandom 域）沿用同一套 API，凡 `*.wiki.gg` 都可直接套
- 可信度：official（API 行为可复现）

## “数目未公开的卫星”：可复用的建模口径

- 事实：Talos-II 的 Overview 引 Nexus Files 原文：“there are an undisclosed number of natural satellites besides Talos-II orbiting around the gas giant, but only the latter is habitable.”全页（及 `Talos-I`，返回 404）没有数量、名称、半径、轨道。导言另给一条硬约束：“Talos-II is in fact the second moon of the gas giant Talos.”
- 来源：https://endfield.wiki.gg/wiki/Talos-II
- 定位：导言第 1 段；§Overview 末段引文
- 可用于：任何“正文只给 existence / count undisclosed”的行星系统（异形 KG-348 的 “several unnamed moons”、光环 Hestia 的编号行星等同型）。惯例：只补 2–3 颗**代表性**成员、全部标 `estimate`、在 note 里写明“数目未公开，本组不是完整名册”，并且**不要**从补的数量反推总数。本例进一步给了排布约束：“第二颗卫星”意味着必须有一颗在内侧，所以补的成员里最多只能有一颗 a 小于 Talos-II 的 0.002 AU，否则会把塔卫二从“第二”挤到“第三”。
- 可信度：official（游戏内文本）+ estimate（尺寸/轨道为占位）

## Talos 的木星替身参数已可闭环复核

- 事实：星图对 `talos-giant-endfield` 取 R=69,911 km、GM=126,687,176 km³/s²（317.83 M⊕，木星替身），对 `talos-ii-endfield` 取 a=0.002 AU、P=1.05738 d。用同一 GM 反解 0.002 AU 得 1.0565 d，与目录 1.05738 d 吻合（差 0.08%），说明**任何新增塔罗斯卫星都应按该 GM 求周期**，否则会与既有行打架。本次三颗新卫星即按此求解（0.619270 / 2.139996 / 5.087451 d）。顺带：流体力洛希极限 ≈1.79 R、若自转同木星（9.9 h）同步轨道 ≈2.3 R、0.45 Hill=0.0230 AU，可作新卫星的半长轴上下界。
- 来源：本仓库 `audit/generated/analysis.json`（`talos-giant-endfield` 行的 mu=126687176.25604999、radiusKm=69911）+ `https://endfield.wiki.gg/wiki/Talos-II`（确认母体为气态巨行星、有多颗卫星）
- 定位：`analysis.json` bodies 数组 `talos-giant-endfield` 的 `mu` / `radiusKm`；开普勒式为本次自算
- 可用于：任何以木星为替身的气态巨行星（KG-348、Laconia 巨行星、塔罗斯等）——先用母体 GM 反解既有卫星周期验证替身是否自洽，再补新成员
- 可信度：estimate（替身值本身是星图选择，开普勒为自算）

## 跨作品命名冲突：`talos-unnamed-moons` 被《星际迷航》的去重规则吞掉

- 事实：`audit/complete.mjs` 中有一条 `if (id === 'talos-unnamed-moons' && addById.has('talos-i-st')) addById.delete(id);`，本意是处理《星际迷航》Talos 系的旧汇总占位，但 `talos-i-st` 正是 `complete-star-trek.json` 会添加的 id（该文件第 380 行），于是这条规则会**跨作品**把《终末地》的 `talos-unnamed-moons` 占位一并删除。这解释了为何 `audit/output/fiction-missing-bodies.csv` 里完全没有《终末地》行，而 `anime-legacy.json` 里确实登记了 `talos-unnamed-moons`。
- 来源：本仓库 `audit/complete.mjs`（去重块）与 `audit/findings/complete-star-trek.json` 第 380 行
- 定位：`complete.mjs` 中 `addById.has('talos-i-st')` 那行；`complete-star-trek.json` 的 `suggested_id: "talos-i-st"`
- 可用于：所有以“同名天体”命名的作品（Talos 同时存在于《星际迷航》与《终末地》）。`complete.mjs` 的按 id 去重是全局的，不区分 work/system，凡两个作品共用 `<Name>-unnamed-*`、`<Name>-system` 之类 id 都可能互相吞行；新增/合并时应用 `work|system_id|body_id` 复合键，或至少确认占位 id 带作品后缀。本次三条 additions 全部带 `-endfield` 后缀以规避该问题。
- 可信度：official（本仓库实现，可复现）

## `Talos-I` 不存在，不能据“第二颗卫星”造条目

- 事实：`https://endfield.wiki.gg/wiki/Talos-I` 返回 HTTP 404（页面无内容）；全站只有 `Talos-II` 一条卫星条目。因此“Talos-II 是第二颗卫星”只隐含内侧还有一颗，**不能**据此认定它叫 Talos-I、更不能造 `talos-i-endfield` 条目；本次以 `talos-unnamed-moon-1-endfield` 占位并在 note 说明。
- 来源：https://endfield.wiki.gg/wiki/Talos-I （404）；https://endfield.wiki.gg/wiki/Talos-II
- 定位：404 页正文 “There is currently no text in this page”；Talos-II 导言
- 可用于：任何“编号名（-II/-III）被误当具名”的作品；编号是设定内序号，不是可引用条目
- 可信度：official（404 为可复现的站点响应）

---

### ex-astris

# 来自星尘（Ex Astris）跨作品资料

本文件由「来自星尘」核验子智能体写入。下列事实均来自本次**实际打开**的页面，并附打不开的 URL 清单。

## 阿尔林铎 = 一颗绕无名恒星**同步自转**的行星（作品唯一主世界），全作没有任何天文数值

- 事实：中文维基百科《来自星尘》§剧情 第 1 句原文：「游戏故事发生在一颗**围绕其恒星同步自转**的行星「阿尔林铎」，其分为**极昼的都燃**、**极夜的夏塔拉**和交界处的**薪格森**三个区域。」百度百科「阿尔林铎」信息框亦写「游戏《来自星尘》中的主世界」「是一个被人类基于“Nous Wave”信号发现的**星球**」「整个**星球**被巨大的风暴带分割成了极昼和极夜两个半球，并分别形成了都燃和夏塔拉两个国家，连接两地的分界线是被称为薪格森的**危险风暴带**」。两处均**没有**给出母星名称/光谱型、轨道半径、行星半径、质量、自转周期中的任何一项。
- 来源：https://zh.wikipedia.org/wiki/%E6%9D%A5%E8%87%AA%E6%98%9F%E5%B0%98 ；https://wapbaike.baidu.com/item/%E9%98%BF%E5%B0%94%E6%9E%97%E9%93%8E/64005474
- 定位：中文维基 §剧情 第 1 自然段首句；百度百科条首段 + 信息框（中文名/主要区域=都燃、夏塔拉、薪格森/生命起源=星尘原质）
- 可用于：**任何「作品只给世界、不给恒星」的条目**——阿尔林铎是行星而非星系，星图的 `allindo-system-exa / 阿尔林铎星系` 只能是**无名恒星的合成锚点**，不要把行星名反过来当恒星/星系名（与星际迷航 Risa/Betazed 同类陷阱）。
- 另可用于：**潮汐锁定世界**的建模惯例。同步自转 ⇒ 自转周期 = 公转周期，昼夜两极由行星自身造成（极昼半球/极夜半球/晨昏风暴带），不是「恒星时有时无」。凡此类设定（另一半球永夜、需要人造光源——本作夏塔拉靠「火井/人造太阳」，见百度百科「文明与社会」段）都应按 `rotation = orbital period` 落库，禁止再给独立自转值。
- 可信度：community（两个百科条目；原作出处为游戏内文本，本次未能取得官方原文）

## 星图对本作的三个数值是默认值，不是来源数据（可复用的「默认值识别法」）

- 事实：`allindo-exa` 的 a=0.75 AU、r=6371 km、P=237.241 d 逐项可判为目录默认：**6,371.0 km 就是地球平均半径**；**237.241 d 与 a=0.75 AU、M=1 M☉ 的开普勒解完全吻合**（0.75^1.5 yr = 0.64952 yr = 237.24 d）。即周期是由「1 M☉ 合成锚点 + 0.75 AU」算出来的，与任何来源无关。
- 来源：本仓库 `src/data/fictionCatalog.ts` L107–112（system/body 定义只有名字与一句中文注，无宿主参数）；`audit/output/fiction-audit.csv` L610–615
- 定位：fictionCatalog.ts 的 `['allindo-system-exa', 'Allindo', '阿尔林铎星系', …]`；CSV 的 radius / semi_major_axis / period 行
- 可用于：任何「无观测数据、用 1 M☉ 合成锚点」的作品——**若某天体的 P 与其 a 满足 0.75 AU↔237.24 d 这类 1 M☉ 恒等式，就说明它是默认值而非出处**；同样 `r=6371` 一律视为地球半径占位，不可当设定。
- 可信度：official（本仓库代码与目录 CSV 可直接复算）

## 来源可达性实测（中文游戏作品通用，省得重复撞墙）

- 事实：
  - **`exa.gryphline.com` 与 `exa.hypergryph.com` 都能打开（HTTP 200），但都是 Next.js 客户端渲染的单页外壳**：只返回导航（首页/人物/世界观/玩法/公告）、机型配置表与音乐制作名单；`/en-us/world`、`/en-us/lore` 等子路由全部回落到 `/en-us` 同一外壳，**取不到任何世界观正文**。→ 「官网可访问」不等于「官网有可引的天文数据」。
  - **`baike.baidu.com` 桌面版对抓取返回 403「百度安全验证」，同一词条的 `wapbaike.baidu.com` 返回 200 且正文完整**（含信息框、§世界设定、§地理环境、§文明与社会、§在游戏中的呈现）。这是中文作品取百度百科的可行路径。
  - `zh.moegirl.org.cn` 词条 HTML 返回 200 但正文被截断；`?action=raw` 返回 403「未授权操作」。
  - `exastris.fandom.com` 返回 403（Cloudflare「Just a moment...」）——**该作品没有可用 fandom 数据源**，别在 `*.fandom.com/api.php` 上白试。
  - `web.archive.org` 本次返回 429（反爬限流），未能取官方页面快照。
- 来源：上述各 URL 的本次请求结果
- 定位：HTTP 状态码与返回正文
- 可用于：所有以鹰角/二次元手游为对象的核验（明日方舟、终末地、鸣潮…）：**优先 `zh.moegirl.org.cn` 词条 HTML、再 `wapbaike.baidu.com`、最后 Wikipedia**；官网只用于确认发行信息与拼写，不要指望拿到轨道/半径。
- 可信度：official（API/HTTP 行为可复现）

## 不要新增「薪格森 / 都燃 / 夏塔拉」为天体

- 事实：三者是**同一颗行星上的三个地理区域**（极昼半球、极夜半球、分隔两地的风暴带），不是卫星或独立行星；夏塔拉的「火井/人造太阳」是地表人造设施（「夏塔拉人发掘并利用一口巨大的火井作为人造太阳」），也不在轨道上。
- 来源：https://wapbaike.baidu.com/item/%E9%98%BF%E5%B0%94%E6%9E%97%E9%93%8E/64005474
- 定位：§地理环境（都燃/夏塔拉/薪格森三小段）、§文明与社会（火井）
- 可用于：任何「世界观里有多个专名地名」的作品——先判地理区域 vs 天体，再决定是否落库；同类误判会凭空造出若干行星。
- 可信度：community

---

### expanse

# 苍穹浩瀚（The Expanse）跨作品资料

本文件由「苍穹浩瀚」核验子智能体写入。所有事实均来自实际打开的 expanse.fandom.com MediaWiki API 页面（`api.php?action=parse&page=<PAGE>&format=json&prop=wikitext[&section=0]`）。

## Fandom API 的 section=0 只给信息框＋首段（方法学，适用于所有 fandom 作品）

- 事实：`&section=0` 只返回模板信息框与导言；成员名册（§System composition / §Orbiting bodies）在后续章节，必须省略 `section` 取全文才能看到。例：`Laconia_system&section=0` 只有 infobox 与一句导言，省略 section 后才有 “Gas giant → Transfer Station / 80-100 moons”。反之，独立的设施页（Gewitter Base、Draper Station）用 `section=0` 就足够。
- 来源：https://expanse.fandom.com/api.php?action=parse&page=Laconia_system&format=json&prop=wikitext ；对照 https://expanse.fandom.com/api.php?action=parse&page=Laconia_system&format=json&prop=wikitext&section=0
- 定位：同一页面两次请求的返回长度差异
- 可用于：任何基于 fandom MediaWiki 的作品核验（星际之门、光环、星球大战、质量效应等），可避免“系统页没有成员表”的误判
- 可信度：community

## 用 list=search 找页面标题（避免手工猜标题）

- 事实：`api.php?action=query&list=search&srsearch=%22Bara%20Gaon%22&format=json` 一次列出该系统全部相关条目（Bara Gaon system / Bara Gaon Complex / Bara Gaon 5 / Al-Halub / Gewitter Base / Bara Gaon gate）。`page=Bara_Gaon` 本身不存在（前次核验已记为 missingtitle），正确入口是 `Bara_Gaon_system`。
- 来源：https://expanse.fandom.com/api.php?action=query&list=search&srsearch=%22Bara%20Gaon%22&format=json&srlimit=30
- 定位：search 结果数组的 title 字段
- 可用于：所有 fandom 作品的页面发现阶段，比逐条猜 `<Name>_system` 可靠
- 可信度：community

## 苍穹浩瀚各系统“位置未确认”——AU 全部是示意值

- 事实：Bara Gaon 系统页在成员表末尾明确写 “The exact locations of these orbiting bodies within the system is not yet confirmed”；Laconia、Ilus、Freehold 三系统页同样只给名目与次序，无任何 AU。因此本作品所有半长轴都只能是 estimate，不能作为设定引用。
- 来源：https://expanse.fandom.com/api.php?action=parse&page=Bara_Gaon_system&format=json&prop=wikitext
- 定位：§System composition 末行斜体注
- 可用于：苍穹浩瀚全部四个系统；其他“只有名册没有轨道”的作品可照此在 note 中写明“位置未确认”
- 可信度：community

## 目录内合成系统锚点一律按 1 M☉ 计算（与本作品 canon 冲突）

- 事实：`ilus-system-expanse`、`laconia-expanse-system`、`freehold-expanse-system`、`bara-gaon-expanse-system` 在 `audit/generated/inventory.json` 的 landmarks 中都是 `massSolar=1`、`radiusKm=696340` 的合成锚点，所以 `audit/complete.mjs` 对挂在系统锚点下的新天体一律用 1 M☉ 开普勒求解。但 Laconia 系统页写主星为 K2V 橙矮星（≈0.75–0.8 M☉），同周期下 a 应比 1 M☉ 解小约 8%。
- 来源：https://expanse.fandom.com/api.php?action=parse&page=Laconia_system&format=json&prop=wikitext
- 定位：§Gravitational governor: “Laconia's star (K2V orange dwarf)”
- 可用于：所有“虚构系统 → 合成锚点”的作品；新增天体若要周期自洽，须与锚点质量一致，或显式在 note 说明按 1 M☉ 求解
- 可信度：community

## “Ceres-sized / 类木”这类定性描述的取值尺寸

- 事实：TW ch.42 只说拉科尼亚的矮行星是 “Ceres-sized”，无直径；同页把巨行星定为系统唯一气态巨行星、有 80–100 颗卫星。星图因此取 Ceres 平均半径 469.7→约 470 km，气态巨行星沿用 69,911 km / GM≈1.2667e8 km³/s²（木星值）。同类定性描述（“Mars-sized”“Jupiter-sized”）都可按此映射。
- 来源：https://expanse.fandom.com/api.php?action=parse&page=Laconia_system&format=json&prop=wikitext
- 定位：§History 引 TW ch.42；infobox planets=9 / dwarf_planets=At least 1
- 可用于：任何只有尺寸类比的虚构天体；注意此类值仍属 estimate，不可标 official
- 可信度：estimate

---

### foundation

# 基地 / Foundation（foundation.fandom.com）可复用资料

## foundation.fandom.com 的恒星与星系页只有 7 个
- 事实：该 wiki 的 `Category:Star systems` 只有 4 项：Alpha Centauri、Sirius、Solar System、Surah System；`Category:Stars` 只有 3 项：Austus 11、Hudson 8,053、Swen-Yen 214（后三者都是 "Upon Awakening" 中 Gaal Dornick 三角定位用的坐标星，与剧情世界无关）。川陀、端点星、安纳克里昂、士麦那、科瑞尔、卡尔根、塞谢尔、科诺姆、忒斯庇斯全都没有星系/恒星条目。
- 来源：https://foundation.fandom.com/api.php?action=query&list=categorymembers&cmtitle=Category:Star_systems&cmlimit=500&format=json ；同上 cmtitle=Category:Stars
- 定位：分类成员列表（API，无需开网页）
- 可用于：基地八世界的 host 判级——任何"基地宿主是某颗恒星"的记录都只能是 synthetic；也提醒其他作品（星球大战 sector、星际迷航 sector、苍穹浩瀚 ring gate 世界）"区域页存在 ≠ 星系页存在"
- 可信度：community

## 只给表面积的 wiki 信息框可反推半径
- 事实：本 wiki 用 `|size = 194 million km²` 这类表面积而非直径；`r = sqrt(A / 4π)` 全部对上目录：川陀 194e6 → 3928.9 km（目录 3929）、端点 342e6 → 5216.9 km（目录 5217）、安纳克里昂 268e6 → 4618.1 km（目录 4618）、科瑞尔 285e6 → 4762.5 km（目录 4762）。
- 来源：https://foundation.fandom.com/api.php?action=parse&page=Trantor&format=json&prop=wikitext&section=0（同法可见 Terminus / Anacreon / Korell）
- 定位：行星信息框 `|size=` 字段（引《Foundation: The Art and Making of Seasons 1 & 2》艺术设定集）
- 可用于：任何以表面积代替直径的资料（该公式对球形近似通用）；也可反过来"用半径能否反推出整数面积"来判定某条半径是原值还是猜测
- 可信度：official（数值），推导为 geometry

## MediaWiki API 的 error 不抛异常，必须读 body
- 事实：`action=parse&page=<不存在页>` 返回 HTTP 200 + `{"error":{"code":"missingtitle",...}}`；PowerShell `Invoke-RestMethod` 不会抛异常，会得到空对象，容易被误判成"页面存在但为空"。判断页面不存在要读 `error.code`。
- 来源：https://foundation.fandom.com/api.php?action=parse&page=Gaia&format=json&prop=wikitext&section=0
- 定位：响应体顶层 `error`
- 可用于：任何 fandom/wiki 核验（memory-alpha、starwars、halopedia 同构）
- 可信度：community

## 区域层级：Core / Periphery / Outer Reach / middle band / Whassalian Rift
- 事实：本 wiki 的信息框 `|location=` 给的是**区域**而非星系（川陀 Core、端点 Periphery、安纳克里昂与科诺姆 Outer Reach、卡尔根 middle band、科瑞尔 Whassalian Rift（在 Outer Reach 内）、忒斯庇斯 Periphery）。且 Outer Reach 页称自己 "contained within the Periphery"，Periphery 页却说 Periphery "is part of the Outer Reach"——两页互相矛盾。
- 来源：https://foundation.fandom.com/api.php?action=parse&page=Outer_Reach&format=json&prop=wikitext&section=0 ；…&page=Periphery
- 定位：导言第一句
- 可用于：基地（区域 vs 系统标签）；其他"一个区域多颗行星、每颗各占一个合成星系"的作品同样适用——不要因为两个名字在同一段出现就判定同系
- 可信度：community

---

### halo

# cross/halo — 光环核验中顺带得到的可复用资料

## MediaWiki API：信息框以外的表格要取整页 wikitext
- 事实：`api.php?action=parse&page=X&format=json&prop=wikitext&section=0` 只返回导言+信息框；Halopedia 的《Planetary system》行星表在 Overview（section 1）。必须去掉 `&section=0`（或改用 section=1）才能拿到行星表、卫星表与表注。本次 Epsilon Eridani、Epsilon Indi、Urs、Sigma Octanus 四页均因此改为整页抓取才成功。
- 来源：https://www.halopedia.org/api.php?action=parse&page=Epsilon_Eridani_system&format=json&prop=wikitext
- 定位：Overview → Planetary system 表
- 可用于：所有用 Halopedia / Memory Alpha / Wookieepedia / Fandom MediaWiki 的核验（星际迷航、星球大战、沙丘等），凡“先取 section=0 却查不到行星表”的情况
- 可信度：official（API 行为可复现）

## 天苑四 / Epsilon Eridani（HYG 16496）
- 事实：目录恒星 = HYG 16496，别名 Ran、Eps Eri、HIP 16537、HD 22049、Gliese 144；HYG 谱型 K2V，距离 10.49 ly（Halopedia 系统页写 10.5 ly，一致，且同页写 K2 Orange-red dwarf）。目录 exoplanets.ts 的 OBSERVED_HOST_PARAMETERS 给 st_mass=0.82 M☉、st_rad=0.759 R☉（NASA PSCompPars）。真实系外行星 Ægir（Epsilon Eridani b）在 3.53 AU。
- 来源：https://www.halopedia.org/api.php?action=parse&page=Epsilon_Eridani_system&format=json&prop=wikitext ；public/data/stars-hyg.json
- 定位：Stellar infobox |distance / |type；Trivia 段（Ægir）
- 可用于：任何把虚构行星挂到 hyg-16496 的作品；也提醒“作品里的行星数（光环：至少六颗）与真实系统（仅一颗已确认）无关”，不要互相校验
- 可信度：official + community

## 印第安座 ε / Epsilon Indi（HYG 108526）
- 事实：HYG 108526，谱型 K5V，距离 11.81 ly（Halopedia：11.83 ly）。目录没有为它写 OBSERVED_HOST_PARAMETERS，中心恒星质量由 estimateStellarMassSolar('K5V') 得出：K 型区间 [0.45,0.8]、亚型 5 → 0.45+0.35×(1−5/9)=0.6056 M☉。因此目录 Harvest 0.75 AU → 0.835 年，任何新增行星的周期都应以此质量反推（本次 0.22/0.38/0.55/1.00 AU → 48.4/109.9/191.5/469.4 天）。
- 来源：public/data/stars-hyg.json；src/data/stellarParameters.ts
- 定位：HYG 表行 [108526,"Eps Ind",…,"K5V",…,11.81,…]；estimateStellarMassSolar 的 MASS_RANGES/DEFAULT_MASS
- 可用于：所有以邻近 K/M 矮星为锚点的作品（若其母星无观测质量，可直接复用“区间插值”结果，避免与目录现有的开普勒周期打架）
- 可信度：estimate（谱型估计，非实测质量）

## 谱型→质量插值规则（复算目录恒星质量）
- 事实：`mass = range[0] + (range[1]−range[0]) × (1 − subtype/9)`，区间 O[16,60] B[2.1,16] A[1.4,2.1] F[1.04,1.4] G[0.8,1.04] K[0.45,0.8] M[0.08,0.45]；无亚型时取默认 O16/B6/A2/F1.3/G1/K0.75/M0.3；带 III 等光度级另有查表（K III=1.3）。例：K2V→0.82（与 NASA 0.82 恰好一致）、K5V→0.6056、M2V→0.3678、G2V→0.9867。
- 来源：https://github.com/…/src/data/stellarParameters.ts（本仓库）
- 定位：estimateStellarMassSolar()
- 可用于：任何需要“目录会算出多少 M☉”的核验，避免与实际运行时开普勒周期不一致
- 可信度：estimate

## “至少 N 颗行星 + 部分成员位置未知”的处理惯例
- 事实：Halopedia 的 Epsilon Eridani 表把 Beta Gabriel、Circumstance、Tantalus 三颗具名殖民地明确标为 `Unknown orbital position`，且给 I、IV 两颗只有天文编号的行星加表注：I/IV 的俗名可能正是上述三者之一。也就是说维基同时存在“具名但无位置”和“有编号但无名字”的两组行星，不能靠排序把它们对齐。
- 来源：https://www.halopedia.org/api.php?action=parse&page=Epsilon_Eridani_system&format=json&prop=wikitext
- 定位：Planetary system 表 Beta Gabriel / Circumstance / Tantalus 行；表注 DesignationNotName
- 可用于：任何“作品说至少有 N 颗行星，但只给部分编号”的星表（星球大战、星际迷航的编号行星亦然）：编号成员与具名成员必须分别落库，禁止用占位距离硬排序
- 可信度：community

## Sigma Octanus ≠ 真实 Sigma Octantis
- 事实：Halopedia Trivia 明确：现实中没有叫 “Sigma Octanus” 的星；相近的 Sigma Octantis（Polaris Australis）是 F0 III 单星、距 270 ly，与作品的双星设定不符，且 270 ly 会让它成为最远的 UEG 殖民地、与《The Fall of Reach》里 Iroquois 一个月内返回 Reach 的航程矛盾。
- 来源：https://www.halopedia.org/api.php?action=parse&page=Sigma_Octanus_system&format=json&prop=wikitext
- 定位：Trivia 第 1–2 条
- 可用于：任何试图把虚构星系锚到真实恒星的作品核验（不要把双星虚构系统挂到真实单星上）
- 可信度：community（原书引用为 official）

---

### hsr

# 崩坏：星穹铁道（Honkai: Star Rail）交叉资料

本文件由「崩坏：星穹铁道」核验子智能体写入。事实均来自本次实际打开的 `honkai-star-rail.fandom.com` MediaWiki API 页面（`api.php?action=parse&page=<PAGE>&format=json&prop=wikitext[&section=0]`）与本仓库 `src/data/fictionCatalog.ts`、`audit/generated/analysis.json`。所有页面均可访问，无 `inaccessible`。

## 1. HSR fandom：关键数据全在 section=0 之外，与本作品相关的两句都是

- **事实**：`section=0` 只回信息框＋导言。雅利洛-Ⅵ 的“一颗天然卫星＋稀疏小行星带”在 `==Trivia==`（整页 wikitext 第 77 行）；匹诺康尼的“空间站式巨构＋两个小奥尔德森盘”在 `==Overview== ===Reality===`。用 `section=0` 两次都查不到，会误判成“wiki 没有记载”。
- **来源**：https://honkai-star-rail.fandom.com/api.php?action=parse&page=Jarilo-VI&format=json&prop=wikitext ；同 URL 换 `page=Penacony`
- **定位**：Jarilo-VI §Trivia 第 2 条；Penacony §Overview/Reality
- **可用于**：任何 Fandom/MediaWiki 作品核验（与 cross/expanse、cross/halo、cross/ultraman、cross/outer-wilds 记录的现象一致，本条补 HSR 实例）
- **可信度**：official（API 行为可复现）

## 2. 奥尔德森盘（Alderson disk）：真实概念 vs HSR 的缩尺变体

- **事实**：Alderson disk 是一种**巨构**，原设定是绕恒星展开、半径以 AU 计的厚圆盘（恒星从中心孔穿过，两面可居）。HSR 里的两个盘是“**小的**、绕匹诺康尼站体公转”，两面都长出城市、盘面有大陆与水体（原为荒漠），因此**不是**绕恒星、不是行星，星图里按 `type=ring` 处理才不误导。
- **来源**：https://honkai-star-rail.fandom.com/wiki/Penacony （§Overview/Reality，引 Relic「Penacony's Grand Hotel」）；真实概念 https://en.wikipedia.org/wiki/Alderson_disk
- **定位**：Penacony §Reality 首段三句
- **可用于**：任何以巨构/环形世界为舞台的作品（光环 ringworld、星际公民的 ring 层、群星 megastructure、基地/苍穹浩瀚的站点）；也提醒“同名巨构在具体作品里未必是原设定尺度”，不要直接套 AU 级尺寸
- **可信度**：game（HSR 侧为社区转录 wiki 对游戏内描述的归纳）／cross 概念为 official

## 3. 匹诺康尼本身是站体，不是行星；目录把它当 6,371 km 球

- **事实**：Penacony 页明写“尽管叫盛会之星，现实中它的实体是 a colossal artificial space station-like megastructure which houses The Reverie Hotel”。但信息框只有 `type=World`，没有任何半径/质量/轨道；本仓库却按 `scifi_planet` 给了 6,371 km（地球副本）＋地球质量 GM 398,642.8 km³/s²。
- **来源**：https://honkai-star-rail.fandom.com/api.php?action=parse&page=Penacony&format=json&prop=wikitext ；`audit/generated/analysis.json` → `penacony-hsr`
- **定位**：Penacony §Overview/Reality；analysis 条目 `radiusKm: 6371, mu: 398642.7865902132`
- **可用于**：任何需要在 HSR 站点/巨构上挂子结构（环、盘、对接港）的条目——用 6,371 km 作“尺度代理”，把子结构半径写成 R 的倍数，等真实尺寸确定后按比例换算，不必返工
- **可信度**：community（wiki）＋ repo 可复现

## 4. 8 个 system 里 7 个是“地点”，只有 Asdana 是 wiki 认定的恒星系

- **事实**：`Asdana` 页信息框 `|type = Star System`，是 HSR 唯一有星系信息框的条目；`Jarilo` 页是**神祇**（Character Infobox，`type=NPC`，雅利洛-Ⅵ 万神殿的春与战之神、行星的同名来源），且**没有** “Jarilo System” 页。故 `jarilo-system-hsr`、`pier-point-system-hsr`、`talia-system-hsr`、`salsotto-system-hsr`、`vonwacq-system-hsr`、`sigonia-system-hsr`、`punklorde-system-hsr` 都是按地名建的点位，`penacony-system-hsr`（显示名 Asdana）才是真恒星系。
- **来源**：https://honkai-star-rail.fandom.com/api.php?action=parse&page=Asdana&format=json&prop=wikitext&section=0 ；https://honkai-star-rail.fandom.com/api.php?action=parse&page=Jarilo&format=json&prop=wikitext&section=0 ；`action=query&list=search&srsearch=Jarilo` 无 “Jarilo System” 结果
- **定位**：Asdana 信息框 type；Jarilo 页信息框 `world=Jarilo-VI` 与导言“He is the namesake of the planet”
- **可用于**：任何“行星名＝星系名”的写法（战锤 40K sector、星际迷航 sector、质量效应 cluster）—— `*-system-*` 这类 id 不等于恒星系，判级前必须找到星系页；也解释了为何 HSR 八个条目里只有一个能用真实恒星质量算周期
- **可信度**：community

## 5. zh 名的可靠来源：fandom 页面底部的 Other Languages 表

- **事实**：HSR fandom 每个实体页末有 `{{Other Languages}}` 表，给出 `zhs`/`zht` 官方中文（例：「Penacony's Grand Hotel」→ `zhs = 匹诺康尼的堂皇酒店`，可反推 Penacony = 匹诺康尼）。比中文 wiki 站内检索稳定（biligame 站内搜索常 567/无结果，且不收录“奥尔德森盘”这类英文术语的官方译名）。
- **来源**：https://honkai-star-rail.fandom.com/api.php?action=parse&page=Penacony%27s%20Grand%20Hotel&format=json&prop=wikitext
- **定位**：页面末尾 `== Other Languages ==` 表 `zhs` 列
- **可用于**：任何要给 HSR 实体补 `zh` 的核验；同理 Fandom 的 `{{Other Languages}}`/`{{Interlang}}` 在其它游戏 wiki 也可用
- **可信度**：game（wiki 转录游戏内多语言文本）

---

### mass-effect

# 质量效应（Mass Effect）跨作品资料

本文件由「质量效应」核验子智能体写入。所有事实均来自本次实际打开的 masseffect.fandom.com MediaWiki API 页面（`api.php?action=parse&page=<PAGE>&format=json&prop=wikitext[&section=0]`），以及本仓库 `src/data/exoplanets.ts`、`src/data/fictionCalibration.ts` 的实现阅读。

## 银河地图整表转录：ME 行星页可当权威逐条对照

- 事实：ME 全系列行星/小行星页的 `{{PlanetDetails}}` / `{{AsteroidDetails}}` / `{{MoonDetails}}` 信息框字段与游戏银河地图逐字一致，字段名为 `|radius`（km）、`|orbitaldistance`（AU）、`|orbitalperiod`（年，除非另有 `|orbitalperiodunits`）、`|surfacegrav`、`|atmpressure`、`|daylength`、`|satellites`。本次抽查 15 个天体（Palaven 8990、Thessia 5940、Tuchanka 8293、Rannoch 6021、Aventen 5488、Caelax 6349、Impera 1676、Essenus 73976、Beyalt 222、Doriae 8700、Euntanta 7740、Jontan 67428、Tarith 5677、Xetic 30054、Markland 7040）全部与星图目录值逐字相同，0 例外。
- 来源：https://masseffect.fandom.com/api.php?action=parse&page=Palaven&format=json&prop=wikitext&section=0（其余同一 URL 模式换页面名）
- 定位：各页首段信息框（section=0 即可拿到完整信息框，无需抓全文）
- 可用于：质量效应 9 个系统 51 个天体的全部 `radius` / `semi_major_axis` / `period` 行；凡星图 ME 数值与上述字段冲突，可直接判星图为错
- 可信度：game（社区转录，但模板字段与游戏 UI 一一对应）

## 已知来源笔误：三处 `|orbitalperiod` 与 Kepler 不自洽

- 事实：①`Euntanta` 页 `|orbitaldistance = 1.04`、`|orbitalperiod = 0.3`（0.3 年对应 0.45 AU，明显是笔误，星图取 0.8135 yr = 1.04 AU / 1.7 M☉ 的开普勒值）；②`Jontan` 用 `|orbitalperiod = 25` + `|orbitalperiodunits = Earth Days`（0.0686 yr，星图正确换算）；③`Tuchanka` 页 5.3 AU / 16.7 yr 与 Aralakh 的 F 型 1.7 M☉ 不能同时成立（开普勒给 9.36 yr）。**结论：ME 页的 period 字段可能是笔误或另一质量假设，用之前必须做一次 a³/P² 校验。**
- 来源：https://masseffect.fandom.com/api.php?action=parse&page=Euntanta&format=json&prop=wikitext&section=0 ；同模式 Euntanta / Jontan / Tuchanka / Aralakh
- 定位：各页信息框
- 可用于：任何引用 ME 行星周期的作品条目；星图 Aralakh/Tuchanka 冲突（见 alien-expanse-masseffect.json conflicts）
- 可信度：game + 自算 Kepler

## 引擎 `coOrbital` 约定（拉格朗日点站体通用）

- 事实：`src/data/fictionCalibration.ts` 的 `coOrbital?: { referenceId, angleDeg }` 由 `src/data/exoplanets.ts:1520` 消费：它把参考天体的 `aAU/e/iDeg/omegaNodeDeg/meanAnomalyJ2000Deg/periodYears` 全部复制过来，只把 `argPeriDeg` 加 `angleDeg`，并要求 `reference.parentId === host.id`（即共轨体必须是参考体的**同级兄弟**，宿主为恒星，不能挂在行星下）。仓库现有约定：L4 = `+60`，L5 = `-60`（`poly-l4-avatar` / `poly-l5-avatar`）。
- 来源：本仓库 `src/data/exoplanets.ts` 1519-1536 行；`src/data/fictionCalibration.ts` 445-450 行
- 定位：源码实现，非网页
- 可用于：阿凡达 Poly-L4/Poly-L5、质量效应 Arcturus Station（Themis L5）、星际之门 Lagrangian Point satellite 等一切“站点位于行星三角点”的条目——**不要再把 L5 建成行星的低轨卫星**
- 可信度：official（本仓库实现）

## 用 (a, P) 反查气巨密度：低轨站自洽性快检

- 事实：对环行星圆轨道，`ρ̄ = 3π·(a/R)³ / (G·P²)`。Arcturus Station 若按“Themis 低轨”建模（Themis R=56,484 km，a=0.00054748 AU=81,900 km=1.45 R，P=0.208545 d=5.005 h），解出 `ρ̄ ≈ 1327 kg/m³`，正是土星量级——说明这对数值内部自洽，但几何上不是 L5。反过来，可用该式检查任何“半径 + 周期”占位组合是否隐含荒谬密度。
- 来源：https://masseffect.fandom.com/wiki/Themis （`|radius = 56484`）；公式为推导
- 定位：Themis 页信息框 + 自算
- 可用于：质量效应 Arcturus Station；任何“斯坦福环/空间站绕气巨”的条目定轨
- 可信度：estimate（推导）

## ME 系统页 `objects` = 燃料库 + 质量中继器（系统性缺口）

- 事实：ME 系统信息框用 `|objects` 计“非行星设施”，通常是 **Mass Relay + Fuel Depot** 两件（Trebia `objects = 2`、Parnitha `objects = 2`）。中继器与燃料库在系统页只有 `{{main}}` 指针，**没有任何轨道位置数据**，游戏系统视图里则各占一个可见位置。星图对 9 个 ME 系统一个中继器/燃料库都没建。
- 来源：https://masseffect.fandom.com/api.php?action=parse&page=Trebia&format=json&prop=wikitext&section=0 ；同模式 Parnitha
- 定位：Infobox system + §Mass relay / §Fuel depot（两节均为 main 指针）
- 可用于：质量效应全部 9 系统；任何要把“星图缺失设施”补成 station 条目的作品（位置只能标 estimate）
- 可信度：game

## 小行星带定位的通用锚点：带内唯一天体

- 事实：`Parnitha` 信息框 `|asteroidbelts = 1, |asteroids = 1`，而其唯一小行星 `Lucen` 用 `{{AsteroidDetails}}` 且 `|orbit = asteroid belt`、`|orbitaldistance = 3.4`。**“某天体 orbit = asteroid belt + 它的 orbitaldistance”就直接给出环带半径**，比“放在最外行星之外”的启发式可靠（后者会把 Parnitha 带推到 24.4 AU、即第六行星 Tevura 的轨道上）。
- 来源：https://masseffect.fandom.com/api.php?action=parse&page=Parnitha&format=json&prop=wikitext ；https://masseffect.fandom.com/api.php?action=parse&page=Lucen&format=json&prop=wikitext
- 定位：Parnitha Infobox system；Lucen `{{AsteroidDetails}}`（`|orbit = asteroid belt`）
- 可用于：质量效应 Parnitha；任何有 `AsteroidDetails`/`AsteroidBrief` 模板的 fandom 星系（ME、Star Wars、Star Trek 同类模板）
- 可信度：game

## Arcturus 系统名册：3 行星 + 1 小行星带（星图多记 1 颗行星）

- 事实：`Arcturus` 系统页 `|planets = 3, |asteroidbelts = 1, |asteroids = 1, |objects = 2`。成员页模板分别是：**Alcyoneus = `{{AsteroidDetails}}`，`|orbit = asteroid belt`、`|orbitaldistance = 2.1 AU`**；Themis = `{{PlanetDetails}} |orbit = first`（3.5 AU，56484 km）、Eirene = second（6.8 AU，44077 km）、Eunomia = third（13.4 AU，4758 km）。所以系统里 **只有 3 颗行星**，Alcyoneus 是环带里的小行星。星图把 Alcyoneus 当行星（r=1052 km、2.1 AU），身份行需改成 asteroid，其所属环带也应补。
- 来源：https://masseffect.fandom.com/api.php?action=parse&page=Arcturus&format=json&prop=wikitext&section=0 ；同模式 Alcyoneus / Themis / Eirene / Eunomia
- 定位：Arcturus Infobox system；Alcyoneus `{{AsteroidDetails}}`；其余三页 `{{PlanetDetails}} |orbit = first/second/third`
- 可用于：质量效应 hyg-69451 的名册与 Alcyoneus 类型；`PlanetBrief|orbit=` 序号可直接校验轨道次序
- 可信度：game

## 又一个来源笔误：Themis 的 `|orbitalperiod = 1.3`

- 事实：Themis（3.5 AU、r=56484 km）页写 `|orbitalperiod = 1.3` 年，3.5 AU/1.3 yr 要求约 25 M☉ 恒星，与 Arcturus 的 1.1 M☉ 矛盾；星图取 4.63 yr（隐含 2.0 M☉），按真实 1.1 M☉ 应为 **6.24 yr**。可见 ME 页的 `orbitalperiod` 普遍不可信，`orbitaldistance` 与 `radius` 才可靠（本次抽查 15 条的 radius/a 全对）。
- 来源：https://masseffect.fandom.com/api.php?action=parse&page=Themis&format=json&prop=wikitext&section=0
- 定位：Themis `{{PlanetDetails}}`
- 可用于：质量效应 hyg-69451 / themis-me-world；任何引用 ME 周期的条目
- 可信度：game + 自算 Kepler

## ME 的 Arcturus = 现实大角星（供其他作品共用）

- 事实：ME 的 Arcturus 系统就是现实恒星大角星（Arcturus / α Boo，K1.5 III，约 36 ly），游戏把它的行星设成气巨与冰渣正是为了贴合这颗 K 型巨星；星图映射到 `hyg-69451`（36.72 ly）正确，缺陷只在恒星质量被光谱估计抬到 2.0 M☉（真实约 1.1 M☉）。
- 来源：https://masseffect.fandom.com/wiki/Arcturus ；https://en.wikipedia.org/wiki/Arcturus
- 定位：ME Arcturus 页首段与信息框；Wikipedia 信息框
- 可用于：质量效应 hyg-69451；任何涉及大角星的硬科幻条目（基地、星际迷航、三体等的星表引用）；星图恒星质量/光度默认值
- 可信度：official（现实天体）

## API 技巧（fandom MediaWiki 通用）

- 带撇号页面名要写成 `%27`（`page=Sur%27Kesh`）；注意直/弯撇号之别，`Sur’Kesh`（弯撇号）会 404。
- `section=0` 就足以拿到首段信息框（`PlanetDetails`/`AsteroidDetails`/`MoonDetails`/`Infobox system` 全在 section 0），抓全文只为读正文。
- 系统成员不一定要靠 `Category:`：系统页的 `{{PlanetBrief|name=…|orbit=first/second/…}}` 直接给出**行星序号**（Parnitha：Kurinth 1、Thessia 2、Piares 3、Janiri 4、Athame 5、Tevura 6），可用来校验星图的轨道次序。
- 可信度：official（API 行为）

---

### outer-wilds

# cross/outer-wilds — 星际拓荒核验中顺带得到的可复用资料

## Fandom API：`section=0` 只给导言+信息框，正文数据要取整页
- 事实：`https://<wiki>.fandom.com/api.php?action=parse&page=X&format=json&prop=wikitext&section=0` 返回的是第 0 节（导言 + 信息框）。Outer Wilds 的 `Signal Blocker`、`Movement`、`Location` 等关键段落都在正文小节里（例如 eye 的阻断器轨道 ~6.5 km 只在 `Eye of the Universe` 的 `== Signal Blocker ==` 节，`Stranger` 的 “does not orbit any astral body” 在导言所以 section=0 能拿到）。同一站点内规律不统一，凡 section=0 查不到就应去掉参数重取整页。
- 来源：https://outerwilds.fandom.com/api.php?action=parse&page=Eye_of_the_Universe&format=json&prop=wikitext （无 section=0 时返回 24508 字符全文）
- 定位：`== Signal Blocker ==`、`== Location ==`、`== Purpose ==` 节
- 可用于：所有走 Fandom/MediaWiki API 的核验（星际迷航、星球大战、沙丘、光环、质量效应等），尤其是“先在 section=0 里找不到数据就误判为 inaccessible”的情况
- 可信度：official（API 行为可复现）

## 星际拓荒是“公里级”游戏尺度系统，AU 数量级 ~1e-9…1e-6 属正常
- 事实：游戏把太阳系压缩到公里量级：太阳半径 2 km、行星绕日 9–28 km、宇宙之眼绕日 286 km、木炉星半径 250 m、宇宙之眼半径 314 m、沙漏双星互绕周期 100 s、闯入者近日点距日面 395 m / 远日点 22 km。因此目录里 aAU 在 1e-9…1e-6、周期短至分钟级都不是单位错误。
- 来源：https://outerwilds.fandom.com/wiki/Timber_Hearth 、/wiki/Hourglass_Twins 、/wiki/Interloper 、/wiki/Eye_of_the_Universe
- 定位：各页信息框的 radius / semi major axis / Orbital Period 字段；Interloper 的 Database info
- 可用于：任何“虚构目录里 AU 极小/周期极短是否算 bug”的判定（星际拓荒、坎巴拉太空计划、群星等压缩尺度作品）；也提醒不要拿真实天体密度/希尔球去要求这类作品
- 可信度：community（游戏内测量汇编）

## 目录内“设施”半径的既有量级（便于给无尺寸的飞船/站估占位值）
- 事实：`src/data/scifiSystems.ts` 里星际拓荒的设施半径：太阳站 0.035 km、轨道探测炮 0.06 km、木炉星摄影卫星 0.006 km、深空卫星 0.006 km、陌生人号（环形母船）0.18 km；行星侧木炉星 0.25 km、碎空星 0.56 km、闯入者 0.08 km。给“无公开尺寸”的飞行器取 0.05 km 与这套量级自洽。
- 来源：本仓库 src/data/scifiSystems.ts（Outer Wilds 段）；半径来源见 src/data/fictionCalibration.ts 的 FICTION_WORLD_CALIBRATIONS
- 定位：scifiSystems.ts 的 documentedWorlds 元组（id, name, zh, hostMatch, color, radiusKm, distanceKm, note, fixed, inclinationDeg）
- 可用于：其他要给“卫星/空间站/飞船”填占位半径的作品（凡母体半径已知，占位值不应大于母体的 1/3，否则视觉上穿模）
- 可信度：estimate

---

### star-citizen

# 星际公民（Star Citizen）交叉资料

本条只汇总「其他作品可能复用」的方法与数据。星际公民专属结论见 `audit/findings/complete-star-citizen.json`。

## 1. ARK Starmap 镜像（90 个星系的天体表，可直接复用）

- **主题**：starcitizen.tools 的 `Module:SystemMap/systems.json`，由上游 ARK Starmap 镜像生成，覆盖 90 个星系（Stanton、Pyro、Terra、Sol、Ellis…），内含每个天体的 `page/label/designation/subtype/km/tier` 与轨道排序（数组下标即次序，`tier: belt` 标带、`tier: ring` 标环、行星的 `moons` 里也混有环）。
- **事实**：该模块的 `km` 对行星/卫星是**直径**、对恒星是**半径**；带与环无 `km`（上游记 0/null）。且行星尺寸是**洛尔尺度**，不是游戏内压缩尺度：Stanton I Hurston 11,853 km、Stanton II Crusader **74,500 km**、Stanton III ArcCorp 8,363 km、Stanton IV microTech 10,328 km，而游戏内 Crusader 直径仅 14,900 km（5×）、Hurston 2,000 km（洛尔 12,000 km，6×）。
- **来源**：https://starcitizen.tools/index.php?title=Module:SystemMap/systems.json&action=raw ；镜像口径见 starcitizen.tools/Crusader 首段、/Hurston 首段（CitizenCon 2948）。
- **定位**：JSON 顶部的 `%doc` 字段（自带字段语义说明）+ `systems.Stanton.bodies`；`extents` 给各 tier 的显示尺寸范围。
- **对其他作品有什么用**：任何「游戏尺度 vs 设定尺度」换算都能用此表取洛尔值；Terra/Sol 等未实装星系的成员表也在此，可免开 90 个页面。注意这是直径，不要直接当半径写入星图。
- **可信度**：社区维护的官方数据镜像（community），但尺寸口径有作者注释与渲染代码背书。

## 2. 两个可用的抓取通道（RSI Galactapedia 本体不可直取）

- **主题**：绕开 JS 渲染的取数方式。
- **事实**：(a) starcitizen.tools 用 MediaWiki，`https://starcitizen.tools/index.php?title=<Page>&action=raw` 直接返回 wikitext（信息框里常带 `starmapcode`、`siderealday`、`orbitalperiod`、`satellites`、`galactapedia` 链接）。(b) 德文站 star-citizen.wiki 提供 `api.php?action=parse&page=<Page>&prop=wikitext&format=json&formatversion=2`，且**大量条目是 Galactapedia 的整段译文**（如 Terra Belt Beta / Marisol Belt 条目直接给出 Galactapedia 正文与日期），可当 Galactapedia 代理。(c) `api.star-citizen.wiki/starmap/celestial-objects` 只返回 HTML UI（`/api/...` 也是 404），Starmap JSON 需另找渠道。
- **来源**：https://starcitizen.tools/index.php?title=Aaron_Halo&action=raw ；https://star-citizen.wiki/api.php?action=parse&page=Terra_Belt_Beta&prop=wikitext&format=json&formatversion=2 ；https://api.star-citizen.wiki/（端点清单）。
- **定位**：各页信息框与正文首段；德文站的 `{{Quelle|...galactapedia...}}` 引用块。
- **对其他作品有什么用**：凡是 RSI/Galactapedia 类 JS 页面，用「英文 wiki raw + 德文 wiki API」双通道；wikitext 里的 `starmapcode` 是判断天体是否真实存在于星图的硬证据。
- **可信度**：raw 原文（high）；德文站译文可能滞后于英文站（medium）。

## 3. 版本锚点

- **主题**：当前可玩版本号。
- **事实**：`Star Citizen Alpha 4.10.3-LIVE.13165946`（starcitizen.tools 恒星/行星页信息框的 Version 戳、`api.star-citizen.wiki/changelog/4.10.3-LIVE.13165946` 同名 changelog）。Stanton 与 Pyro 可玩（Pyro 自 Alpha 4.0，2024-12）；Terra 不在 alpha，是 1.0 计划的五个系统之一；Aaron Halo 门户（Gateways）在 4.10.3 未实装。
- **来源**：https://starcitizen.tools/index.php?title=Stanton_(star)&action=raw ；https://starcitizen.tools/index.php?title=Terra_system&action=raw 首段。
- **定位**：信息框 Version 行；Terra 条目导语。
- **对其他作品有什么用**：验证游戏内数值时必须带版本戳，否则「可玩/不可玩」判断会漂移。
- **可信度**：high。

---

### star-trek

# 星际迷航（Star Trek）核验副产品

只记录本次真正打开过的页面；供其他作品子智能体直接复用，避免重复取证。

## 1. Fandom MediaWiki 的 action=parse 接口（通用方法）

- **主题**：用 API 一次取“信息框 + 首段”，替代逐页渲染。
- **事实**：`https://memory-alpha.fandom.com/api.php?action=parse&page=<PAGE>&format=json&prop=wikitext&section=0` 返回 JSON，正文在 `parse.wikitext['*']`，`section=0` 即模板信息框加首段，足以读出行星序号、卫星数、直径等。注意：重定向页（如 `Andorian_gas_giant`、`Bajor's_moons_001`、`Risa_moons_001`）只返回 `#redirect`，需改成目标页；带撇号页名要 URL 编码（`T%27Khut`、`Qo%27noS_system`）。
- **来源 URL**：https://memory-alpha.fandom.com/api.php?action=parse&page=Bajor&format=json&prop=wikitext&section=0
- **定位**：API 响应 `parse.wikitext`。
- **对其他作品有什么用**：`starwars.fandom.com`、`dune.fandom.com`、`avp.fandom.com` 等都是 Fandom MediaWiki，接口与字段完全一致；其他作品子智能体可直接套用，省掉页面渲染与反爬。
- **可信度**：高（本次 18 个页面全部一次成功）。

## 2. 40 Eridani（Keid / 波江座 40）的三星结构与行星名录

- **主题**：40 Eridani A 及其行星系统。
- **事实**：40 Eridani A 是 K 型矮星，与 40 Eridani B（白矮星）、40 Eridani C 组成三星系统，A 独占内侧行星系统；A 的行星为 40 Eridani A I、Ni'Var（原 Vulcan）与 T'Khut 组成的双行星、矮行星 Delta Vega，外缘小行星带是 A 系统与 B/C 的边界。由瓦肯 0.54 AU / 166.136 d 反推 A 的 GM ≈ 1.01e11 km³/s²（约 0.761 M_sun），不是 1 M_sun。
- **来源 URL**：https://memory-alpha.fandom.com/wiki/40_Eridani_A
- **定位**：信息框（class = K-type dwarf；satellites 列表）+ 首段。
- **对其他作品有什么用**：《挽救计划》Erid（洛基母星，catalog 里以 0.68 AU 绕 40 Eridani A）应使用 ≈0.761 M_sun 的 GM 计算周期与辐照，避免按 1 M_sun 高估周期；任何引用 40 Eri 的作品同理。
- **可信度**：中高（恒星类型与成员来自屏幕/参考书汇编；GM 为反推值）。

## 3. Procyon（南河三 / 安多利亚系）

- **主题**：Procyon A 与安多利亚系行星名录。
- **事实**：Procyon A 是 F 型次巨星，伴星 Procyon B 为白矮星；“安多利亚系”即 Procyon 系。行星名录为带环气态巨行星（卫星 Andoria）、Procyon V，以及至少 3 颗其他行星（故 Procyon V 是第 5 行星，I–IV 必存在）。由 andor-st 0.75 AU / 204.793 d 反推 A 的 GM ≈ 1.78e11 km³/s²（约 1.34 M_sun）。
- **来源 URL**：https://memory-alpha.fandom.com/wiki/Andorian_system ；https://memory-alpha.fandom.com/wiki/Procyon
- **定位**：信息框 planets / satellites 列表 + 首段。
- **对其他作品有什么用**：任何用到 Procyon（南河三）的作品可直接取“F 型次巨星 + 白矮星、GM ≈ 1.34 M_sun”，并复用“气态巨行星 + 第 5 行星”的槽位关系，不必重新查 HYG。
- **可信度**：中高（GM 为反推值）。

## 4. Risa 的母恒星是 Epsilon Ceti B

- **主题**：Risa 系统的恒星归属。
- **事实**：Risa 与其两颗卫星绕 Epsilon Ceti B 运行（属 Epsilon Ceti 星系），并非绕一颗名为“Risa”的恒星；信息框 satellites = “Two moons”，镜像宇宙另有环系。
- **来源 URL**：https://memory-alpha.fandom.com/wiki/Risa
- **定位**：信息框 location 行 + 首段第 1 段。
- **对其他作品有什么用**：提醒“以行星命名星系”的作品（本 catalog 用 risa-st-system）不要顺手把恒星也命名成 Risa；同理适用于 Betazed（Beta Zeta 系）、Ferenginar（Ferenginar 系）等以母星命名的条目。
- **可信度**：中（信息框明确；恒星本身无独立条目细节）。

## 备注（本次建模口径，供协调者参考）

- 卫星一律按“a > 母星半径且 < 0.5 Hill 半径”校验：T'Khut 卫星 0.0025 AU（0.5 Hill ≈ 0.0029 AU）、Galorndon Core 卫星 0.0015 AU（≈0.0018 AU）、Bajor 与 Betazed 卫星均有余量。
- “有编号、无名称”的行星（Qo'noS I–II、Romulus I/外行星、Ceti Alpha I–IV、Procyon II–IV、Talos I–III）按 Memory Alpha 的序号与相对位置排布，半径统一取同类天体参考值并在 `note` 注明“示意”。

---

### star-wars

## 科幻 Wiki 信息框的「本地日年 / 标准日年」约定（可复用的换算规则）

- 事实：Wookieepedia（MediaWiki 信息框）的 `lengthyear` 有两种写法，混用会得到 10%–500% 的错值：
  1. `lengthyear=312 [[standard day]]s` —— 已是 24 小时标准日，**不要**再乘本地日长度；
  2. `lengthyear=278 [[local day]]s` —— 单位是「本地自转周期」，必须乘 `lengthday`（小时）再 ÷24 换成标准日。
  正史定义：1 standard day = 24 standard hours，1 standard year = 365 standard days（《Absolutely Everything You Need to Know》）。
  实战核验（本次全部复算通过）：
  - Hoth：549 local days × 23 h ÷ 24 = 526.1 → 条目括注即 `{{C|526 standard days}}`；
  - Jakku：315 × 26.8 ÷ 24 = 351.75 → 括注取整 `352`；
  - Mustafar：412 local rotations × 36 h ÷ 24 = **618**（括注同值）；
  - Cato Neimoidia：278 × 25 ÷ 24 = 289.583；Malastare：201 × 26 ÷ 24 = 217.75。
  规律：**当括注（`{{C|…}}`）给了标准日等价值时，以括注为准**，自己复算只用于交叉验证。
- 来源：https://starwars.fandom.com/api.php?action=parse&page=Hoth&format=json&prop=wikitext&section=0 （同理 Jakku / Mustafar / Cato_Neimoidia / Malastare / Naboo）
- 定位：信息框 `lengthyear` / `lengthday` 字段及其 `{{C|…}}` 括注
- 可用于：任何从 Fandom/Halopedia/Memory Alpha 类信息框取「年长」的作品（沙丘、阿凡达、光环、星际迷航、群星…）；本仓库 `worldCalibrations.periodDays`
- 可信度：official

## 信息框 `distance` 字段不是轨道半径

- 事实：星球大战星球信息框的 `distance` 是「距银河核心的光年数」（如 Tatooine 43,000 ly、Naboo 34,000 ly、Kamino 70,000 ly），**不是**半长轴；同一信息框的 `position` 才是「距恒星的序数」（Tatooine=First from the suns、Hoth=6、Naboo=3、Mandalore=5、Felucia=4、Geonosis=2），可用于校验成员排序，但仍不是 AU 距离。星战正史几乎不给行星轨道半径，任何 AU 值都只能是示意（estimate）。
- 来源：https://starwars.fandom.com/api.php?action=parse&page=Tatooine&format=json&prop=wikitext&section=0
- 定位：信息框 `distance` / `position` 字段
- 可用于：所有「星系内距离只有银河尺度」设定的作品（星球大战、沙丘、基地…）；避免把 43,000 ly 当成 43,000 AU 写进 `a_au`
- 可信度：official

## Fandom 信息框只给直径，且常把英里数放进 `{{C|…}}` 括注

- 事实：`diameter` 字段常写成 `12,240 [[kilometer]]s {{C|7,606 miles}}` 或 `9,200 km {{C|5,716 miles}}`。取半径时必须用括号**外**的公里数 ÷2；若误取括注英里数会得到 1.609 倍的错误半径。另外有 `Nearly 200,000 kilometers`（Yavin Prime）这类带限定词的写法，只能记作「约 100,000 km 半径」并标 estimate。
- 来源：https://starwars.fandom.com/api.php?action=parse&page=Coruscant&format=json&prop=wikitext&section=0
- 定位：信息框 `diameter` 字段
- 可用于：所有从 Fandom 信息框取直径的科幻作品核验（本仓库 18 个星战半径行全部据此确认，误差仅取整 ≤0.5 km）
- 可信度：official

---

### starfield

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

---

### stargate

# 星际之门（Stargate）跨作品资料

本文件由「星际之门：亚特兰蒂斯」核验子智能体写入。所有事实均来自实际打开的 stargate.fandom.com MediaWiki API 页面（`api.php?action=parse&page=<PAGE>&format=json&prop=wikitext&section=0`）。

## Lantean system 成员名册

- 事实：Lantean system 位于飞马座星系，是 Lantea 所在系统；系统有 **10 颗行星**，包括 Lantea、Lantea 的卫星、Light Bugs' Planet、两颗气态巨行星和若干小行星，全部绕一颗主序星运行。其中一颗气态巨行星与一颗矮行星在**最外层轨道共轨**，位于恒星的正对面。
- 来源：https://stargate.fandom.com/api.php?action=parse&page=Lantean_system&format=json&prop=wikitext&section=0
- 定位：Infobox System（stars=Lantean Star；orbits=Lantea / Lantea's moon / Light Bugs' Planet）+ 首段（“There are ten planets…”）
- 可用于：星际之门：亚特兰蒂斯 / lantea-system-sg；任何需要飞马座星系名册的作品页
- 可信度：community

## Lantean Star 光谱型

- 事实：Lantean system 的恒星名为 **Lantean Star**，是一颗普通主序星，信息框 class=**Yellow dwarf**（即 G 型）；每 15,000 年发生一次足以重创 Lantea 的日冕物质抛射。该页首段称其“至少有七颗行星”，与系统页的“十颗”是保守/完整两种表述，不矛盾。
- 来源：https://stargate.fandom.com/api.php?action=parse&page=Lantean_Star&format=json&prop=wikitext&section=0
- 定位：Infobox Star（class=Yellow dwarf；system=Lantean system）+ 首段
- 可用于：星际之门：亚特兰蒂斯 / lantea-system-sg 的 host 行；星图恒星光谱/CME 危害建模
- 可信度：community

## Light Bugs' Planet

- 事实：**Lantean system 的第二颗行星**，可维持人类生命；地表荒凉、沙漠状，白昼很长、夜晚极冷；附近有 Lagrangian Point satellite（拉格朗日点卫星）。从 Lantea 乘 Puddle Jumper 需 15 小时抵达。
- 来源：https://stargate.fandom.com/api.php?action=parse&page=Light_Bugs%27_Planet&format=json&prop=wikitext&section=0
- 定位：Infobox Planet（suns=Lantean Star；system=Lantean system）+ 首段
- 可用于：lantea-system-sg / light-bugs-planet-sg；「第二行星」次序可用于校验 Lantea 是第 1 行星
- 可信度：community

## Lantea's Moon 与小行星带

- 事实：Lantea's Moon 是**目前唯一**绕 Lantea 运行的卫星；曾被认为存在第二颗卫星，但它在某个时点被摧毁，如今 Lantean system 中存在一条**大型小行星带**（暗示是第二颗卫星的残骸）。页面未给出卫星半径、轨道半径或小行星带的位置/范围。
- 来源：https://stargate.fandom.com/api.php?action=parse&page=Lantea%27s_moon&format=json&prop=wikitext&section=0
- 定位：Infobox Planet（system=Lantean system）+ 首段（引 “First Strike”）
- 可用于：lantea-system-sg 的卫星与小行星带；不要把被毁的第二颗卫星当作现存天体新增
- 可信度：community

## Sateda 没有官方星系

- 事实：Sateda（别名 **P3R-534**）只被记载为飞马座星系的一颗行星，信息框只有 galaxy=Pegasus 与星门地址，**没有 system 或 suns 字段**；`Sateda_system` 页面不存在（API 返回 missingtitle）。目录里的 “Sateda System / K 星 / 0.84 AU” 是自造锚点。
- 来源：https://stargate.fandom.com/api.php?action=parse&page=Sateda&format=json&prop=wikitext&section=0 ；缺失探测：https://stargate.fandom.com/api.php?action=parse&page=Sateda_system&format=json&prop=wikitext&section=0
- 定位：Infobox Planet（仅 galaxy/race/address）+ 首段 “Sateda, also known P3R-534…”
- 可用于：星际之门：亚特兰蒂斯 / sateda-system-sg；同类“只有星门编号、无星系”的飞马座行星（M3X-/M4X- 等）
- 可信度：community

## 其他顺手资料（非本作品行）

- **New Lantea** 的 Tau'ri 编号是 **M35-117**，是 Atlantis 于 2007 年离开 Lantea 后的新址，位于 New Lantea's system，有一颗太阳和数颗卫星；此前无星门。来源：https://stargate.fandom.com/api.php?action=parse&page=New_Lantea&format=json&prop=wikitext&section=0（首段/信息框）。可信度 community。
- **API 技巧**：带撇号的页面（Lantea's moon、Light Bugs' Planet）在 URL 中需写成 `%27`；短页面用 `section=0` 就能拿到完整信息框+首段；`list=categorymembers&cmtitle=Category:Lantean%20system` 可直接列出该系统的成员页（目前只有 Lantean system、Lantea's moon、Lantean Star、Light Bugs' Planet 与 Category:Lantea）。
- **不要**把星门编号前缀（M3X-/M4X-/P3R-）当作星系标识：来源明确不给这些行星的星系，任何此类行星都应像 Sateda 一样使用合成锚点。

---

### stellaris

# 群星（Stellaris）核验副产品

只记录本次真正打开过的页面；供其他作品子智能体直接复用，避免重复取证。

## 1. Paradox Wikis 的 MediaWiki API（可直接套用）

- **主题**：stellaris.paradoxwikis.com 支持标准 MediaWiki API，无需渲染页面、无 403。
- **事实**：`api.php?action=parse&page=<PAGE>&format=json&prop=wikitext` 返回全文，`prop=wikitext&section=N` 取单节，`prop=sections` 列出节索引（`index`/`line`），`list=search&srsearch=insource:"短语"` 可做全文精确检索。正文在 `parse.wikitext['*']`；重定向页只返回 `#REDIRECT [[目标#锚点]]`（如 `Nanite_World` → `Celestial_object#Nanite`）。
- **来源 URL**：https://stellaris.paradoxwikis.com/api.php?action=parse&page=L-Cluster&format=json&prop=wikitext
- **定位**：API 响应 `parse.wikitext`；节索引见 `prop=sections`。
- **对其他作品有什么用**：所有 `*.paradoxwikis.com`（Stellaris/EU4/HOI4/CK3/Victoria 3）同构；检索范式「先 `list=search` 定位页 → 再 `prop=sections` 找节 → 最后按节取 wikitext」可避免一次拉取 80 KB 以上长页被截断。
- **可信度**：高（本次 12 次请求全部 200）。

## 2. L-星团是游戏随机生成的天区，唯一固定系统是 Terminal Egress

- **主题**：L-Cluster（《群星》Distant Stars DLC）。
- **事实**：L-星团是银河东北方、常规超空间航道完全无法抵达的星团；星体数量、恒星与行星都在开局随机生成（读档也不改变结果）。全银河最多 10 个 L-Gate，其中**只有 1 个在 L-星团内，位于 Terminal Egress 系统**，其余全部汇入该系统；3.0 起 Terminal Egress 是黑洞。星团内的「行星」（Dessanu 各世界的 Gaia World、灰蛊 Nanite World、灰蛊工厂空间站）都是游戏内容，没有真实天文对应。
- **来源 URL**：https://stellaris.paradoxwikis.com/L-Cluster
- **定位**：首段（随机化声明、Nanites 资源）；`== L-Gates ==` 节（唯一 L-Gate 在 Terminal Egress）；Patch 3.0.X「Terminal Egress is now a black hole」。
- **对其他作品有什么用**：任何把《群星》内容当星图条目的地方（catalog 的 `l-cluster-*` + `terminal-egress`）都应按「星团 + 唯一枢纽系统 + 随机行星」建模，行星位置只能标 estimate；`terminal-egress` 在项目中已是深空地标（黑洞，52,000 ly），不要再新建同名天体。
- **可信度**：官方游戏 Wiki（`game`）。

## 3. 天鹰座 Deneb 的真实参数（HYG 行 hyg-101767 已过时）

- **主题**：Deneb（天津四 / α Cyg）。
- **事实**：A2 Ia 超巨星，距离 2,029 ± 65 ly（视差 2.31 ± 0.32 mas，约 622 ± 20 pc），质量 8.8 ± 0.4 M☉，半径 138 ± 6 R☉。HYG 目录行给的是旧 Hipparcos 距离 1,411.93 ly。
- **来源 URL**：https://en.wikipedia.org/wiki/Deneb
- **定位**：Observation data 信息框（Distance / Parallax / Mass / Radius / Spectral type）。
- **对其他作品有什么用**：凡引用 Deneb 或复用 HYG `hyg-101767` 的作品（含《群星》Deneb 系 7 天体），都应改用 ~2,029 ly 并保留不确定度；距离不确定度会直接影响星图位置与视差表现。
- **可信度**：高（`official`，实测视差）。

## 4. Cybrex Alpha 的生成位置是随机偏移

- **主题**：Cybrex Alpha 环世界（《群星》先驱者事件链）。
- **事实**：完成赛博勒克斯（Cybrex）先驱者链后，事件 `precursor.2098` 会在**距事件链起点 10 ~ 30 ly** 处生成 Cybrex Alpha 系统（方向随机），系统内是一座**完全损毁**的四段环世界，每段需单独修复；事件文本称该地为 Cybrex 文明退守后建成的巨型环世界，后被联合舰队轰成废墟。
- **来源 URL**：https://stellaris.paradoxwikis.com/Precursor_events_2
- **定位**：`== The Cybrex Home (id 2091 – 2110) ==` 节，事件 `precursor.2098`/`precursor.2100`/`precursor.2101`。
- **对其他作品有什么用**：任何「先驱者母星系」类条目（Cybrex、Irassian、Vultaum 等）都不是固定坐标，只能给相对距离与随机方向；环世界条目应按「段（segment）」而非「行星」建模。
- **可信度**：官方游戏 Wiki（`game`）。

---

### ultraman

# cross/ultraman — 奥特曼核验中顺带得到的可复用资料

## 哈希天空坐标的完整复现公式（对所有虚构作品通用）
- 事实：凡 `FICTION_WORKS` 里系统条目没有显式 `sky` 的，`src/data/scifiSystems.ts` 用系统 id 的确定性哈希兜底：`hash = fold(id, 31)`（`hash = (Math.imul(hash,31) + charCode) >>> 0`），然后 `RA = (hash % 36000)/100`（0–359.99°）、`Dec = ((hash >>> 8) % 140) − 70`（−70…+69.99°）、`distanceLy = 50 + ((hash >>> 15) % 1200)`（50–1249 ly）。同一 id 永远同一坐标，可直接复算，不必读运行时。
- 复算示例（本次）：`l77-ultra-system`→354.09°/−67.00°/1184 ly（但该条有显式 sky [153,14,530]，故未用哈希）；`o50-ultra-system`→236.35°/+31.00°/429 ly；`m78-ultra-system`→66.07°/−40.00°/176 ly（有显式 [86.8,0.17,1604]）；`u40-ultra-system`→300.60°/+28.00°/412 ly。
- 来源：`src/data/scifiSystems.ts` L257–266（本仓库）
- 定位：`const fictionSystems = FICTION_WORKS.flatMap(...)` 内的 `fictionalSky`
- 可用于：所有其他作品的 sky 行核验——先算哈希值，就能判断审计表里的 “hash-derived” 具体是多少、以及该作品是否其实写了显式 sky（写了就不会用哈希），避免把两条不同来源的占位混为一谈
- 可信度：official（代码可复现）

## ultra.fandom.com MediaWiki API：section=0 会漏掉卫星等正文小节
- 事实：`api.php?action=parse&page=Land_of_Light&format=json&prop=wikitext&section=0` 只回信息框+导言，`===Satellites===`（人造卫星＝宇宙牢狱）在正文；必须去掉 `&section=0` 取整页 wikitext 才拿得到。同样，`page=Space_Prison` 返回 `missingtitle`——宇宙牢狱没有独立条目，只是 `Land of Light` 的 Satellites / Notable Locations 小节。
- 来源：https://ultra.fandom.com/api.php?action=parse&page=Land_of_Light&format=json&prop=wikitext
- 定位：`===Satellites===` 段；`==Notable Locations==` 的 `Space Prison 宇宙牢獄 (Uchū Rōgoku)`
- 可用于：任何 Fandom MediaWiki 的“卫星/子天体”核验——先看导言有没有，没有就抓整页，别因 section=0 缺段就判 missing
- 可信度：official（API 行为可复现）

## 真实 M78 / NGC 2068（任何把虚构世界挂在 M78 的作品都可复用）
- 事实：M78 = NGC 2068 反射星云，距离 1,350 ly（415 pc），坐标 RA 05h46m46.7s、Dec +00°00′50″，半径约 5 ly，由 HD 38563 A/B 两颗 B 型星照亮，星云中心没有恒星。奥特曼官方设定把光之国放在“Nebula M78”，但同页导言又说光之国距地球 300 万光年——这既与真实 M78 的 1,350 ly 矛盾，也与目录的 1,604 ly 锚点矛盾。
- 来源：https://en.wikipedia.org/wiki/Messier_78 ；https://ultra.fandom.com/api.php?action=parse&page=Land_of_Light&format=json&prop=wikitext
- 定位：Wikipedia 观测数据表 Distance/RA/Dec 与 Physical characteristics 的 Radius；Fandom 导言 “located 3 million light years away from Planet Earth”
- 可用于：别的作品若也拿 M78/猎户座分子云当锚点，可直接用 1,350 ly 与 +00°00′50″，并复用“M78 无中心恒星、不能当 Kepler 主星”的结论；同时提醒“300 万光年”是设定内说法，不能进真实天区字段
- 可信度：official + community

## 光之国质量/半径的互证（供其他“60 倍地球”类设定参考）
- 事实：`FICTION_WORLD_CALIBRATIONS['land-of-light']` 取 massEarth=60、radiusKm=6371×∛60≈24,942（按地球平均密度反推），因此任何绕光之国的卫星轨道都要用 μ=60×398,600.4418 km³/s² 求周期。本次宇宙牢狱 a=114,731 km → P=49,930 s=0.57789 d；半径 350 km 对应质量 1.006e-4 M⊕、密度 3.34 g/cm³，自洽。
- 来源：`src/data/fictionCalibration.ts`；本仓库 `src/data/scifiSystems.ts`
- 定位：`FICTION_WORLD_CALIBRATIONS['land-of-light']`；`FICTION_WORLD_CALIBRATIONS` 里同名条目的半径条目
- 可用于：任何以巨型母星（数十地球质量）为 parent 的卫星新增——周期必须按母星 μ 而非太阳 μ 求，否则会差一个量级
- 可信度：estimate

---

### zzz

# cross/zzz — 绝区零核验中顺带得到的可复用资料

本文件由「绝区零」核验子智能体写入。事实均来自本次实际打开的页面：`zenless-zone-zero.fandom.com` MediaWiki API（`api.php?action=parse&page=<PAGE>&format=json&prop=wikitext[&section=0]`）、`en.wikipedia.org` API，以及本仓库 `audit/generated/inventory.json`、`audit/output/*.csv`。

## 绝区零没有恒星/星系层级：新艾利都是“未命名行星上的城市”

- 事实：`New Eridu` 页信息框只有 `|type = City`，导言原文 “New Eridu ... is the main setting of ''Zenless Zone Zero'', and the last surviving city after contemporary civilization was destroyed by the Hollows”；页面 §Locations 全是城市分区（Janus / Throne / Pluto / Minerva / Faunus / Vulcan / Ceres Quarter）与 Outer Ring，**没有任何天文层级**。作品里“行星”层级的唯一表述来自维基百科设定段：“Large supernatural disaster zones, known as Hollows, have enveloped **a majority of the planet** and created alternate dimensions within the consumed space.”——`planet` 始终不带名字，全文也没有星名或星系名。
- 来源：https://zenless-zone-zero.fandom.com/wiki/New_Eridu ；https://en.wikipedia.org/wiki/Zenless_Zone_Zero
- 定位：Fandom 页 InfoBox `|type = City` 与导言；Wikipedia §Setting and characters 第 2 段
- 可用于：任何要处理绝区零条目的核验——目录里的 `new-eridu-system-zzz`（1 M☉/696,340 km）是合成锚点，`new-eridu-world-zzz` 是同一颗未命名行星的占位；不要把“新艾利都”当恒星系或恒星名，也不要为它去找真实恒星对应。米哈游系其他作品（原神、星穹铁道）同样是“只给世界名、不给恒星”，可套用同一判读。
- 可信度：official（游戏内设定，经维基百科与社区维基同向转述）

## ZZZ 的社区维基是“城市/角色维基”，没有 Planet/Star/System 条目

- 事实：`list=search` 对 `planet` 只返回活动、道具、商品（`Planet Explorer`、`Space Mysteries: Alien Planet Life`、`(Sunna) Bubble Planet` 等）；对 `solar system` 只返回版本/帖子/角色页；`World` 页 `section=0` 返回空；`Pyrois` 是 2026 年实装的可玩 Agent（“Etheric Other”，真身 Helios），与天文无关。因此本作品**不存在**可引用的星/行星条目，任何“行星半径、轨道、卫星数”都不可能从该维基取证。
- 来源：https://zenless-zone-zero.fandom.com/api.php?action=query&list=search&srsearch=planet&format=json&srlimit=15 （同模式 solar%20system / moon / star%20system）
- 定位：search 结果 `query.search[].title` 字段
- 可用于：所有需要判断“某 fandom 维基到底有没有天文条目”的核验——用 `list=search` 先探底，比逐个猜 `Planet_X` / `X_system` 快；也解释了为什么绝区零的半径/轨道只能标 estimate。
- 可信度：official（API 行为可复现）

## API 技巧（zenless-zone-zero.fandom.com）与两处不可访问

- 事实：`&section=0` 对该维基足够（`New Eridu`、`Hollow`、`Eridu`、`Old Civilization`、`Timeline` 的信息框＋导言都在 section 0；`New_Eridu` 全页仅 6,154 字节，取全文也不贵）。**不可访问/无内容**两处：① 中文版 `zenless-zone-zero.fandom.com/zh/api.php?action=parse&page=新艾利都` 返回空（无对应页）；② `wiki.biligame.com/zzz/新艾利都` 返回 HTTP 567，内容取不到。
- 来源：https://zenless-zone-zero.fandom.com/api.php?action=parse&page=New_Eridu&format=json&prop=wikitext
- 定位：API 响应 `parse.wikitext['*']`
- 可用于：其他米哈游作品（原神/星铁）的中文维基核验——biligame 有反爬（567），需退回 fandom 英文或官方站；官方站 `zenless.hoyoverse.com/world/*` 是纯 JS 渲染，`web_fetch` 只拿到 `<title>`，等同 inaccessible。
- 可信度：official（API 行为可复现）

## “Hollow / 空洞”的官方定义句（可直接引用作注脚）

- 事实：`Hollow` 页逐字引 HoYoverse 官方新闻稿 102144：“Contemporary civilization has been destroyed by a supernatural disaster known as the ‘Hollows’. They grow exponentially out of thin air, creating disordered dimensions where mysterious monsters dubbed the ‘Ethereal’ roam.” 另：Hollows “swallowing up large portions of the physical world”；`Fissure` 是 Hollow 内的空间传送现象。
- 来源：https://zenless-zone-zero.fandom.com/api.php?action=parse&page=Hollow&format=json&prop=wikitext&section=0 ；官方新闻稿 https://www.hoyoverse.com/en-us/news/102144
- 定位：Hollow 页 `{{Description|...}}`（带官方新闻稿 ref）与导言首段
- 可用于：任何绝区零条目的设定注脚、以及“为什么城市之外没有可建模地理”的说明；注意 Hollow 是维度灾害而非天体，**不要**建成行星或卫星。
- 可信度：official（官方新闻稿原句）

## 名字词源：New Eridu ← 苏美尔城市 Eridu（不是星名）

- 事实：`New Eridu` §Etymology：“New Eridu might derive its name from the Sumerian city of Eridu”；`Eridu` 页信息框 `|type = City`、`|region = Hollow Zero`，是十一（2.0 版起）年前被零号空洞扩张摧毁的旧都，新艾利都建在其东部废墟上。
- 来源：https://zenless-zone-zero.fandom.com/api.php?action=parse&page=Eridu&format=json&prop=wikitext&section=0
- 定位：Eridu 页 InfoBox（type=City / region=Hollow Zero）与导言；New Eridu 页 §Etymology
- 可用于：防止把 “Eridu” 误当恒星/行星专名（现实中的 Eridu 是伊拉克考古遗址，Eridanus 才是波江座）；也说明“Old Capital”与新艾利都是两座城市而非两颗行星。
- 可信度：community（词源为编辑推测，用 "might"）

## 目录合成锚点与开普勒常数（复算式）

- 事实：`audit/generated/inventory.json` 的 `starCalibrations` 里**没有** `new-eridu-system-zzz`，故该锚点走默认 1 M☉ / 696,340 km；既有 `new-eridu-world-zzz` 的 0.75 AU → 237.241 d 正是 `365.256898 × 0.75^1.5 = 237.2413`。据此新增行星 1.1 AU → `365.256898 × 1.1^1.5 = 421.3931 d`，与 `fiction-missing-bodies.csv` 给出的 421.393 完全一致，说明 audit 的占位参数也是用 1 M☉ + 常数 365.256898 解的。
- 来源：`audit/generated/inventory.json`（`starCalibrations` 键表）；本仓库 `src/data/fictionCatalog.ts` L123-126；自算
- 定位：inventory 的 `starCalibrations` 无 `new-eridu-*` 键；开普勒反解为本次计算
- 可用于：任何 1 M☉ 合成锚点系统的周期自洽校验——直接用 `P = 365.256898 × a^1.5`（天）即可复现目录与 audit 的值，比 `a^1.5×365.25` 更贴合（差 0.002%）。
- 可信度：estimate（推导值，非观测）
