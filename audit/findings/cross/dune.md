# 沙丘（Dune）跨作品资料

本文件由「沙丘」核验子智能体写入。事实均来自实际打开的 dune.fandom.com MediaWiki API（`api.php?action=parse&page=<PAGE>&format=json&prop=wikitext`），或本仓库 `public/data/stars-hyg.json`（HYG v4.1）。

## 沙丘系真实恒星锚点（其他作品若复用同一颗真实恒星可直接抄）

| 作品名 | HYG id | 光谱 | 距地球 (ly) | 星图取用质量 (M☉) | 来源/定位 |
|---|---|---|---|---|---|
| Canopus / Alpha Carinae | hyg-30365 | F0Ib（白超巨星） | 309.15（Stars 页 312.7） | 17（`estimateStellarMassSolar` Ib+F） | Stars §Alpha Carinae |
| Delta Pavonis | hyg-98924 | G5IV-Vvar | 19.92 | 1.012 | Caladan 页引 Terminology：third planet |
| Gamma Piscium = Gamma Waiping | hyg-114609 | G7III（黄巨星） | 137.97（Stars 页 130.9） | 2.5 | Stars §Gamma Waiping；Salusa 页引 Terminology p.341 |
| Epsilon Ophiuchi = Yed Posterior = Epsilon Alangue | hyg-79640 | G8III | 106.45（Stars 页 107.5） | 2.5 | Stars §Epsilon |
| 36 Ophiuchi B = Guniibuu B | hyg-119135 | K1Ve（Stars 页称“orange giant”） | 19.52（Stars 页 19.5） | 0.7611 | Stars §Ophiuchi |
| Sigma Draconis = Alsafi | hyg-95799 | K0V | 18.77（Stars 页 18.8） | 0.8 | Stars §Sigma Draconis |
| Mu1 Bootis = Alkalurops | hyg-75182 | F0V | 113.13 | 1.4 | Alkalurops 页“home to planet Ix” |

- 可信度：光谱/距离为 HYG 实测（official 级天文数据），质量为星图估算（estimate）。
- 可用于：任何需要“真实恒星 + 虚构行星”的核对；先用这张表确认母星质量，再验开普勒，能避免重复算一遍。

## 星图质量估算的坑：`G7III` 会被读成 `II`

- 事实：`src/data/stellarParameters.ts` 的 `estimateStellarMassSolar` 用正则 `/Ia\+|Ia0|Iab|Ib|Ia|II|III|IV|V/i` 取光度级，`II` 排在 `III` 前面，故 **`G7III`/`G8III` 实际匹配到 `II`**，返回 G 型 II 的 2.5 M☉；按字面 III 应为 1.5 M☉。目录里 Salusa(8 AU/5227.13 d) 与 Poritrin(9 AU/6237.24 d) 反推出来正好是 2.5 M☉，可证。
- 来源：本仓库代码 + 上述两行的周期反算（`M = a³/P²`）。
- 可用于：所有宿主为巨星（`G…III`、`K…III`、`F…III`）的虚构系统；新增成员时用 **2.5** 才能与既有行自洽，改成 1.5 会让同系统周期跳变。
- 可信度：estimate（对代码行为的实测，不是天文结论）。

## 出处分级：原著词汇表 vs Dune Encyclopedia

- 事实：dune.fandom 页面顶部的 `{{Or-DE,Ex}}` 表示内容来自 1984 年 *Dune Encyclopedia*（衍生设定），`{{Original}}` 才是原著；引文若标 `Terminology of the Imperium` 或具体章节（如 `Dune Messiah`）则可回升到 official。
- 定位：Salusa_Secundus、Caladan、Poritrin 等页首均有该模板；Poritrin 的“Epsilon Alangue 第三行星”来自 DE，而 Salusa 的“Gamma Waiping 第三行星”有 Terminology p.341。
- 可用于：任何引用 dune.fandom 的核对——同一句话可能只是 DE 设定，不能与赫伯特正文同级。
- 可信度：community（wiki 模板语义）。

## “satellite of X”不等于卫星

- 事实：`Terminology of the Imperium` 写 `HARMONTHEP: … a no longer existent satellite of Delta Pavonis`，此处 satellite 是旧式“绕恒星的天体”用法，即行星；Harmonthep 页亦写 “a planet orbiting the star Delta Pavonis … eventually totally destroyed”。所以不要把 Harmonthep 建成 Caladan 的卫星。
- 来源：https://dune.fandom.com/api.php?action=parse&page=Harmonthep&format=json&prop=wikitext ；https://dune.fandom.com/api.php?action=parse&page=Delta_Pavonis&format=json&prop=wikitext
- 可用于：所有老科幻文本（19 世纪—20 世纪中期）里“satellite/secondary”的判读。
- 可信度：official（Terminology 原文）+ community（页面转述）。

## Dune wiki API 技巧

- `section=0` 对多数行星页足够（信息框 + 首段）；但 **Stars 页的 section 0 只有 163 字节**，必须去掉 `section` 参数取全文再按 `== 标题 ==` 切节。
- 引文在正文中段时（如 Ix 的“ninth planet of our sun”在 History 之前）同样要取全文，`section=0` 会漏掉关键句。
- `Giedi_Prime` 的 `section=0` 已包含完整信息框与导言，但正文把该行星改名为 Gammu，检索时两个名字都要试。
