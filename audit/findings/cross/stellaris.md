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
