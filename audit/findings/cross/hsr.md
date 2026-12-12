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
