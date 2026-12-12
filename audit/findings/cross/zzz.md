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
