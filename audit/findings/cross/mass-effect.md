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
