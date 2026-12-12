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
