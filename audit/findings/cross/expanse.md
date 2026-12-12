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
