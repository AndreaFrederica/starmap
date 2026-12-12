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
