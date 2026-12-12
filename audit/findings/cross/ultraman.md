# cross/ultraman — 奥特曼核验中顺带得到的可复用资料

## 哈希天空坐标的完整复现公式（对所有虚构作品通用）
- 事实：凡 `FICTION_WORKS` 里系统条目没有显式 `sky` 的，`src/data/scifiSystems.ts` 用系统 id 的确定性哈希兜底：`hash = fold(id, 31)`（`hash = (Math.imul(hash,31) + charCode) >>> 0`），然后 `RA = (hash % 36000)/100`（0–359.99°）、`Dec = ((hash >>> 8) % 140) − 70`（−70…+69.99°）、`distanceLy = 50 + ((hash >>> 15) % 1200)`（50–1249 ly）。同一 id 永远同一坐标，可直接复算，不必读运行时。
- 复算示例（本次）：`l77-ultra-system`→354.09°/−67.00°/1184 ly（但该条有显式 sky [153,14,530]，故未用哈希）；`o50-ultra-system`→236.35°/+31.00°/429 ly；`m78-ultra-system`→66.07°/−40.00°/176 ly（有显式 [86.8,0.17,1604]）；`u40-ultra-system`→300.60°/+28.00°/412 ly。
- 来源：`src/data/scifiSystems.ts` L257–266（本仓库）
- 定位：`const fictionSystems = FICTION_WORKS.flatMap(...)` 内的 `fictionalSky`
- 可用于：所有其他作品的 sky 行核验——先算哈希值，就能判断审计表里的 “hash-derived” 具体是多少、以及该作品是否其实写了显式 sky（写了就不会用哈希），避免把两条不同来源的占位混为一谈
- 可信度：official（代码可复现）

## ultra.fandom.com MediaWiki API：section=0 会漏掉卫星等正文小节
- 事实：`api.php?action=parse&page=Land_of_Light&format=json&prop=wikitext&section=0` 只回信息框+导言，`===Satellites===`（人造卫星＝宇宙牢狱）在正文；必须去掉 `&section=0` 取整页 wikitext 才拿得到。同样，`page=Space_Prison` 返回 `missingtitle`——宇宙牢狱没有独立条目，只是 `Land of Light` 的 Satellites / Notable Locations 小节。
- 来源：https://ultra.fandom.com/api.php?action=parse&page=Land_of_Light&format=json&prop=wikitext
- 定位：`===Satellites===` 段；`==Notable Locations==` 的 `Space Prison 宇宙牢獄 (Uchū Rōgoku)`
- 可用于：任何 Fandom MediaWiki 的“卫星/子天体”核验——先看导言有没有，没有就抓整页，别因 section=0 缺段就判 missing
- 可信度：official（API 行为可复现）

## 真实 M78 / NGC 2068（任何把虚构世界挂在 M78 的作品都可复用）
- 事实：M78 = NGC 2068 反射星云，距离 1,350 ly（415 pc），坐标 RA 05h46m46.7s、Dec +00°00′50″，半径约 5 ly，由 HD 38563 A/B 两颗 B 型星照亮，星云中心没有恒星。奥特曼官方设定把光之国放在“Nebula M78”，但同页导言又说光之国距地球 300 万光年——这既与真实 M78 的 1,350 ly 矛盾，也与目录的 1,604 ly 锚点矛盾。
- 来源：https://en.wikipedia.org/wiki/Messier_78 ；https://ultra.fandom.com/api.php?action=parse&page=Land_of_Light&format=json&prop=wikitext
- 定位：Wikipedia 观测数据表 Distance/RA/Dec 与 Physical characteristics 的 Radius；Fandom 导言 “located 3 million light years away from Planet Earth”
- 可用于：别的作品若也拿 M78/猎户座分子云当锚点，可直接用 1,350 ly 与 +00°00′50″，并复用“M78 无中心恒星、不能当 Kepler 主星”的结论；同时提醒“300 万光年”是设定内说法，不能进真实天区字段
- 可信度：official + community

## 光之国质量/半径的互证（供其他“60 倍地球”类设定参考）
- 事实：`FICTION_WORLD_CALIBRATIONS['land-of-light']` 取 massEarth=60、radiusKm=6371×∛60≈24,942（按地球平均密度反推），因此任何绕光之国的卫星轨道都要用 μ=60×398,600.4418 km³/s² 求周期。本次宇宙牢狱 a=114,731 km → P=49,930 s=0.57789 d；半径 350 km 对应质量 1.006e-4 M⊕、密度 3.34 g/cm³，自洽。
- 来源：`src/data/fictionCalibration.ts`；本仓库 `src/data/scifiSystems.ts`
- 定位：`FICTION_WORLD_CALIBRATIONS['land-of-light']`；`FICTION_WORLD_CALIBRATIONS` 里同名条目的半径条目
- 可用于：任何以巨型母星（数十地球质量）为 parent 的卫星新增——周期必须按母星 μ 而非太阳 μ 求，否则会差一个量级
- 可信度：estimate
