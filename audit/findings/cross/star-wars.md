## 科幻 Wiki 信息框的「本地日年 / 标准日年」约定（可复用的换算规则）

- 事实：Wookieepedia（MediaWiki 信息框）的 `lengthyear` 有两种写法，混用会得到 10%–500% 的错值：
  1. `lengthyear=312 [[standard day]]s` —— 已是 24 小时标准日，**不要**再乘本地日长度；
  2. `lengthyear=278 [[local day]]s` —— 单位是「本地自转周期」，必须乘 `lengthday`（小时）再 ÷24 换成标准日。
  正史定义：1 standard day = 24 standard hours，1 standard year = 365 standard days（《Absolutely Everything You Need to Know》）。
  实战核验（本次全部复算通过）：
  - Hoth：549 local days × 23 h ÷ 24 = 526.1 → 条目括注即 `{{C|526 standard days}}`；
  - Jakku：315 × 26.8 ÷ 24 = 351.75 → 括注取整 `352`；
  - Mustafar：412 local rotations × 36 h ÷ 24 = **618**（括注同值）；
  - Cato Neimoidia：278 × 25 ÷ 24 = 289.583；Malastare：201 × 26 ÷ 24 = 217.75。
  规律：**当括注（`{{C|…}}`）给了标准日等价值时，以括注为准**，自己复算只用于交叉验证。
- 来源：https://starwars.fandom.com/api.php?action=parse&page=Hoth&format=json&prop=wikitext&section=0 （同理 Jakku / Mustafar / Cato_Neimoidia / Malastare / Naboo）
- 定位：信息框 `lengthyear` / `lengthday` 字段及其 `{{C|…}}` 括注
- 可用于：任何从 Fandom/Halopedia/Memory Alpha 类信息框取「年长」的作品（沙丘、阿凡达、光环、星际迷航、群星…）；本仓库 `worldCalibrations.periodDays`
- 可信度：official

## 信息框 `distance` 字段不是轨道半径

- 事实：星球大战星球信息框的 `distance` 是「距银河核心的光年数」（如 Tatooine 43,000 ly、Naboo 34,000 ly、Kamino 70,000 ly），**不是**半长轴；同一信息框的 `position` 才是「距恒星的序数」（Tatooine=First from the suns、Hoth=6、Naboo=3、Mandalore=5、Felucia=4、Geonosis=2），可用于校验成员排序，但仍不是 AU 距离。星战正史几乎不给行星轨道半径，任何 AU 值都只能是示意（estimate）。
- 来源：https://starwars.fandom.com/api.php?action=parse&page=Tatooine&format=json&prop=wikitext&section=0
- 定位：信息框 `distance` / `position` 字段
- 可用于：所有「星系内距离只有银河尺度」设定的作品（星球大战、沙丘、基地…）；避免把 43,000 ly 当成 43,000 AU 写进 `a_au`
- 可信度：official

## Fandom 信息框只给直径，且常把英里数放进 `{{C|…}}` 括注

- 事实：`diameter` 字段常写成 `12,240 [[kilometer]]s {{C|7,606 miles}}` 或 `9,200 km {{C|5,716 miles}}`。取半径时必须用括号**外**的公里数 ÷2；若误取括注英里数会得到 1.609 倍的错误半径。另外有 `Nearly 200,000 kilometers`（Yavin Prime）这类带限定词的写法，只能记作「约 100,000 km 半径」并标 estimate。
- 来源：https://starwars.fandom.com/api.php?action=parse&page=Coruscant&format=json&prop=wikitext&section=0
- 定位：信息框 `diameter` 字段
- 可用于：所有从 Fandom 信息框取直径的科幻作品核验（本仓库 18 个星战半径行全部据此确认，误差仅取整 ≤0.5 km）
- 可信度：official
