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
