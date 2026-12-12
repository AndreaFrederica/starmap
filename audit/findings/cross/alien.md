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
