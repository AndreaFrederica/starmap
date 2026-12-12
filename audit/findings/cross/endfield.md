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
