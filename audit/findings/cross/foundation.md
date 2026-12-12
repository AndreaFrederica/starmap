# 基地 / Foundation（foundation.fandom.com）可复用资料

## foundation.fandom.com 的恒星与星系页只有 7 个
- 事实：该 wiki 的 `Category:Star systems` 只有 4 项：Alpha Centauri、Sirius、Solar System、Surah System；`Category:Stars` 只有 3 项：Austus 11、Hudson 8,053、Swen-Yen 214（后三者都是 "Upon Awakening" 中 Gaal Dornick 三角定位用的坐标星，与剧情世界无关）。川陀、端点星、安纳克里昂、士麦那、科瑞尔、卡尔根、塞谢尔、科诺姆、忒斯庇斯全都没有星系/恒星条目。
- 来源：https://foundation.fandom.com/api.php?action=query&list=categorymembers&cmtitle=Category:Star_systems&cmlimit=500&format=json ；同上 cmtitle=Category:Stars
- 定位：分类成员列表（API，无需开网页）
- 可用于：基地八世界的 host 判级——任何"基地宿主是某颗恒星"的记录都只能是 synthetic；也提醒其他作品（星球大战 sector、星际迷航 sector、苍穹浩瀚 ring gate 世界）"区域页存在 ≠ 星系页存在"
- 可信度：community

## 只给表面积的 wiki 信息框可反推半径
- 事实：本 wiki 用 `|size = 194 million km²` 这类表面积而非直径；`r = sqrt(A / 4π)` 全部对上目录：川陀 194e6 → 3928.9 km（目录 3929）、端点 342e6 → 5216.9 km（目录 5217）、安纳克里昂 268e6 → 4618.1 km（目录 4618）、科瑞尔 285e6 → 4762.5 km（目录 4762）。
- 来源：https://foundation.fandom.com/api.php?action=parse&page=Trantor&format=json&prop=wikitext&section=0（同法可见 Terminus / Anacreon / Korell）
- 定位：行星信息框 `|size=` 字段（引《Foundation: The Art and Making of Seasons 1 & 2》艺术设定集）
- 可用于：任何以表面积代替直径的资料（该公式对球形近似通用）；也可反过来"用半径能否反推出整数面积"来判定某条半径是原值还是猜测
- 可信度：official（数值），推导为 geometry

## MediaWiki API 的 error 不抛异常，必须读 body
- 事实：`action=parse&page=<不存在页>` 返回 HTTP 200 + `{"error":{"code":"missingtitle",...}}`；PowerShell `Invoke-RestMethod` 不会抛异常，会得到空对象，容易被误判成"页面存在但为空"。判断页面不存在要读 `error.code`。
- 来源：https://foundation.fandom.com/api.php?action=parse&page=Gaia&format=json&prop=wikitext&section=0
- 定位：响应体顶层 `error`
- 可用于：任何 fandom/wiki 核验（memory-alpha、starwars、halopedia 同构）
- 可信度：community

## 区域层级：Core / Periphery / Outer Reach / middle band / Whassalian Rift
- 事实：本 wiki 的信息框 `|location=` 给的是**区域**而非星系（川陀 Core、端点 Periphery、安纳克里昂与科诺姆 Outer Reach、卡尔根 middle band、科瑞尔 Whassalian Rift（在 Outer Reach 内）、忒斯庇斯 Periphery）。且 Outer Reach 页称自己 "contained within the Periphery"，Periphery 页却说 Periphery "is part of the Outer Reach"——两页互相矛盾。
- 来源：https://foundation.fandom.com/api.php?action=parse&page=Outer_Reach&format=json&prop=wikitext&section=0 ；…&page=Periphery
- 定位：导言第一句
- 可用于：基地（区域 vs 系统标签）；其他"一个区域多颗行星、每颗各占一个合成星系"的作品同样适用——不要因为两个名字在同一段出现就判定同系
- 可信度：community
