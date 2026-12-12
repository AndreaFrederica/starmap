# Starmap 科幻星表全量核验报告（批次 A–G）

生成时间：2026-12-12T06:55:51.719Z

## 0. 审计范围与方法

- 从运行时构建链生成：`solarSystem` + HYG 星表 + 深空地标 + `SCIFI_LANDMARKS` → `buildExoplanetBodies`，因此清单包含 `fictionCatalog.ts`、`scifiSystems.ts`、`exoplanets.ts` 旧版种子、`fictionEve/Starfield/MassEffect/Expanse` 导入表，而不是只读一个文件。
- 清单规模：**18 部声明作品 + 7 部旧版独立作品 = 25 部作品、102 个声明系统、932 个虚构天体**（另有 17 个现实系外行星不纳入虚构审计；去重后覆盖 126 个系统）。
- 字段台账：**5,793 行**（每个天体至少 identity + 半径/半长轴/周期/偏心率/倾角）；发现行 294；新增/待确认成员 151 条（含战锤 40K 提案）。
- 去重规则：以运行时 `id` 为稳定键；同一 ID 在 `SCIFI_PLANET_SEEDS` 与 `EXOPLANET_SEEDS` 中只算一次。
- 版本口径：星球大战采用正史（Canon），Legends 仅在冲突条目中并列；《阿凡达》南门二 B 名单标为 2009 游戏版；《异形》空间站标游戏版；游戏作品标对应游戏版本。
- 证据分级：official（原著/官方参考书/官方站）> game（游戏原始数据）> community（可追溯考据）。搜索摘要只作线索，未能打开的页面在 findings 中记为 inaccessible。

> 说明：`unresolved` 表示“代码引用了来源但本次未取得原文”，`estimated` 表示“无官方数值、星图用模拟值”。本轮补充后字段台账已无 `unresolved`；原 unresolved 行按“能核实→confirmed/corrected，不能核实→estimate”处理，二者都不等于已证实。

## 1. 总览

| 批次 | 作品 | 系统 | 天体 | 系统覆盖 | 发现 | 已修正 | 新增/待确认 | 冲突 | 待核实 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| A | 星球大战 | 27 | 168 | 167 | 62 | 23 | 30 | 5 | 0 |
| B | 星际迷航 | 16 | 45 | 40 | 26 | 16 | 27 | 3 | 0 |
| B | 基地 | 8 | 8 | 4 | 8 | 0 | 6 | 1 | 0 |
| B | 星际之门：亚特兰蒂斯 | 2 | 2 | 2 | 5 | 3 | 3 | 1 | 0 |
| C | 光环 | 5 | 30 | 30 | 18 | 4 | 8 | 4 | 0 |
| C | 沙丘 | 8 | 14 | 13 | 18 | 4 | 13 | 5 | 0 |
| C | 阿凡达 | 2 | 31 | 31 | 16 | 3 | 12 | 6 | 0 |
| D | 异形 | 2 | 9 | 9 | 12 | 0 | 3 | 3 | 0 |
| D | 苍穹浩瀚 | 4 | 44 | 44 | 19 | 1 | 7 | 3 | 0 |
| D | 质量效应 | 9 | 51 | 45 | 19 | 3 | 4 | 4 | 0 |
| E | 星空 | 5 | 94 | 94 | 16 | 0 | 2 | 2 | 0 |
| E | 星际公民 | 3 | 36 | 36 | 16 | 0 | 5 | 3 | 0 |
| E | EVE Online | 8 | 324 | 324 | 13 | 2 | 0 | 2 | 0 |
| F | 奥特曼 | 4 | 4 | 2 | 7 | 1 | 1 | 3 | 0 |
| F | 崩坏：星穹铁道 | 8 | 8 | 8 | 8 | 0 | 3 | 3 | 0 |
| F | 明日方舟：终末地 | 1 | 2 | 2 | 4 | 0 | 3 | 1 | 0 |
| F | 来自星尘 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 0 |
| F | 鸣潮 | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 0 |
| F | 绝区零 | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 0 |
| F | 星际拓荒 | 1 | 20 | 20 | 9 | 0 | 1 | 3 | 0 |
| F | 星际穿越 | 1 | 3 | 3 | 4 | 0 | 0 | 3 | 0 |
| F | 三体 | 1 | 1 | 1 | 2 | 0 | 0 | 2 | 0 |
| F | 挽救计划 | 2 | 2 | 2 | 3 | 1 | 0 | 2 | 0 |
| F | 群星 | 8 | 17 | 10 | 2 | 1 | 0 | 3 | 0 |
| F | 坎巴拉太空计划 | 1 | 16 | 16 | 5 | 0 | 0 | 1 | 0 |
| — | **合计** | **126** | **932** | **905** | **294** | **66** | **128** | **38** | **0** |

- **字段核验**：confirmed 2,649 / corrected 66 / conflict 38 / estimated 3,040 / unresolved 0。
- **重挂母体**：5 条（parent 字段 corrected/conflict）。**重复**：运行时 ID 0 重复；清单按 ID 去重（同一 seed 在 `SCIFI_PLANET_SEEDS` 与 `EXOPLANET_SEEDS` 中的二次展开已折叠），未发现需要合并的同名天体。**版本冲突**：38 条，集中在星战 Canon/Legends、阿凡达 AC B 游戏名单、异形与质量效应的多来源数值。
- **提案新增（不计入上表）**：战锤 40K 8 个恒星系、37 个天体，见批次 G。

## 2. 高影响问题（优先修，影响恒星定位 / 轨道 / Δv）

1. **星球大战 · coruscant-sw · semi_major_axis**：0.9995 AU（默认排布值） → 1.38–1.68 AU（207–251 百万 km；建议取中值 1.53 AU）。代码把科洛桑放在 1.0 AU；正史轨道距离是 1.38–1.68 AU。配合 B 型主星（约 3–4 M☉），365 天周期才自洽；当前 G 型 + 1.0 AU 只是“看起来像地球”的巧合。（官方，high）
2. **星球大战 · coruscant-system-sw · type**：G → B。科洛桑主星是 B 型蓝白主序星。改 B 后按 365 天反推的 a≈1.5–1.7 AU，接近《Complete Locations》2.07–2.51 亿 km（207–251 百万 km）。（官方，high）
3. **三体 · trisolaris · star_component / host**：hyg-71456 = Alpha Centauri A only → Alpha Centauri triple system (A + B + Proxima); Trisolaris orbits the three-sun system。The novel's defining feature is a planet in a triple system of three Sun-like stars, with chaotic 恒纪元/乱纪元 seasons. The catalog pins it to a single HYG star, Alpha Centauri A, which removes the other two suns and with them the entire physical premise. Whatever star id is used, the system must carry three stellar components (in reality Alpha Cen A, B and Proxima) and the planet must not be given a stable single-star orbit.（官方，0.8）
4. **星球大战 · tatoo-sw · star_component**：单恒星（1 个恒星点） → 双星：Tatoo I + Tatoo II（两个恒星分量，行星绕共同质心）。正史明确塔图星系为双星系统，塔图因绕两颗恒星运行；当前目录只有一个恒星点，恒星定位与光照/轨道参考点都不对。（官方，high）
5. **星球大战 · endor-sw-system · star_component**：单恒星 → 双星：Endor I + Endor II（行星绕共同质心）。正史恩多星系为双星；目录以一个恒星点表示，恒星定位与“双星日落”设定不符。（官方，high）
6. **光环 · urs-system-halo · star_component**：单恒星（G 型） → 三合星：Urs + Fied + Joori；Sanghelios 绕主星 Urs（或系统质心，需按作品星图确定）。Urs–Fied–Joori 是三星系统，代码用一个恒星点；恒星定位与 Sanghelios 的轨道参考点都不对。（官方，high）
7. **星际迷航 · romulus-system-st · star_component**：single synthetic star, spect 'G' in the system record (note text says M primary + K companion) → binary: K-type dwarf primary (Romulus) + M-type companion; set spect to K and model two stars。The system note already states M primary + K companion, which is itself backwards relative to Memory Alpha (K primary, M companion), and the machine-readable spect field says G. So the record is internally inconsistent and wrong on both counts. Since the star is fictional there is no HYG component to point at, so the fix requires either a synthetic two-star set or at minimum spect K plus a component note.（社区考据，0.88）
8. **沙丘 · ix-dune-world · membership**：单行星 0.75 AU → 第九行星；必须补 I–VIII 八颗内侧行星，Ix 应位于系统外侧而非 0.75 AU。Ix 之名即“第九行星”，目录只有一颗且放在 0.75 AU，既缺八颗内侧行星，也使“第九”失去意义。Alkalurops 页确认 Ix 的母星为 Mu1 Boo，与目录 hyg-75182 对应。（社区考据，high）
9. **光环 · tribute-halo · parent**：Tribute 0.75 AU（在 Reach 1.058 AU 内侧），但目录称其为第 3 行星、Reach 为第 2 行星 → Tribute 应在 Reach 外侧（a > 1.058 AU）；建议 Reach ≈1.06 AU、Tribute ≈1.6 AU。Reach 是第 2 行星、Tribute 是第 3 行星；代码把 Tribute 放在 Reach 内侧，行星次序与“第 3”矛盾。（官方，high）
10. **阿凡达 · polyphemus-avatar · radius**：24622 km（≈海王星；代码按“接近海王星”的解释） → 61950 km（直径 123,900 km ÷ 2，资料称略小于木星）；质量需重估。Pandorapedia/官方文本称 Polyphemus“大小与海王星相当”（对应半径 24,622 km），而 Avatar Wiki 信息框给直径 123,900 km、正文称“略小于木星、更致密”；两者相差 2.5 倍，会直接影响 Hill 半径、Pandora 轨道与转移 Δv。必须由维护者选定版本，不能同时保留。（官方，high）
11. **星球大战 · hoth-sw-world · membership**：仅 Hoth + Jhas（另有 4 颗未命名行星未建模） → 补 4 颗未命名行星（hoth-sw-system-unnamed-planet-1..4），Hoth 为第 6 行星。系统至少 6 颗行星；目录只建了 Hoth 与 Jhas，缺 4 颗。Hoth 是第 6 颗（最外侧），会影响 Jhas 的轨道次序。（官方，high）
12. **星球大战 · mon-cala-sw-system · star_component**：单星宿主 → 双星（2 颗，名称未载）。星战 Databank 与系统页均记双星，目录按单星处理。（官方，high）
13. **星球大战 · naboo-sw · membership**：仅 Naboo + 4 颗卫星 → 补行星 Behpour（naboo 系统另一颗行星，轨道次序未定）。纳布星系除纳布外还有行星 Behpour；目录只建纳布。纳布的 4 颗卫星（Ohma-D'un、Onoam、Veruna、Rori）与《Thrawn: Alliances》一致。（官方，high）
14. **星球大战 · endor-sw-world · membership**：8 颗卫星（Forest Moon, Kef Bir, Korkar, Hual Maka, Sharls, Vix, Fentakka, Alprezar） → 补第 9 颗卫星 Gouuls；共 9 颗。《天行者崛起视觉词典》列出恩多气态巨行星 9 颗卫星，目录漏掉 Gouuls。（官方，high）
15. **星际迷航 · qonos-st · membership**：仅有 Qo'noS（0.93 AU）+ 卫星 Praxis → 确认 Qo'noS 为第 3 行星（Qo'noS III）；补 Qo'noS I、II 两颗内侧行星。第 3 行星意味着至少两颗内侧成员；目录只有一颗，且 0.93 AU 是第 1 轨道的位置。（官方，high）

其余已修正/冲突条目（按作品，完整字段见 CSV）：
- 光环 · sigma-octanus-halo · star_component：单颗恒星（landmark 中心） → 双星系统：Sigma Octanus A/B（目录缺伴星）
- 沙丘 · ix-dune-world · parent：hyg-75182（Alkalurops），仅有 Ix 一颗行星，a=0.75 AU → 保留母星；补 Ix I–VIII 共 8 颗内侧行星，Ix 排第 9（a 应显著大于 0.75 AU）
- 星际迷航 · remus-st · parent：planet at 1.24 AU, directly outside Romulus (1.13 AU), prese → Remus is the THIRD planet: keep it outside Romulus but add the inner planet, and note Remu
- 星球大战 · tatooine-sw · parent：tatoo-sw（单星） → Tatoo 双星质心（新增 barycenter，如 tatoo-barycenter-sw）；Tatooine 为第一行星
- 星球大战 · jhas-sw · parent：hoth-sw-system，a=2.3 AU（位于 Hoth 1.607 AU 之外） → 仍在 hoth-sw-system，但半长轴应小于 Hoth（Hoth 为第 6 行星，Jhas 属于内侧 5 颗之一）；次序待定
- 阿凡达 · polyphemus-avatar · membership：Polyphemus 在 fictionCatalog 中缺失（仅存在于 exoplanets.ts 旧种子）；其卫星  → 把 Polyphemus 纳入 AC A 系统成员表（第 4 行星），并补足 14 颗卫星中缺失的 9 颗未命名卫星
- 阿凡达 · pandora-avatar · membership：Pandora 只在旧版 exoplanets.ts，未列入 AC A 的 worlds → 把 Pandora 明确列为 Polyphemus 的卫星（第几颗待定），并保留现有 ID
- 沙丘 · salusa-dune-world · membership：Gamma Waiping 系统仅有 Salusa Secundus，a=8 AU → 补 2 颗内侧未命名行星，Salusa 排第 3
- 沙丘 · poritrin-dune · membership：仅有 Poritrin，a=9 AU → 补 2 颗内侧未命名行星，Poritrin 排第 3
- 光环 · harvest-halo · membership：Epsilon Indi 系统仅有 Harvest 一颗行星 → 补 4 颗近轨行星（Epsilon Indi I–V 中除 Harvest 外的成员）；Harvest 的行星序号待定
- 星际迷航 · andoria-st-world · membership：system contains only 2 bodies (gas giant + moon Andoria) → add Procyon V plus at least three other planets of the Procyon A system
- 星际迷航 · vulcan-startrek · membership：single planet, no moon, 0.54 AU → binary planet with T'Khut (plus T'Khut's one moon), 40 Eridani A I, dwarf planet Delta Veg
- 星际迷航 · romulus-st · membership：Romulus at 1.13 AU, first of two planets in the system; 2 un → Romulus is the SECOND planet: add one inner planet inside 1.13 AU and at least one outer p
- 星际迷航 · galorndon-core-st-world · membership：single planet, no satellites, single synthetic star → keep single star and single planet, add at least one unnamed moon
- 星际迷航 · bajor-st · membership：Bajor = XI（位置正确），仅有 Derna、Jeraddo 两颗卫星 → 确认 Bajor 为第 11 行星；补 3 颗未命名卫星，共 5 颗
- 星际迷航 · talos-iv-st-world · membership：仅有 Talos IV（0.75 AU，无卫星） → 补 Talos I–III；Talos IV 保持第 4 行星、无卫星
- 星际迷航 · ceti-alpha-v-st-world · membership：仅有 Ceti Alpha V（0.75 AU） → 补 Ceti Alpha I–IV；V 保持第 5 行星（Ceti Alpha VI 已毁灭，不建议建模）
- 星球大战 · mandalore-sw-world · membership：Kalevala + Mandalore（卫星 Concordia、Mesumika） → 补行星 Shukut（mandalore 系统行星，位置在 Mandalore 之后）
- 星球大战 · yavin-sw-world · membership：Yavin Prime + 26 颗卫星（无空间站） → 补空间站 Victory Station（类型 station，非天然天体）
- 星球大战 · corellia-sw-world · membership：Corellia（3 卫星）+ Selonia + Talus + Tralus → 行星保持 4 颗（confirmed）；Gus Treta 仅见《Outlaws: Low Red Moon》，应标 game 并与正史信息框（仅 Gus、Gus Talon）并列
- 星球大战 · kessel-sw-world · membership：Kessel + 3 颗卫星（无 Senna） → 补行星 Senna（系统页列出的第二颗行星）；Kessel 的 3 颗卫星保留
- 星球大战 · maldo-kreis-sw · membership：塔图星系行星，a=1.7 AU，e=0.02 → 塔图星系行星；长椭圆轨道（e 应显著大于 0.02）
- 星球大战 · felucia-sw-world · membership：0 颗卫星 → 8 颗卫星（均未命名）
- 星球大战 · cato-neimoidia-sw-world · membership：0 颗卫星 → 2 颗卫星（未命名）
- 星球大战 · mon-cala-sw-world · membership：0 颗卫星 → 1 颗卫星（贫瘠、无大气）
- 星球大战 · jakku-sw-world · membership：0 颗卫星 → 2 颗卫星（未命名）
- 星球大战 · bespin-sw-world · membership：3 个天体（Miser、Orin、Bespin） → 加入 Velser's Ring（小行星带，位于 Orin 与 Bespin 之间）
- 星际之门：亚特兰蒂斯 · lantea-sg · membership：1 body (Lantea, a=1.12 AU), no moon, no other planets → 10 planets incl. Lantea's moon, Light Bugs' Planet, two gas giants (one co-orbital with a 
- 苍穹浩瀚 · laconia-expanse-world · semi_major_axis：2.126 → 1.96
- 沙丘 · ix-dune-world · semi_major_axis：0.75 → 应大于内侧八颗行星的轨道（具体值无原著数据，需估计）
- 光环 · circumstance-halo · semi_major_axis：1.3 → 未知；Halopedia 标注 Unknown orbital position，且可能是 Epsilon Eridani I 或 IV 的俗名
- 光环 · beta-gabriel-halo · semi_major_axis：1.85 → 未知；Halopedia 标注 Unknown orbital position
- 光环 · tantalus-halo · semi_major_axis：2.4 → 未知；Halopedia 标注 Unknown orbital position
- 星际公民 · pike-sc · semi_major_axis：0.72 AU (P=0.611 y = 223 d) → ~0.85 AU (285 d = 3x Aero's 95 d) or mark as schematic
- 异形 · lv426-alien · radius：600 → 600
- 奥特曼 · land-of-light · radius：24942 → 24942
- 星际公民 · hurston-sc · radius：1000 km → 1000 km game radius; record 6000 km lore radius separately
- 质量效应 · hyg-69451 · mass：2 → 1.1
- 星际迷航 · hobus-st-world · type：body 'Hobus Region' at 0.75 AU with r=6300 km, e=0.02, i=2 - → system-level anchor (not a planet): Hobus is a binary star system; if a body is kept it sh
- EVE Online · pator-eve-system · mass：0.014 (median Kepler mass from planets) → ~0.75-0.8 (K3 V) or derive from SDE luminosity/spectral class; do not use Kepler fit
- EVE Online · new-caldari-eve-system · mass：0.013 (median Kepler mass from planets) → ~0.9-1.0 (G1 V) or use luminosity; do not use Kepler fit
- 异形 · hyg-15293 · system topology (binary pair split)：ζ¹ 与 ζ² 作为两个互不相关的系统，无质心/伴星关系 → 在 multipleStars 中登记为宽双星（ζ Ret，分离约 3700 AU / 309″）
- 苍穹浩瀚 · freehold-expanse-world · radiusKm / surfaceGravityG：r=3200 km, 0.5 g（隐含密度 5,480 kg/m³） → 保留 0.5 g 则密度应≈5,480 kg/m³，与“仅比火星略密”矛盾；若密度取火星级 4,000 kg/m³ 则 r≈10,900 km（>火星），亦与“小于火星”矛盾
- 质量效应 · tuchanka-me-world · period：9.358 → 16.7
- 质量效应 · trebia-me · moon count：2（Menae, Nanus） → 2（但 wiki 系统页写 1，需在 UI 上说明）

16. **示意卫星轨道普遍逼近 Hill 半径**：星战 12 条、星际公民 2 条轨道超过母体 Hill 半径的 0.5 倍，最远达 0.95 倍（Naboo 的 Veruna）。这不是资料错误，而是“0.002 AU 等间距”排布策略的问题；会直接影响卫星轨道可视化与转移 Δv。
17. **多星系统被压成单星**：Tatoo（I/II）、Endor（I/II）、Mon Cala、Urs（Urs/Fied/Joori）、Sigma Octanus 在资料中是多星，当前均以一个恒星点表示；行星轨道参考点因此不正确。
18. **EVE 恒星质量全部由 SDE 轨道反推**：Pator 0.014、New Caldari 0.013、Luminaire 0.126、Amarr 0.201、Hek 0.198、Dodixie 0.229、Rens 0.354、Jita 0.604 M☉（F1 V 应约 1.6）。这不是单条数据错误，而是方法错误：SDE 位置/周期不服从开普勒定律，必须改用光谱型/光度定质量。

### 2.1 恒星定位核对（现实母星）

| 系统 | 现实母星 | HYG ID | 距离 (ly) | 判定 |
|---|---|---|---:|---|
| hyg-71456 | Alpha Centauri A | hyg-71456 | 4.32 | 一致 |
| hyg-71453 | Alpha Centauri B | hyg-71453 | 4.32 | 一致 |
| proxima-avatar | Proxima Centauri | hyg-70666 | 4.23 | 一致 |
| alpha-centauri-b-avatar | Alpha Centauri B | hyg-71453 | 4.32 | 一致 |
| alpha-centauri-a-avatar | Alpha Centauri A | hyg-71456 | 4.32 | 一致 |
| ilus-expanse-roster | (不在 HYG) | ilus-system-expanse | - | 母星是项目内虚构/嵌套系统 |
| epsilon-eridani-halo | Epsilon Eridani | hyg-16496 | 10.49 | 一致 |
| hyg-108526 | Eps Ind | hyg-108526 | 11.81 | 一致 |
| epsilon-indi-halo | Eps Ind | hyg-108526 | 11.81 | 一致 |
| kerbol | (不在 HYG) | kerbol | - | 母星是项目内虚构/嵌套系统 |
| l-cluster-factory | (不在 HYG) | l-cluster-factory | - | 母星是项目内虚构/嵌套系统 |
| l-cluster-dessanu | (不在 HYG) | l-cluster-dessanu | - | 母星是项目内虚构/嵌套系统 |
| l-cluster-drake | (不在 HYG) | l-cluster-drake | - | 母星是项目内虚构/嵌套系统 |
| l-cluster-gray | (不在 HYG) | l-cluster-gray | - | 母星是项目内虚构/嵌套系统 |
| l-cluster-forge | (不在 HYG) | l-cluster-forge | - | 母星是项目内虚构/嵌套系统 |
| l-cluster-rim | (不在 HYG) | l-cluster-rim | - | 母星是项目内虚构/嵌套系统 |
| hyg-101767 | Deneb | hyg-101767 | 1411.93 | 一致 |
| cybrex-alpha | (不在 HYG) | cybrex-alpha | - | 母星是项目内虚构/嵌套系统 |
| hyg-71456 | Alpha Centauri A | hyg-71456 | 4.32 | 一致 |
| hyg-30365 | Canopus | hyg-30365 | 309.15 | 一致 |
| hyg-98924 | Del Pav | hyg-98924 | 19.92 | 一致 |
| hyg-119135 | Guniibuu B | hyg-119135 | 19.52 | 一致 |
| hyg-75182 | Alkalurops | hyg-75182 | 113.13 | 一致 |
| hyg-114609 | 6Gam Psc | hyg-114609 | 137.97 | 一致 |
| hyg-95799 | Alsafi | hyg-95799 | 18.77 | 一致 |
| hyg-79640 | Yed Posterior | hyg-79640 | 106.45 | 一致 |
| canopus-dune-system | Canopus | hyg-30365 | 309.15 | 一致 |
| delta-pavonis-dune-system | Del Pav | hyg-98924 | 19.92 | 一致 |
| ophiuchi-dune-system | Guniibuu B | hyg-119135 | 19.52 | 一致 |
| alkaurops-dune-system | Alkalurops | hyg-75182 | 113.13 | 一致 |
| sigma-draconis-dune-system | 6Gam Psc | hyg-114609 | 137.97 | ID 名称与母星不符（γ Psc） |
| sigma-draconis-corrin-dune | Alsafi | hyg-95799 | 18.77 | 一致 |
| epsilon-alangue-dune-system | Yed Posterior | hyg-79640 | 106.45 | 一致 |
| tau-ceti-halo | Tau Ceti | hyg-8087 | 11.91 | 一致 |
| hyg-19799 | 40 Eridani A (Vulcan) | hyg-19799 | 16.26 | 一致 |
| gargantua | (不在 HYG) | gargantua | - | 母星是项目内虚构/嵌套系统 |
| hyg-19799 | 40 Eridani A (Vulcan) | hyg-19799 | 16.26 | 一致 |
| hyg-37173 | Procyon | hyg-37173 | 11.46 | 一致 |
| hyg-103879 | 61 Cygni A | hyg-103879 | 11.37 | 一致 |
| andoria-st-system | Procyon | hyg-37173 | 11.46 | 一致 |
| tellar-st-system | 61 Cygni A | hyg-103879 | 11.37 | 一致 |
| hyg-71456 | Alpha Centauri A | hyg-71456 | 4.32 | 一致 |
| hyg-72432 | 37Xi  Boo | hyg-72432 | 21.89 | 一致 |
| hyg-64720 | 61    Vir | hyg-64720 | 27.90 | 一致 |
| hyg-88327 | 70    Oph | hyg-88327 | 16.58 | 一致 |
| hyg-61748 | Porrima | hyg-61748 | 38.11 | 一致 |
| alpha-centauri-starfield | Alpha Centauri A | hyg-71456 | 4.32 | 一致 |
| cheyenne-starfield | 37Xi  Boo | hyg-72432 | 21.89 | 一致 |
| volii-starfield | 61    Vir | hyg-64720 | 27.90 | 一致 |
| narion-starfield | 70    Oph | hyg-88327 | 16.58 | 一致 |
| porrima-starfield | Porrima | hyg-61748 | 38.11 | 一致 |
| hyg-15293 | Zet1Ret | hyg-15293 | 39.16 | 一致 |
| hyg-15333 | Zet2Ret | hyg-15333 | 39.24 | 一致 |
| zeta-reticuli-a-alien-system | Zet1Ret | hyg-15293 | 39.16 | 一致 |
| zeta-reticuli-alien-system | Zet2Ret | hyg-15333 | 39.24 | 一致 |
| sol-system-40k | (不在 HYG) | sol | - | 母星是项目内虚构/嵌套系统 |
| hyg-69451 | Arcturus | hyg-69451 | 36.72 | 一致 |
| arcturus-me-system | Arcturus | hyg-69451 | 36.72 | 一致 |

注：`hyg-*` 名称与别名来自 `public/data/stars-hyg.json`；`sigma-draconis-dune-system` 实际挂的是双鱼座 γ（6 Gam Psc），ID 应以 `gamma-waiping` 命名。`cheyenne-starfield → Xi Boötis A`、`volii-starfield → 61 Virginis`、`narion-starfield → 70 Ophiuchi A` 属“游戏虚构系统强行映射到现实恒星”，需在数据中标注为社区映射，不能当官方坐标。

## 3. 分批明细

### 批次 A：星球大战

**本批覆盖**：星球大战；27 个作品-系统、168 个天体。**建议改动** 23 条，**新增/待确认** 30 条，**字段待复核** 0 行。

#### 星球大战

- 覆盖：27 系统 / 198 天体；身份已核 167。
- 建议改动（23）：
  - `tatoo-sw` · star_component：单恒星（1 个恒星点） → 双星：Tatoo I + Tatoo II（两个恒星分量，行星绕共同质心）（[来源](https://starwars.fandom.com/api.php?action=parse&page=Tatoo_system&format=json&prop=wikitext&section=0)）
  - `coruscant-sw` · semi_major_axis：0.9995 AU（默认排布值） → 1.38–1.68 AU（207–251 百万 km；建议取中值 1.53 AU）（[来源](https://starwars.fandom.com/api.php?action=parse&page=Coruscant_Prime&format=json&prop=wikitext&section=0)）
  - `tatooine-sw` · parent：tatoo-sw（单星） → Tatoo 双星质心（新增 barycenter，如 tatoo-barycenter-sw）；Tatooine 为第一行星（[来源](https://starwars.fandom.com/api.php?action=parse&page=Tatoo_system&format=json&prop=wikitext&section=0)）
  - `hoth-sw-world` · membership：仅 Hoth + Jhas（另有 4 颗未命名行星未建模） → 补 4 颗未命名行星（hoth-sw-system-unnamed-planet-1..4），Hoth 为第 6 行星（[来源](https://starwars.fandom.com/api.php?action=parse&page=Hoth_system&format=json&prop=wikitext&section=0)）
  - `jhas-sw` · parent：hoth-sw-system，a=2.3 AU（位于 Hoth 1.607 AU 之外） → 仍在 hoth-sw-system，但半长轴应小于 Hoth（Hoth 为第 6 行星，Jhas 属于内侧 5 颗之一）；次序待定（[来源](https://starwars.fandom.com/api.php?action=parse&page=Hoth_system&format=json&prop=wikitext&section=0)）
  - `endor-sw-system` · star_component：单恒星 → 双星：Endor I + Endor II（行星绕共同质心）（[来源](https://starwars.fandom.com/api.php?action=parse&page=Endor_system&format=json&prop=wikitext&section=0)）
  - `endor-sw-world` · membership：8 颗卫星（Forest Moon, Kef Bir, Korkar, Hual Maka, Sharls, Vix, Fentakka, Alprezar） → 补第 9 颗卫星 Gouuls；共 9 颗（[来源](https://starwars.fandom.com/api.php?action=parse&page=Endor_system&format=json&prop=wikitext&section=0)）
  - `naboo-sw` · membership：仅 Naboo + 4 颗卫星 → 补行星 Behpour（naboo 系统另一颗行星，轨道次序未定）（[来源](https://starwars.fandom.com/api.php?action=parse&page=Naboo_system&format=json&prop=wikitext&section=0)）
  - `mandalore-sw-world` · membership：Kalevala + Mandalore（卫星 Concordia、Mesumika） → 补行星 Shukut（mandalore 系统行星，位置在 Mandalore 之后）（[来源](https://starwars.fandom.com/api.php?action=parse&page=Mandalore_system&format=json&prop=wikitext&section=0)）
  - `yavin-sw-world` · membership：Yavin Prime + 26 颗卫星（无空间站） → 补空间站 Victory Station（类型 station，非天然天体）（[来源](https://starwars.fandom.com/api.php?action=parse&page=Yavin_system&format=json&prop=wikitext&section=0)）
  - `kessel-sw-world` · membership：Kessel + 3 颗卫星（无 Senna） → 补行星 Senna（系统页列出的第二颗行星）；Kessel 的 3 颗卫星保留（[来源](https://starwars.fandom.com/api.php?action=parse&page=Kessel_system&format=json&prop=wikitext&section=0)）
  - `maldo-kreis-sw` · membership：塔图星系行星，a=1.7 AU，e=0.02 → 塔图星系行星；长椭圆轨道（e 应显著大于 0.02）（[来源](https://starwars.fandom.com/api.php?action=parse&page=Tatoo_system&format=json&prop=wikitext&section=0)）
- 建议新增/待确认（30）：
  - `velsers-ring-sw`（asteroid，母体 `bespin-sw-system`）：Velser's Ring；r=250 km，a=3.00000 AU，P=1897.93 d，estimate
  - `cato-neimoidia-sw-world-unnamed-moon-1`（moon，母体 `cato-neimoidia-sw-world`）：Cato Neimoidia Unnamed Moon 1；r=350 km，a=0.00120000 AU，P=8.90960 d，estimate
  - `cato-neimoidia-sw-world-unnamed-moon-2`（moon，母体 `cato-neimoidia-sw-world`）：Cato Neimoidia Unnamed Moon 2；r=350 km，a=0.00240000 AU，P=25.2001 d，estimate
  - `gouuls-sw`（moon，母体 `endor-sw-world`）：Gouuls；r=1500 km，a=0.00805000 AU，P=41.2223 d，estimate
  - `endor-ii-sw`（star，母体 `endor-sw-system`）：Endor II；r=462320 km，a=0.0625000 AU，P=9.13120 d，estimate
  - `felucia-sw-world-unnamed-moon-1`（moon，母体 `felucia-sw-world`）：Felucia Unnamed Moon 1；r=350 km，a=0.000350000 AU，P=2.23282 d，estimate
  - `felucia-sw-world-unnamed-moon-2`（moon，母体 `felucia-sw-world`）：Felucia Unnamed Moon 2；r=350 km，a=0.000600000 AU，P=5.01163 d，estimate
  - `felucia-sw-world-unnamed-moon-3`（moon，母体 `felucia-sw-world`）：Felucia Unnamed Moon 3；r=350 km，a=0.000850000 AU，P=8.45046 d，estimate
  - `felucia-sw-world-unnamed-moon-4`（moon，母体 `felucia-sw-world`）：Felucia Unnamed Moon 4；r=350 km，a=0.00115000 AU，P=13.2984 d，estimate
  - `felucia-sw-world-unnamed-moon-5`（moon，母体 `felucia-sw-world`）：Felucia Unnamed Moon 5；r=350 km，a=0.00145000 AU，P=18.8280 d，estimate
- 待核实/冲突（1）：
  - `corellia-sw-world` · membership：Corellia（3 卫星）+ Selonia + Talus + Tralus（版本冲突）

**本批剩余待查**：字段待复核 0 行（多为代码引用参考书但本次未取得原文）；新增成员中 30 条需要补名称/轨道参数。下一批优先处理本批“冲突”条目与 Hill 不稳定的示意轨道。

### 批次 B：星际迷航 / 基地 / 星际之门

**本批覆盖**：星际迷航、基地、星际之门：亚特兰蒂斯；26 个作品-系统、55 个天体。**建议改动** 19 条，**新增/待确认** 36 条，**字段待复核** 0 行。

#### 星际迷航

- 覆盖：16 系统 / 72 天体；身份已核 40。
- 建议改动（16）：
  - `bajor-st` · alias：name 'Bajor (Star Trek: Deep Space Nine)'; no ordinal designation in name or aliases → add alias 'Bajor XI' (and zh '贝久十一号') so the 11th-planet slot in the roster is labelled（[来源](https://memory-alpha.fandom.com/wiki/Bajoran_system)）
  - `bajor-system-st` · host：synthetic host 'bajor-system-st' (name 'Bajor System (Star Trek)', spect G) → host star B'hava'el (G-type), 14 planets; use as the star name/label（[来源](https://memory-alpha.fandom.com/wiki/B%27hava%27el)）
  - `andoria-st-world` · membership：system contains only 2 bodies (gas giant + moon Andoria) → add Procyon V plus at least three other planets of the Procyon A system（[来源](https://memory-alpha.fandom.com/wiki/Andorian_system)）
  - `vulcan-startrek` · membership：single planet, no moon, 0.54 AU → binary planet with T'Khut (plus T'Khut's one moon), 40 Eridani A I, dwarf planet Delta Vega, and an outer asteroid belt（[来源](https://memory-alpha.fandom.com/wiki/Ni%27Var)）
  - `vulcan-startrek` · alias：name 'Vulcan (Star Trek · 40 Eridani A)' → add alias 'Ni'Var' (renamed by 3189) and '40 Eridani A II'（[来源](https://memory-alpha.fandom.com/wiki/Ni%27Var)）
  - `romulus-st` · membership：Romulus at 1.13 AU, first of two planets in the system; 2 unnamed moons → Romulus is the SECOND planet: add one inner planet inside 1.13 AU and at least one outer planet beyond Remus（[来源](https://memory-alpha.fandom.com/wiki/Romulus_system)）
  - `remus-st` · parent：planet at 1.24 AU, directly outside Romulus (1.13 AU), presented as the system's 2nd body → Remus is the THIRD planet: keep it outside Romulus but add the inner planet, and note Remus is tidally locked to the star（[来源](https://memory-alpha.fandom.com/wiki/Remus)）
  - `romulus-system-st` · star_component：single synthetic star, spect 'G' in the system record (note text says M primary + K companion) → binary: K-type dwarf primary (Romulus) + M-type companion; set spect to K and model two stars（[来源](https://memory-alpha.fandom.com/wiki/Romulus_(star))）
  - `khitomer-st-world` · host：single synthetic star, planet at the 0.75 AU default → trinary system: one unnamed primary plus at least two other stars; Khitomer is the only documented planet（[来源](https://memory-alpha.fandom.com/wiki/Khitomer_system)）
  - `organia-st-world` · host：single synthetic star, planet at the 0.75 AU default → binary system: Organia's sun + companion star; Organia is the only listed planet（[来源](https://memory-alpha.fandom.com/wiki/Organia_system)）
  - `galorndon-core-st-world` · membership：single planet, no satellites, single synthetic star → keep single star and single planet, add at least one unnamed moon（[来源](https://memory-alpha.fandom.com/wiki/Galorndon_Core)）
  - `hobus-st-world` · type：body 'Hobus Region' at 0.75 AU with r=6300 km, e=0.02, i=2 - modelled as a planet → system-level anchor (not a planet): Hobus is a binary star system; if a body is kept it should be type 'station'/marker with r=0, not a 6300 km world（[来源](https://memory-alpha.fandom.com/wiki/Hobus)）
- 建议新增/待确认（27）：
  - `procyon-ii-st`（planet，母体 `hyg-37173`）：Procyon II；r=5000 km，a=1.20000 AU，P=438.308 d，community
  - `procyon-iii-st`（planet，母体 `hyg-37173`）：Procyon III；r=5000 km，a=1.70000 AU，P=739.063 d，community
  - `procyon-iv-st`（planet，母体 `hyg-37173`）：Procyon IV；r=6000 km，a=2.10000 AU，P=1014.70 d，community
  - `procyon-v-st`（planet，母体 `hyg-37173`）：Procyon V；r=6300 km，a=2.50000 AU，P=1318.01 d，community
  - `bajor-moon-i-st`（moon，母体 `bajor-st`）：Bajor's first moon；r=500 km，a=0.00150000 AU，P=12.2433 d，community
  - `bajor-moon-ii-st`（moon，母体 `bajor-st`）：Bajor's second moon；r=500 km，a=0.00200000 AU，P=18.8498 d，community
  - `bajor-moon-iii-st`（moon，母体 `bajor-st`）：Bajor's third moon；r=500 km，a=0.00250000 AU，P=26.3434 d，community
  - `betazed-moon-a-st`（moon，母体 `betazed-st-world`）：Betazed Moon A；r=800 km，a=0.00200000 AU，P=19.8857 d，community
  - `betazed-moon-b-st`（moon，母体 `betazed-st-world`）：Betazed Moon B；r=600 km，a=0.00300000 AU，P=36.5324 d，community
  - `betazed-moon-c-st`（moon，母体 `betazed-st-world`）：Betazed Moon C；r=700 km，a=0.00450000 AU，P=67.1143 d，community
- 待核实/冲突（1）：
  - `andor-st` · alias：gas giant named 'Andor' (zh 安多尔), moon named 'Andoria'（版本冲突）

#### 基地

- 覆盖：8 系统 / 14 天体；身份已核 4。
- 建议新增/待确认（6）：
  - `konom-foundation-star`（star，母体 `konom-foundation-system-star`）：Konom primary (synthetic)；r=696340 km，a=0.00000 AU，P=0.00000 d，estimate
  - `konom-foundation-system-star`（star，母体 ``）：konom-foundation-system Star；r=696340 km，a=0.00000 AU，P=0.00000 d，estimate
  - `konom-foundation-world`（planet，母体 `konom-foundation-system-star`）：Konom；r=5900 km，a=0.950000 AU，P=338.208 d，estimate
  - `thespis-foundation-star`（star，母体 `thespis-foundation-system-star`）：Thespis primary (synthetic)；r=543000 km，a=0.00000 AU，P=0.00000 d，estimate
  - `thespis-foundation-system-star`（star，母体 ``）：thespis-foundation-system Star；r=696340 km，a=0.00000 AU，P=0.00000 d，estimate
  - `thespis-foundation-world`（planet，母体 `thespis-foundation-system-star`）：Thespis；r=5100 km，a=0.850000 AU，P=286.238 d，estimate
- 待核实/冲突（4）：
  - `trantor-foundation` · host：synthetic host 'trantor-system-foundation': G star at 1.05 AU
  - `terminus-foundation` · host：synthetic host: K star at 0.88 AU
  - `kalgan-foundation-world` · membership：own star system 'kalgan-foundation-system'; planet at 0.75 AU
  - `gaia-foundation-world` · membership：own system: single planet at 0.75 AU, r=6371 km

#### 星际之门：亚特兰蒂斯

- 覆盖：2 系统 / 5 天体；身份已核 2。
- 建议改动（3）：
  - `lantea-system-sg` · name：'Lantea System (Stargate Atlantis)' → 'Lantean system' (canon name); keep 'Lantea System' as an alias（[来源](https://stargate.fandom.com/wiki/Lantean_system)）
  - `lantea-sg` · membership：1 body (Lantea, a=1.12 AU), no moon, no other planets → 10 planets incl. Lantea's moon, Light Bugs' Planet, two gas giants (one co-orbital with a dwarf planet), plus asteroids（[来源](https://stargate.fandom.com/wiki/Lantean_system)）
  - `sateda-sg` · alias：name 'Sateda (Stargate Atlantis)' → add alias 'P3R-534'（[来源](https://stargate.fandom.com/wiki/Sateda)）
- 建议新增/待确认（3）：
  - `lantea-moon-sg`（moon，母体 `lantea-sg`）：Lantea's Moon；r=1000 km，a=0.00300000 AU，P=38.7660 d，estimate
  - `light-bugs-planet-sg`（planet，母体 `lantea-system-sg`）：Light Bugs' Planet；r=6000 km，a=1.60000 AU，P=739.228 d，estimate
  - `lantean-asteroid-belt-sg`（asteroid，母体 `lantea-system-sg`）：Lantean system asteroid belt；r=1 km，a=5.00000 AU，P=4083.70 d，estimate
- 待核实/冲突（2）：
  - `lantea-system-sg` · host：synthetic star with spect 'G'
  - `sateda-system-sg` · membership：own star system 'sateda-system-sg', K star, planet at 0.84 AU

**本批剩余待查**：字段待复核 0 行（多为代码引用参考书但本次未取得原文）；新增成员中 36 条需要补名称/轨道参数。下一批优先处理本批“冲突”条目与 Hill 不稳定的示意轨道。

### 批次 C：光环 / 沙丘 / 阿凡达

**本批覆盖**：光环、沙丘、阿凡达；15 个作品-系统、75 个天体。**建议改动** 11 条，**新增/待确认** 33 条，**字段待复核** 0 行。

#### 光环

- 覆盖：5 系统 / 38 天体；身份已核 30。
- 建议改动（4）：
  - `reach-halo` · period：1.201 → 1.068（[来源](https://www.halopedia.org/Reach)）
  - `tribute-halo` · parent：Tribute 0.75 AU（在 Reach 1.058 AU 内侧），但目录称其为第 3 行星、Reach 为第 2 行星 → Tribute 应在 Reach 外侧（a > 1.058 AU）；建议 Reach ≈1.06 AU、Tribute ≈1.6 AU（[来源](https://www.halopedia.org/api.php?action=parse&page=Reach&format=json&prop=wikitext&section=0)）
  - `harvest-halo` · membership：Epsilon Indi 系统仅有 Harvest 一颗行星 → 补 4 颗近轨行星（Epsilon Indi I–V 中除 Harvest 外的成员）；Harvest 的行星序号待定（[来源](https://www.halopedia.org/api.php?action=parse&page=Epsilon_Indi_system&format=json&prop=wikitext&section=0)）
  - `urs-system-halo` · star_component：单恒星（G 型） → 三合星：Urs + Fied + Joori；Sanghelios 绕主星 Urs（或系统质心，需按作品星图确定）（[来源](https://www.halopedia.org/Urs_system)）
- 建议新增/待确认（8）：
  - `epsilon-indi-i-halo`（planet，母体 `hyg-108526`）：Epsilon Indi I；r=3400 km，a=0.220000 AU，P=48.4346 d，estimate
  - `epsilon-indi-ii-halo`（planet，母体 `hyg-108526`）：Epsilon Indi II；r=3400 km，a=0.380000 AU，P=109.950 d，estimate
  - `epsilon-indi-iii-halo`（planet，母体 `hyg-108526`）：Epsilon Indi III；r=3400 km，a=0.550000 AU，P=191.454 d，estimate
  - `epsilon-indi-v-halo`（planet，母体 `hyg-108526`）：Epsilon Indi V；r=3400 km，a=1.00000 AU，P=469.377 d，estimate
  - `epsilon-eridani-i-halo`（planet，母体 `hyg-16496`）：Epsilon Eridani I；r=3400 km，a=0.550000 AU，P=175.310 d，estimate
  - `epsilon-eridani-iv-halo`（planet，母体 `hyg-16496`）：Epsilon Eridani IV；r=3400 km，a=1.65000 AU，P=910.938 d，estimate
  - `fied-halo`（star，母体 `urs-system-halo`）：Fied；r=469000 km，a=7.45300 AU，P=11966.0 d，estimate
  - `joori-halo`（star，母体 `urs-system-halo`）：Joori；r=314000 km，a=29.1970 AU，P=78944.0 d，estimate
- 待核实/冲突（6）：
  - `circumstance-halo` · semi_major_axis：1.3（版本冲突）
  - `beta-gabriel-halo` · semi_major_axis：1.85（版本冲突）
  - `tantalus-halo` · semi_major_axis：2.4（版本冲突）
  - `suban-halo` · orbit_order_and_radius：Suban a=0.0020 AU r=1700 km；Qikost a=0.0040 AU r=1700 km（同半径）
  - `sigma-octanus-halo` · star_component：单颗恒星（landmark 中心）（版本冲突）
  - `sigma-octanus-iv-halo` · star_component：单恒星（代码注释却称“双星系统”）

#### 沙丘

- 覆盖：8 系统 / 27 天体；身份已核 13。
- 建议改动（4）：
  - `ix-dune-world` · parent：hyg-75182（Alkalurops），仅有 Ix 一颗行星，a=0.75 AU → 保留母星；补 Ix I–VIII 共 8 颗内侧行星，Ix 排第 9（a 应显著大于 0.75 AU）（[来源](https://dune.fandom.com/api.php?action=parse&page=Ix&format=json&prop=wikitext&section=0)）
  - `salusa-dune-world` · membership：Gamma Waiping 系统仅有 Salusa Secundus，a=8 AU → 补 2 颗内侧未命名行星，Salusa 排第 3（[来源](https://dune.fandom.com/api.php?action=parse&page=Salusa_Secundus&format=json&prop=wikitext&section=0)）
  - `sigma-draconis-dune-system` · name：系统 ID sigma-draconis-dune-system，但 realHost 是 hyg-114609（Gamma Piscium，6 Gam Psc） → 改为 gamma-waiping-dune-system 或 gamma-piscium-dune-system；保留旧 ID 作为 alias（[来源](https://dune.fandom.com/wiki/Stars#Gamma_Waiping)）
  - `poritrin-dune` · membership：仅有 Poritrin，a=9 AU → 补 2 颗内侧未命名行星，Poritrin 排第 3（[来源](https://dune.fandom.com/api.php?action=parse&page=Poritrin&format=json&prop=wikitext&section=0)）
- 建议新增/待确认（13）：
  - `gamma-waiping-i-dune`（planet，母体 `hyg-114609`）：Gamma Waiping I；r=3400 km，a=2.00000 AU，P=843.525 d，原著序号反推（Terminology p.341：Salusa 为 Gamma Waiping 第三行星）
  - `gamma-waiping-ii-dune`（planet，母体 `hyg-114609`）：Gamma Waiping II；r=3400 km，a=4.50000 AU，P=2846.90 d，原著序号反推（Terminology p.341：Salusa 为 Gamma Waiping 第三行星）
  - `ix-dune-world-i`（planet，母体 `hyg-75182`）：Ix I；r=3400 km，a=0.0850000 AU，P=7.65002 d，原著序号反推（Dune Messiah：Ix 得名于“第九行星”）
  - `ix-dune-world-ii`（planet，母体 `hyg-75182`）：Ix II；r=3400 km，a=0.115000 AU，P=12.0387 d，原著序号反推（Dune Messiah：Ix 得名于“第九行星”）
  - `ix-dune-world-iii`（planet，母体 `hyg-75182`）：Ix III；r=3400 km，a=0.155000 AU，P=18.8379 d，原著序号反推（Dune Messiah：Ix 得名于“第九行星”）
  - `ix-dune-world-iv`（planet，母体 `hyg-75182`）：Ix IV；r=3400 km，a=0.210000 AU，P=29.7073 d，原著序号反推（Dune Messiah：Ix 得名于“第九行星”）
  - `ix-dune-world-v`（planet，母体 `hyg-75182`）：Ix V；r=3400 km，a=0.285000 AU，P=46.9680 d，原著序号反推（Dune Messiah：Ix 得名于“第九行星”）
  - `ix-dune-world-vi`（planet，母体 `hyg-75182`）：Ix VI；r=3400 km，a=0.380000 AU，P=72.3119 d，原著序号反推（Dune Messiah：Ix 得名于“第九行星”）
  - `ix-dune-world-vii`（planet，母体 `hyg-75182`）：Ix VII；r=3400 km，a=0.500000 AU，P=109.141 d，原著序号反推（Dune Messiah：Ix 得名于“第九行星”）
  - `ix-dune-world-viii`（planet，母体 `hyg-75182`）：Ix VIII；r=3400 km，a=0.630000 AU，P=154.364 d，原著序号反推（Dune Messiah：Ix 得名于“第九行星”）
- 待核实/冲突（4）：
  - `giedi-prime-dune-world` · membership：目录未编号，单行星 0.75 AU
  - `ix-dune-world` · membership：单行星 0.75 AU（版本冲突）
  - `ix-dune-world` · semi_major_axis：0.75（版本冲突）
  - `corrin-dune` · body_status：作为 Sigma Draconis 的行星，a=0.64 AU

#### 阿凡达

- 覆盖：2 系统 / 43 天体；身份已核 31。
- 建议改动（3）：
  - `dante-avatar` · canon_provenance：作为既定卫星，描述其潮汐火山 → 标注为 2009 年游戏数据挖掘内容（非电影正典，是否正典未定）（[来源](https://james-camerons-avatar.fandom.com/wiki/Dante)）
  - `polyphemus-avatar` · membership：Polyphemus 在 fictionCatalog 中缺失（仅存在于 exoplanets.ts 旧种子）；其卫星 Dante/Hades/Cassandra/Chaos 挂在它下面 → 把 Polyphemus 纳入 AC A 系统成员表（第 4 行星），并补足 14 颗卫星中缺失的 9 颗未命名卫星（[来源](https://james-camerons-avatar.fandom.com/wiki/Polyphemus)）
  - `pandora-avatar` · membership：Pandora 只在旧版 exoplanets.ts，未列入 AC A 的 worlds → 把 Pandora 明确列为 Polyphemus 的卫星（第几颗待定），并保留现有 ID（[来源](https://www.avatar.com/pandorapedia/pandora)）
- 建议新增/待确认（12）：
  - `proxima-gas-giant-avatar`（planet，母体 `hyg-70666`）：Proxima Unidentified Gas Giant；r=48000 km，a=0.0750000 AU，P=15.1740 d，estimate
  - `proxima-rocky-1-avatar`（planet，母体 `hyg-70666`）：Proxima Unidentified Rocky Planet 1；r=5900 km，a=0.100000 AU，P=23.3619 d，estimate
  - `proxima-rocky-2-avatar`（planet，母体 `hyg-70666`）：Proxima Unidentified Rocky Planet 2；r=6400 km，a=0.140000 AU，P=38.6991 d，estimate
  - `polyphemus-unnamed-moon-1-avatar`（moon，母体 `polyphemus-avatar`）：Polyphemus Unnamed Moon 1；r=260 km，a=0.00185000 AU，P=4.04959 d，estimate
  - `polyphemus-unnamed-moon-2-avatar`（moon，母体 `polyphemus-avatar`）：Polyphemus Unnamed Moon 2；r=420 km，a=0.00390000 AU，P=12.3951 d，estimate
  - `polyphemus-unnamed-moon-3-avatar`（moon，母体 `polyphemus-avatar`）：Polyphemus Unnamed Moon 3；r=2400 km，a=0.00500000 AU，P=17.9932 d，estimate
  - `polyphemus-unnamed-moon-4-avatar`（moon，母体 `polyphemus-avatar`）：Polyphemus Unnamed Moon 4；r=150 km，a=0.00600000 AU，P=23.6527 d，estimate
  - `polyphemus-unnamed-moon-5-avatar`（moon，母体 `polyphemus-avatar`）：Polyphemus Unnamed Moon 5；r=310 km，a=0.00820000 AU，P=37.7898 d，estimate
  - `polyphemus-unnamed-moon-6-avatar`（moon，母体 `polyphemus-avatar`）：Polyphemus Unnamed Moon 6；r=210 km，a=0.00930000 AU，P=45.6434 d，estimate
  - `polyphemus-unnamed-moon-7-avatar`（moon，母体 `polyphemus-avatar`）：Polyphemus Unnamed Moon 7；r=180 km，a=0.0100000 AU，P=50.8924 d，estimate
- 待核实/冲突（5）：
  - `poly-l4-avatar` · classification：Polyphemus 轨道上的独立小天体（parent=hyg-71456, a=1.12 AU）
  - `alpha-centauri-b-avatar` · roster_provenance：Vulcan…Poseidon 八行星作为 ACB 星表成员（版本冲突）
  - `proxima-avatar` · memberCount：0（版本冲突）
  - `proxima-avatar` · membership：系统存在但 0 个成员（worlds 为空）
  - `polyphemus-avatar` · radius：24622 km（≈海王星；代码按“接近海王星”的解释）（版本冲突）

**本批剩余待查**：字段待复核 0 行（多为代码引用参考书但本次未取得原文）；新增成员中 33 条需要补名称/轨道参数。下一批优先处理本批“冲突”条目与 Hill 不稳定的示意轨道。

### 批次 D：异形 / 苍穹浩瀚 / 质量效应

**本批覆盖**：异形、苍穹浩瀚、质量效应；15 个作品-系统、104 个天体。**建议改动** 4 条，**新增/待确认** 14 条，**字段待复核** 0 行。

#### 异形

- 覆盖：2 系统 / 12 天体；身份已核 9。
- 建议新增/待确认（3）：
  - `kg-348-alien-unnamed-moon-1`（moon，母体 `kg-348-alien`）：KG-348 Unnamed Moon 1；r=350 km，a=0.00129586 AU，P=0.551511 d，estimate
  - `kg-348-alien-unnamed-moon-2`（moon，母体 `kg-348-alien`）：KG-348 Unnamed Moon 2；r=350 km，a=0.00204358 AU，P=1.09221 d，estimate
  - `calpamos-ring`（ring，母体 `calpamos-alien`）：Calpamos Ring System；r=0 km，a=0.000667580 AU，P=0.372660 d，estimate
- 待核实/冲突（3）：
  - `hyg-15293` · system topology (binary pair split)：ζ¹ 与 ζ² 作为两个互不相关的系统，无质心/伴星关系（版本冲突）
  - `lv426-alien` · radius：600（版本冲突）
  - `sevastopol-alien` · semi_major_axis：0.0005481

#### 苍穹浩瀚

- 覆盖：4 系统 / 51 天体；身份已核 44。
- 建议改动（1）：
  - `laconia-expanse-world` · semi_major_axis：2.126 → 1.96（[来源](https://expanse.fandom.com/wiki/Laconia_system)）
- 建议新增/待确认（7）：
  - `gewitter-base-expanse`（station，母体 `bara-gaon-expanse-world`）：Gewitter Base；r=10 km，a=0.0000511055 AU，P=0.0769952 d，estimate
  - `bara-gaon-habitable-3-expanse`（planet，母体 `bara-gaon-expanse-system`）：Bara Gaon Habitable Planet (unnamed third)；r=6371 km，a=1.05000 AU，P=392.991 d，estimate
  - `bara-gaon-asteroid-belt`（ring，母体 `bara-gaon-expanse-system`）：Bara Gaon Asteroid Belt；r=0 km，a=5.00000 AU，P=4083.70 d，estimate
  - `draper-station-expanse`（station，母体 `big-brother-moon-expanse`）：Draper Station；r=5 km，a=0.0000120323 AU，P=0.0915505 d，estimate
  - `laconia-transfer-station-expanse`（station，母体 `laconia-giant-expanse`）：Laconia Transfer Station；r=10 km，a=0.000560800 AU，P=0.157011 d，estimate
  - `laconia-giant-ice-moon-1-expanse`（moon，母体 `laconia-giant-expanse`）：Laconia Ice Moon (Scientific Outpost)；r=350 km，a=0.00142534 AU，P=0.636202 d，estimate
  - `laconia-dwarf-planet-expanse`（planet，母体 `laconia-expanse-system`）：Laconia Dwarf Planet (Art Project)；r=470 km，a=31.2000 AU，P=63654.7 d，estimate
- 待核实/冲突（1）：
  - `freehold-expanse-world` · radiusKm / surfaceGravityG：r=3200 km, 0.5 g（隐含密度 5,480 kg/m³）（版本冲突）

#### 质量效应

- 覆盖：9 系统 / 55 天体；身份已核 45。
- 建议改动（3）：
  - `hyg-69451` · mass：2 → 1.1（[来源](https://masseffect.fandom.com/wiki/Arcturus)）
  - `themis-me-world` · period：4.63 → 6.24（[来源](https://masseffect.fandom.com/wiki/Themis)）
  - `mass-effect-lucen` · type / category：planet（r=556 km，a=3.4 AU） → asteroid（[来源](https://masseffect.fandom.com/wiki/Parnitha)）
- 建议新增/待确认（4）：
  - `arcturus-station-me`（station，母体 `hyg-69451`）：Arcturus Station；r=3 km，a=3.50000 AU，P=1691.10 d，game
  - `parnitha-asteroid-belt`（ring，母体 `parnitha-me`）：Parnitha Asteroid Belt；r=0 km，a=3.40000 AU，P=2261.50 d，game
  - `rannoch-moon-1-me`（moon，母体 `rannoch-me-world`）：Rannoch's Moon；r=350 km，a=0.000185140 AU，P=0.595910 d，estimate
  - `trebia-mass-relay`（station，母体 `trebia-me`）：Trebia Mass Relay；r=1 km，a=8.70073 AU，P=9121.50 d，estimate
- 待核实/冲突（4）：
  - `tuchanka-me-world` · period：9.358（版本冲突）
  - `mass-effect-nanus` · orbit.aAU / orbit.periodYears：a=0.0025 AU (≈374,000 km), P=0.04791 yr (17.5 d)
  - `trebia-me` · moon count：2（Menae, Nanus）（版本冲突）
  - `mass-effect-markland` · orbit.aAU（由 109 天反推）：0.03662

**本批剩余待查**：字段待复核 0 行（多为代码引用参考书但本次未取得原文）；新增成员中 14 条需要补名称/轨道参数。下一批优先处理本批“冲突”条目与 Hill 不稳定的示意轨道。

### 批次 E：星空 / 星际公民 / EVE

**本批覆盖**：星空、星际公民、EVE Online；16 个作品-系统、454 个天体。**建议改动** 2 条，**新增/待确认** 7 条，**字段待复核** 0 行。

#### 星空

- 覆盖：5 系统 / 96 天体；身份已核 94。
- 建议新增/待确认（2）：
  - `starstation-re-939`（station，母体 `voss-starfield`）：Starstation RE-939；r=1 km，a=0.0000252805 AU，P=0.102267 d，estimate
  - `the-eye`（station，母体 `jemison-starfield`）：The Eye；r=1 km，a=0.00300000 AU，P=39.9810 d，estimate

#### 星际公民

- 覆盖：3 系统 / 41 天体；身份已核 36。
- 建议新增/待确认（5）：
  - `ruin-station`（station，母体 `terminus-sc`）：Ruin Station；r=1 km，a=0.0000436169 AU，P=0.102270 d，game
  - `everus-harbor`（station，母体 `hurston-sc`）：Everus Harbor；r=1 km，a=0.00000975990 AU，P=0.103333 d，game
  - `aaron-halo`（asteroid，母体 `stanton-sc`）：Aaron Halo；r=1 km，a=1.77313 AU，P=862.380 d，game
  - `ins-reilly`（station，母体 `gen-sc`）：INS Reilly；r=1 km，a=0.0000872339 AU，P=0.102273 d，community
  - `marisol-belt`（asteroid，母体 `terra-sc`）：Marisol Belt；r=1 km，a=3.00000 AU，P=1897.89 d，official
- 待核实/冲突（5）：
  - `hurston-sc` · radius：1000 km（版本冲突）
  - `hurston-sc` · period：0.6495 y (Kepler-derived from a=0.75 AU)（版本冲突）
  - `microtech-sc` · period：3.718 y (Kepler-derived from a=2.40 AU)（版本冲突）
  - `pike-sc` · semi_major_axis：0.72 AU (P=0.611 y = 223 d)（版本冲突）
  - `terra-sc` · game_version：presented like an in-game system（版本冲突）

#### EVE Online

- 覆盖：8 系统 / 324 天体；身份已核 324。
- 建议改动（2）：
  - `pator-eve-system` · mass：0.014 (median Kepler mass from planets) → ~0.75-0.8 (K3 V) or derive from SDE luminosity/spectral class; do not use Kepler fit（[来源](https://sde.evetech.net/tranquility/latest/mapStars/40161831.json)）
  - `new-caldari-eve-system` · mass：0.013 (median Kepler mass from planets) → ~0.9-1.0 (G1 V) or use luminosity; do not use Kepler fit（[来源](https://sde.evetech.net/tranquility/latest/mapStars/40009252.json)）
- 待核实/冲突（1）：
  - `` · license：MPL-2.0 repo, no CCP/Fenris notice in the SDE-derived table（版本冲突）

**本批剩余待查**：字段待复核 0 行（多为代码引用参考书但本次未取得原文）；新增成员中 7 条需要补名称/轨道参数。下一批优先处理本批“冲突”条目与 Hill 不稳定的示意轨道。

### 批次 F：动画与游戏 / 旧版独立天体

**本批覆盖**：奥特曼、崩坏：星穹铁道、明日方舟：终末地、来自星尘、鸣潮、绝区零、星际拓荒、星际穿越、三体、挽救计划、群星、坎巴拉太空计划；30 个作品-系统、76 个天体。**建议改动** 3 条，**新增/待确认** 8 条，**字段待复核** 0 行。

#### 奥特曼

- 覆盖：4 系统 / 5 天体；身份已核 2。
- 建议改动（1）：
  - `land-of-light` · system.sky[2] (distanceLy)：1604 → 1350（[来源](https://en.wikipedia.org/wiki/Messier_78)）
- 建议新增/待确认（1）：
  - `land-of-light-space-prison`（moon，母体 `land-of-light`）：Space Prison；r=350 km，a=0.000766932 AU，P=0.577890 d，estimate（wiki 只证明光之国有一颗人造卫星用作宇宙牢狱；半径、轨道半长轴、离心率、倾角均为星图示意值，周期由母星 60 M⊕ 用开普勒第三定律反推，与 a 自洽）
- 待核实/冲突（5）：
  - `m78-ultra-system` · host object type：invented star 'Nebula M78 Ultra Star' placed at the centre of M78（版本冲突）
  - `land-of-light` · radius：24942（版本冲突）
  - `l77-ultra-world` · system.sky (RA, Dec, distance)：[153°, 14°, 530 ly]
  - `u40-ultra-world` · system.sky (RA, Dec, distance)：hash-derived fictional sky, 50–1250 ly（版本冲突）
  - `o50-ultra-world` · system.sky (RA, Dec, distance)：hash-derived fictional sky, 50–1250 ly

#### 崩坏：星穹铁道

- 覆盖：8 系统 / 11 天体；身份已核 8。
- 建议新增/待确认（3）：
  - `jarilo-vi-moon-1`（moon，母体 `jarilo-vi-hsr`）：Jarilo-VI's natural satellite；r=1737 km，a=0.00256960 AU，P=27.4512 d，estimate
  - `jarilo-asteroid-belt`（ring，母体 `jarilo-system-hsr`）：Jarilo-VI asteroid belt；r=1 km，a=1.10000 AU，P=421.393 d，estimate
  - `penacony-alderson-disks`（ring，母体 `penacony-hsr`）：Penacony Alderson disks；r=1 km，a=0.000161830 AU，P=0.433861 d，estimate
- 待核实/冲突（4）：
  - `penacony-hsr` · category / radiusKm：planet, 6371 km（版本冲突）
  - `pier-point-hsr` · category / parent：planet of radius 6300 km orbiting the star 'Pier Point'（版本冲突）
  - `talia-hsr` · system identity：system 'Talia' containing planet Talia（版本冲突）
  - `sigonia-iv-hsr` · system identity：system 'Sigonia' with Sigonia-IV as its only planet（版本冲突）

#### 明日方舟：终末地

- 覆盖：1 系统 / 5 天体；身份已核 2。
- 建议新增/待确认（3）：
  - `talos-unnamed-moon-1-endfield`（moon，母体 `talos-giant-endfield`）：Talos Unnamed Moon 1；r=640 km，a=0.00140000 AU，P=0.619270 d，estimate
  - `talos-unnamed-moon-2-endfield`（moon，母体 `talos-giant-endfield`）：Talos Unnamed Moon 2；r=410 km，a=0.00320000 AU，P=2.14000 d，estimate
  - `talos-unnamed-moon-3-endfield`（moon，母体 `talos-giant-endfield`）：Talos Unnamed Moon 3；r=1850 km，a=0.00570000 AU，P=5.08745 d，estimate

#### 来自星尘

- 覆盖：1 系统 / 1 天体；身份已核 0。
- 本批未取得可引用的新证据；仅完成清单与内部一致性检查，字段级核验仍为待查。

#### 鸣潮

- 覆盖：1 系统 / 1 天体；身份已核 1。

#### 绝区零

- 覆盖：1 系统 / 1 天体；身份已核 1。
- 待核实/冲突（1）：
  - `new-eridu-world-zzz` · system identity / body type：star system 'New Eridu' with one Earth-sized 'World of New Eridu'（版本冲突）

#### 星际拓荒

- 覆盖：1 系统 / 21 天体；身份已核 20。
- 建议新增/待确认（1）：
  - `eye-signal-blocker-ow`（station，母体 `eye-of-universe-ow`）：Eye signal blocker；r=0 km，a=4.34500e-8 AU，P=0.0612800 d，estimate
- 待核实/冲突（2）：
  - `quantum-moon-ow` · parent / orbit model：fixed at 0.8 km from the Eye of the Universe, parent = eye-of-universe-ow（版本冲突）
  - `stranger-ow` · body type / orbit：planet-like body at 28 km from the Sun, i=12°, fixed（版本冲突）

#### 星际穿越

- 覆盖：1 系统 / 3 天体；身份已核 3。
- 待核实/冲突（3）：
  - `miller-planet` · period：0.004654（版本冲突）
  - `mann-planet` · period：0.1232（版本冲突）
  - `edmunds-planet` · period：0.3012（版本冲突）

#### 三体

- 覆盖：1 系统 / 1 天体；身份已核 1。
- 待核实/冲突（2）：
  - `trisolaris` · star_component / host：hyg-71456 = Alpha Centauri A only（版本冲突）
  - `trisolaris` · orbit model (aAU, e, periodYears, iDeg)：1.18 AU, e=0.34, P=1.24 y, i=12.5°（版本冲突）

#### 挽救计划

- 覆盖：2 系统 / 2 天体；身份已核 2。
- 建议改动（1）：
  - `erid-hailmary` · period：0.1215 → 0.1159（[来源](https://projecthailmary.fandom.com/wiki/Erid)）
- 待核实/冲突（1）：
  - `adrian-hailmary` · alias / real-planet status：aliases include 'Tau Ceti e' (presented as the real designation)（版本冲突）

#### 群星

- 覆盖：8 系统 / 17 天体；身份已核 10。
- 建议改动（1）：
  - `deneb-inferno` · system.distLy (Deneb)：1411.93 → 2029（[来源](https://en.wikipedia.org/wiki/Deneb)）
- 待核实/冲突（1）：
  - `l-cluster-factory` · system identity：six separate star systems (l-cluster-factory/dessanu/drake/gray/forge/rim), each with invented planets（版本冲突）

#### 坎巴拉太空计划

- 覆盖：1 系统 / 16 天体；身份已核 16。

**本批剩余待查**：未取得新证据的作品：来自星尘；字段待复核 0 行（多为代码引用参考书但本次未取得原文）；新增成员中 8 条需要补名称/轨道参数。下一批优先处理本批“冲突”条目与 Hill 不稳定的示意轨道。

### 批次 G：战锤 40K（提案新增，尚未进入运行时）

**本批覆盖（提案）**：8 个恒星系、37 个天体。这些 ID 不在当前 949 个运行时天体内；要落入代码需新增 `FICTION_WORKS` 条目并跑 typecheck/build。

- **sol-system-40k**（Sol System / 太阳系（泰拉星系））：恒星 Sol（G2V）；行星 9，卫星/其他 14。人类的母星系与帝国首都所在。40k 设定把真实太阳系的天体直接沿用：Terra=地球、Luna=月球、Mars=火星、Jupiter=木星、Saturn=土星。来源明确"共有八颗主行星"，并逐一列出水星到海王星及谷神星的 40k 面貌。
  - `mercury-40k` Mercury（水星）：terrestrial，a=0.387 AU，r=2440 km，P=87.97 d，basis=estimate
  - `venus-40k` Venus（金星）：terrestrial，a=0.723 AU，r=6052 km，P=224.7 d，basis=estimate
  - `terra-40k` Terra（泰拉（地球））：terrestrial，a=1 AU，r=6371 km，P=365.25 d，basis=community
  - `mars-40k` Mars（火星）：terrestrial，a=1.524 AU，r=3390 km，P=686.98 d，basis=community
  - `ceres-40k` Ceres（谷神星）：dwarf，a=2.77 AU，r=473 km，P=1680 d，basis=estimate
  - `jupiter-40k` Jupiter（木星）：gas giant，a=5.203 AU，r=69911 km，P=4332.6 d，basis=community
  - `saturn-40k` Saturn（土星）：gas giant，a=9.537 AU，r=58232 km，P=10759 d，basis=community
  - `uranus-40k` Uranus（天王星）：gas giant，a=19.191 AU，r=25362 km，P=30687 d，basis=community
  - `neptune-40k` Neptune（海王星）：gas giant，a=30.07 AU，r=24622 km，P=60190 d，basis=community
- **cadian-system-40k**（Cadian System / 卡迪安星系）：恒星 Cadian Star (unnamed)（F8V）；行星 1，卫星/其他 0。"卡迪安之门"所在星系，帝国最重要的要塞世界卡迪安为其第四颗行星。来源只点名卡迪安与冰卫星 Klaisus，并说明星系内还有其他世界但没有命名；星图因此只收录已具名成员。999.M41 卡迪安被黑石要塞"永恒意志"撞击后毁于亚空间。
  - `cadia-40k` Cadia（卡迪安）：terrestrial，a=1.32 AU，r=7135 km，P=506 d，basis=community
- **fenris-system-40k**（Fenris System / 芬里斯星系）：恒星 Wolf’s Eye（K5V）；行星 2，卫星/其他 1。太空野狼的家园星系，核心是被称为 "Wolf’s Eye" 的 K 型恒星。Fenris 沿高偏心轨道公转，一个"芬里斯大年"约两个地球年；星系内另有 Midgardia 等世界。
  - `fenris-40k` Fenris（芬里斯）：terrestrial，a=1.41 AU，r=7710 km，P=731 d，basis=community
  - `midgardia-40k` Midgardia（米德加迪亚）：terrestrial，a=2.2 AU，r=6000 km，P=1425 d，basis=community
- **baal-system-40k**（Baal System / 巴尔星系）：恒星 Baal's Star (unnamed)（A5V）；行星 1，卫星/其他 2。圣血天使的家园星系。Baal 是荒漠死亡世界，轨道半径 3.4 AU，两颗卫星 Baal Prime 与 Baal Secundus 曾是天堂、现为蛮荒世界。整个子星系有异常的本底电离辐射。
  - `baal-40k` Baal（巴尔）：terrestrial，a=3.4 AU，r=4400 km，P=1544 d，basis=community
- **macragge-system-40k**（Macragge System / 马库拉格星系）：恒星 Macragge's Star (unnamed)（F5V）；行星 3，卫星/其他 0。极限战士母星马库拉格所在的星系，属奥特拉玛。来源另点名星系内的圣祠世界 Laphis 与边缘的带环世界 Circe。注意 Talasa Prime 属"Talasa 星系"，不是马库拉格的卫星。
  - `macragge-40k` Macragge（马库拉格）：terrestrial，a=2.01 AU，r=6371 km，P=879 d，basis=community
  - `laphis-40k` Laphis（拉菲斯）：terrestrial，a=1.6 AU，r=5800 km，P=625 d，basis=community
  - `circe-40k` Circe（喀耳刻）：gas giant，a=12 AU，r=15000 km，P=12830 d，basis=community
- **armageddon-system-40k**（Armageddon System / 阿米吉多顿星系）：恒星 Armageddon's Star (unnamed)（F8V）；行星 1，卫星/其他 0。工业蜂巢世界阿米吉多顿为该星系第四颗行星（共十颗）。重要更正：Armageddon Prime 与 Armageddon Secundus 是同一块主大陆的西、东两半，由赤道丛林分隔，不是两颗行星，也不是卫星。前身是乌兰诺（Ullanor）。
  - `armageddon-40k` Armageddon（阿米吉多顿）：terrestrial，a=1.5 AU，r=6371 km，P=626 d，basis=community
- **prospero-system-40k**（Forzare System / 福尔扎雷星系（普罗斯佩罗））：恒星 Forzare's Star (unnamed)（G2V）；行星 1，卫星/其他 0。千子军团母星普罗斯佩罗所在的星系，40k 资料称 Forzare System。004.M31 太空野狼的"惩戒远征"焚毁了普罗斯佩罗与首都 Tizca，此后为死寂/禁忌世界，现由千子重新拓殖。
  - `prospero-40k` Prospero（普罗斯佩罗）：terrestrial，a=1.2 AU，r=5000 km，P=480 d，basis=community
- **nostramo-system-40k**（Nostramo System / 诺斯特拉莫星系）：恒星 Nostramo's dying star (unnamed)（M0V）；行星 1，卫星/其他 1。午夜领主母星诺斯特拉莫所在星系（Ultima Segmentum / Extremis，靠近 Ghoul Stars）。诺斯特拉莫是永夜蜂巢世界，绕一颗"缓慢死亡的恒星"运行；M31 初期被康拉德·库尔兹用舰队轨道轰炸击碎核心，仅存碎片与要塞卫星 Tenebror。
  - `nostramo-40k` Nostramo（诺斯特拉莫）：terrestrial，a=0.3 AU，r=6400 km，P=81 d，basis=community

**本批剩余待查**：40K 的物理数值多为模型估计（官方只给行星序号/环境），需要逐条保留 `basis=estimate`；Cadia/Nostramo 等被摧毁的世界是否按“摧毁前”时间切片显示，需维护者决定。

## 4. “来源确认的事实”与“星图模拟估值”分列

### 4.1 来源确认的事实

- 异形：kg-348-alien — semi_major_axis = 6.2（游戏数据，[Lead: "KG-348 was located 6.2 astronomical units from the heart of the system" (ref: Alien: Isolation)](https://avp.fandom.com/wiki/KG-348)）
- 苍穹浩瀚：ilus-expanse — system roster (planets) = 6（官方，[Infobox planets=6 (Ilus I - VI)；引《Cibola Burn》原文："It had five rocky inner planets, one massive gas giant"](https://expanse.fandom.com/wiki/Ilus_system)）
- 苍穹浩瀚：laconia-station-expanse — orbit.parentId = laconia-expanse-world（官方，[Infobox location = "Orbit over Laconia"；正文："An orbital construction platform ... orbiting structures"](https://expanse.fandom.com/wiki/Laconia_Station)）
- 苍穹浩瀚：laconia-expanse-system — planet roster = 9 planets（官方，[Infobox planets=9 (ref TW ch.44)；§Orbiting bodies 列出 9 项](https://expanse.fandom.com/wiki/Laconia_system)）
- 苍穹浩瀚：freehold-large-moon-expanse — massEarth（相对母星质量比） = 1/3 of Freehold mass（官方，[§Features: "a larger moon that's roughly a third of the planet's mass, large enough to have a thin atmosphere"](https://expanse.fandom.com/wiki/Freehold)）
- 苍穹浩瀚：freehold-small-moon-a-expanse — orbit.parentId = freehold-large-moon-expanse（官方，[Infobox moon(s) = "3 (1 large + 2 small orbiting)"；§Features: "two smaller moons orbiting a larger moon"](https://expanse.fandom.com/wiki/Freehold)）
- 苍穹浩瀚：bara-gaon-complex-expanse — orbit.parentId = bara-gaon-expanse-world（官方，["The Bara Gaon Complex, a massive construct of shipyards and low-gravity production facilities, orbits the planet."](https://expanse.fandom.com/wiki/Bara_Gaon_5)）
- 苍穹浩瀚：bara-gaon-giant-expanse — moon roster = 2（官方，[§History 引 TW ch.8: "bases on two moons of the system's sole gas giant"；§Composition: Gas Giant → Moon, Moon](https://expanse.fandom.com/wiki/Bara_Gaon_system)）
- 苍穹浩瀚：freehold-expanse-system — planet roster = 5（官方，[Infobox planets=5；§Composition 列 1–5，含 "Gas giant #1 called Big Brother"](https://expanse.fandom.com/wiki/Freehold_system)）
- 质量效应：palaven-me — orbit.aAU / orbit.periodYears = a=1.15 AU, P=1.2 yr（游戏数据，[PlanetDetails: orbitaldistance = 1.15, orbitalperiod = 1.2, orbit = third](https://masseffect.fandom.com/wiki/Palaven)）
- 质量效应：palaven-me — radiusKm / surfaceGravityG = r=8990 km, 1.14 g（游戏数据，[PlanetDetails: radius = 8990, surfacegrav = 1.14, atmpressure = 1.1, daylength = 28.3 h](https://masseffect.fandom.com/wiki/Palaven)）
- 质量效应：thessia-me — orbit.aAU / periodYears / radiusKm / surfaceGravityG = 同上（游戏数据，[PlanetDetails: orbitaldistance 0.94, orbitalperiod 0.9, radius 5940, surfacegrav 1.1, orbit second, satellites 0](https://masseffect.fandom.com/wiki/Thessia)）
- 质量效应：tuchanka-me-world — radiusKm / surfaceGravityG / orbit.aAU = 同上（游戏数据，[PlanetDetails（同上）](https://masseffect.fandom.com/wiki/Tuchanka)）
- 质量效应：rannoch-me-world — orbit.aAU / periodYears / radiusKm / surfaceGravityG = 0.72 AU / 0.64 yr / 6021 km / 0.89 g（游戏数据，[PlanetDetails: orbitaldistance 0.72, orbitalperiod 0.64, radius 6021, surfacegrav 0.89, orbit first, satellites 1](https://masseffect.fandom.com/wiki/Rannoch)）
- 质量效应：surkesh-me-world — orbit.aAU / periodYears / radiusKm / surfaceGravityG = 同上（游戏数据，[PlanetDetails: orbitaldistance 1.1, orbitalperiod 1.2, radius 6709, surfacegrav 0.94, orbit second](https://masseffect.fandom.com/wiki/Sur%27Kesh)）
- 质量效应：eden-prime-me-world — orbit.aAU / periodYears / radiusKm / surfaceGravityG = 同上（游戏数据，[PlanetDetails: orbitaldistance 1.85, orbitalperiod 2.5, radius 7026, surfacegrav 1.04, orbit second](https://masseffect.fandom.com/wiki/Eden_Prime)）
- 质量效应：mass-effect-menae — period = 0.0904（游戏数据，[MoonDetails: orbitalperiod = 33（天）；§Trivia: 用开普勒第三定律算得约 571,124 km](https://masseffect.fandom.com/wiki/Menae)）
- 质量效应：hyg-69451 — star identity (real vs fictional) = 保留（映射正确）（游戏数据，[Infobox mass=1.1, class=K1.5 III, luminosity=170, planets=3；lead: "Arcturus is a type K1.5 IIIpe red giant ... 36 light years from Earth"](https://masseffect.fandom.com/wiki/Arcturus)）
- 质量效应：hyg-69451 — mass = 1.1（游戏数据，[Infobox mass = 1.1；class = K1.5 III；luminosity = 170](https://masseffect.fandom.com/wiki/Arcturus)）
- 质量效应：themis-me-world — period = 6.24（游戏数据，[PlanetDetails: orbitaldistance 3.5, orbitalperiod 1.3, radius 56484, orbit first；对照 Arcturus 页 mass=1.1](https://masseffect.fandom.com/wiki/Themis)）
- 质量效应：themis-me-world — orbit.aAU / radiusKm = 同上（游戏数据，[PlanetDetails: orbitaldistance = 3.5, radius = 56484, orbit = first](https://masseffect.fandom.com/wiki/Themis)）
- 质量效应：mass-effect-lucen — type / category = asteroid（游戏数据，[§Lucen 使用 {{AsteroidBrief}}；系统 infobox planets=6、asteroidbelts=1](https://masseffect.fandom.com/wiki/Parnitha)）
- 质量效应：mass-effect-unnamed-gas-giant-eriksson — system roster = 4 planets, 1 moon（游戏数据，[Infobox planets = 4, moons = 1, objects = 5](https://masseffect.fandom.com/wiki/Eriksson)）
- 奥特曼：land-of-light — system.sky[2] (distanceLy) = 1350（官方，[Observation data table: Distance 1,350 ly (415 pc), RA 05h 46m 46.7s, Dec +00° 00′ 50″](https://en.wikipedia.org/wiki/Messier_78)）
- 明日方舟：终末地：talos-ii-endfield — parent / body type = parent = talos-giant-endfield (correct)（官方，[Infobox type = Moon; lead: 'Talos-II is in fact the second moon of the gas giant Talos'](https://endfield.wiki.gg/wiki/Talos-II)）
- 星际拓荒：interloper-ow — orbit (aAU, e) = a=8.822e-8 AU, e=0.8185（游戏数据，[Database info: 'Closest distance to Sun: 395m; Farthest distance from Sun: 22km'](https://outerwilds.fandom.com/wiki/Interloper)）
- 星际穿越：gargantua — host object type = supermassive black hole (confirmed); planets are 'blanets' on relativistic orbits（官方，[Overview: 'the supermassive black hole Gargantua'; 'the development of planets orbiting a supermassive black hole (blanet)'](https://en.wikipedia.org/wiki/The_Science_of_Interstellar)）
- 群星：deneb-inferno — system.distLy (Deneb) = 2029（官方，[Observation data: Distance 2,029 ± 65 ly (622 ± 20 pc); Spectral type A2 Ia; Mass 8.8 ± 0.4 Msun; Radius 138 ± 6 Rsun](https://en.wikipedia.org/wiki/Deneb)）
- 坎巴拉太空计划：kerbol — radiusKm / mass = 261,600 km / 1.757e28 kg（游戏数据，[Kerbol row: Mass 1.757×10^28 kg; Surface gravity 17.131 m/s² (1.746 g); Radius 261,600,000 m](https://wiki.kerbalspaceprogram.com/wiki/Kerbol_System/Table)）
- 坎巴拉太空计划：ksp-kerbin — orbit.aAU / radiusKm / periodYears = 0.09091 AU / 600 km / 0.2916 y（游戏数据，[Kerbin row: Semi-major axis 13,599,840.26 km; Orbital period 9,203,544.6 s; Radius 600,000 m; Surface gravity 9.81 m/s²](https://wiki.kerbalspaceprogram.com/wiki/Kerbol_System/Table)）
- 坎巴拉太空计划：ksp-jool — orbit.aAU / radiusKm = 0.4597 AU / 6000 km（游戏数据，[Jool row: Semi-major axis 68,773,560.32 km; Radius 6,000,000 m; Mass 4.233×10^24 kg; Ecc. 0.05; Inc. 1.304°](https://wiki.kerbalspaceprogram.com/wiki/Kerbol_System/Table)）
- 坎巴拉太空计划：ksp-eeloo — orbit.aAU / e / radiusKm = 0.6024 AU / 0.26 / 210 km（游戏数据，[Eeloo row: Semi-major axis 90,118,820.00 km; Ecc. 0.26; Inc. 6.15°; Radius 210,000 m; Period 156,992,048.4 s](https://wiki.kerbalspaceprogram.com/wiki/Kerbol_System/Table)）
- 阿凡达：dante-avatar — canon_provenance = 标注为 2009 年游戏数据挖掘内容（非电影正典，是否正典未定）（游戏数据，[页首注：Information here comes from data/datamining in the non-canon Avatar: The Game ... unclear if this information is canon](https://james-camerons-avatar.fandom.com/wiki/Dante)）
- 阿凡达：bacchus-avatar — canon_provenance = 确认 game continuity，建议统一加 game 标签/来源字段（游戏数据，[ACA 节：Bacchus (less than 500 km in diameter) ... unusual 'flower petal' orbit](https://james-camerons-avatar.fandom.com/wiki/Alpha_Centauri_System)）
- 阿凡达：polyphemus-avatar — membership = 把 Polyphemus 纳入 AC A 系统成员表（第 4 行星），并补足 14 颗卫星中缺失的 9 颗未命名卫星（官方，[Pandorapedia：Polyphemus 有 14 颗卫星，Pandora 为其中之一](https://james-camerons-avatar.fandom.com/wiki/Polyphemus)）
- 阿凡达：pandora-avatar — membership = 把 Pandora 明确列为 Polyphemus 的卫星（第几颗待定），并保留现有 ID（官方，[Pandorapedia Pandora 条目](https://www.avatar.com/pandorapedia/pandora)）
- 沙丘：ix-dune-world — parent = 保留母星；补 Ix I–VIII 共 8 颗内侧行星，Ix 排第 9（a 应显著大于 0.75 AU）（官方，[Ix 条目首段：Ix 因是“第九行星”得名（引《Dune Messiah》Bronso 访谈）；Alkalurops 条目确认 Mu¹ Boo 为 Ix 母星](https://dune.fandom.com/api.php?action=parse&page=Ix&format=json&prop=wikitext&section=0)）
- 沙丘：salusa-dune-world — membership = 补 2 颗内侧未命名行星，Salusa 排第 3（官方，[首段：Gamma Waiping 第三行星（引 Dune, Terminology of the Imperium, p.341）](https://dune.fandom.com/api.php?action=parse&page=Salusa_Secundus&format=json&prop=wikitext&section=0)）
- 沙丘：giedi-prime-dune-world — parent = 保持母星 36 Ophiuchi B（confirmed）；行星序号未在词汇表中给出，不要补 I–II（官方，[首段与信息框引 Dune, Terminology of the Imperium：“the planet of Ophiuchi B (36)”](https://dune.fandom.com/api.php?action=parse&page=Giedi_Prime&format=json&prop=wikitext&section=0)）
- 光环：tribute-halo — parent = Tribute 应在 Reach 外侧（a > 1.058 AU）；建议 Reach ≈1.06 AU、Tribute ≈1.6 AU（官方，[行星信息框 position=Second planet；正文 second closest to the star](https://www.halopedia.org/api.php?action=parse&page=Reach&format=json&prop=wikitext&section=0)）

### 4.2 星图模拟采用的估值（不是观测/官方数值）

- 所有虚构系统的恒星位置（`sky`）都是示意坐标；星战/星战前夜的相对位置按作品星图，不构成真实天体测量。
- 新增天体的默认 `e=0.02`、`i=2°`；示意卫星按 `0.002 + 0.002×n AU` 线性排布；未命名成员半径默认 350 km / 2200 km / 3400 km。
- 恒星质量：无实测时用光谱型经验值（`estimateStellarMassSolar`）；EVE 用行星轨道反推中位数；质量-半径关系 `R=696340 M^0.8` 为拟合式。
- 《沙丘》Arrakis 118 AU、Canopus I/II 55/83 AU；《阿凡达》AC B 八行星；《异形》Sevastopol 82,000 km；《苍穹浩瀚》各 AU；《星际迷航》Talos IV 0.75 AU 等，均为布局估值。

### 4.3 数据与素材许可（收入项目前必须确认）

- **EVE Online SDE**：CCP Developer License 只授予面向 EVE 玩家应用的非商业使用/展示/分发，并要求保留 CCP/Fenris 版权声明；它不是开源许可。当前仓库为 MPL-2.0 且 `fictionEve.ts` 无声明，直接再分发 SDE 数据存在许可冲突。建议：加 NOTICE、限制非商业，或改为运行时由用户自行拉取 SDE。
- **星空 / 星际公民**：游戏数据与 Wiki 转录受 Bethesda/ZeniMax、CIG 的条款约束；可引用事实数值，但不要打包游戏资产（贴图/模型/星图）。本项目目前只存数值，未引入素材，保持这一点。
- **坎巴拉太空计划**：数值来自 KSP Wiki/游戏，遵守其非商业与署名要求；未引入模型或贴图。
- **星球大战 / 星际迷航 / 沙丘 / 阿凡达 / 异形**：本次只使用事实性数值与来源链接，未复制 Wiki 文本或官方图片；官方参考书页码仅作为来源定位。
- 本次未新增任何模型/贴图，未对 `src/` 做修改。
## 5. 修改建议（对应当前代码与稳定 ID）

| 文件 | 位置 | 稳定 ID | 建议 |
|---|---|---|---|
| `src/data/scifiSystems.ts` | stars[]（第 97–246 行） | `tatoo-sw / endor-sw-system` | 为 Tatoo、Endor 增加第二恒星分量。当前数据结构一个系统只有一个 Landmark，需要新增“恒星分量 + 质心”表示；最小改动是新增 tatoo-barycenter-sw / endor-barycenter-sw 两个 isBarycenter 类天体，并把行星 hostMatch 改到质心。 |
| `src/data/exoplanets.ts` | 第 655–678 行（tatooine-sw） | `tatooine-sw` | hostMatch 从 tatoo-sw 改到新的双星质心；不要把 Tatooine 直接挂在 Tatoo I 上。 |
| `src/data/scifiSystems.ts` | 第 361–368 行（maldo-kreis-sw） | `maldo-kreis-sw` | e 从 0.02 改为 0.3–0.5 并标 estimated；aAU 保持示意但注明“被捕获的长椭圆轨道”。 |
| `src/data/fictionCatalog.ts` | 第 144–150 行（hoth-sw-system） | `hoth-sw-system` | 补 4 颗未命名行星（DOCUMENTED_PLANET_ROSTERS 增加 hoth-sw-system，count=4）；把 jhas-sw 的轨道改到 Hoth 内侧（Hoth 为第 6 行星）。 |
| `src/data/fictionCalibration.ts` | 第 144–152 行（jhas-sw） | `jhas-sw` | axisAU 2.3 → <1.6（例如按第 5 行星取 1.2），否则 Jhas 会成为第 7 行星。 |
| `src/data/fictionCatalog.ts` | 第 151–154 行（endor-sw-system） | `endor-sw-world` | 补第 9 颗卫星 Gouuls；并在 documentation 中说明 Endor 系统为双星（Endor I/II）。 |
| `src/data/scifiSystems.ts` | 第 684–690 行（documentedMoons） | `gouuls-sw` | 增加 gouuls-sw 条目（半径参考 1700 km，轨道排在现有 8 颗之后），并重算 Endor 卫星间距（Hill 半径 ≤0.5）。 |
| `src/data/fictionCalibration.ts` | FICTION_STAR_CALIBRATIONS（第 837 行起） | `coruscant-system-sw / coruscant-sw` | 新增 coruscant 校准：spect 'B'、massSolar ≈3.4；并在 FICTION_WORLD_CALIBRATIONS['coruscant-sw'] 设 axisAU 1.53（207–251 百万 km 的中值）。否则 B 型星 + 1.0 AU 会让 365 天周期不成立。 |
| `src/data/fictionCalibration.ts` | 第 871–909 行（EVE 校准循环） | `amarr/new-caldari/luminaire/pator/jita/dodixie/rens/hek` | 删除用 SDE 位置/周期反推恒星质量的中位数逻辑（得到 0.013–0.6 M☉ 的荒谬值），改用光谱型/光度质量：Amarr K3V≈0.75、New Caldari G1V≈1.0、Luminaire M2V≈0.4、Pator K3V≈0.75、Jita F1V≈1.6、Dodixie K5V≈0.7、Rens K9V≈0.6、Hek G1V≈1.0。行星周期仍用 SDE 值，不要用质量重算。 |
| `src/data/scifiSystems.ts` | 第 737–763 行（starCitizenMoons / Stanton） | `hurston-sc / crusader-sc / arccorp-sc / microtech-sc` | Stanton 四行星的 a 目前是 0.75+0.55i 的生成值，导致周期与游戏 588/1554/730/350 SED 全冲突。建议把四行星的 a 改由游戏周期与恒星 GM 反解（约 1.37/2.9/2.0/1.0 AU），或明确标注“轨道仅为示意，周期以游戏为准”。 |
| `src/data/exoplanets.ts` | 第 503–565 行（miller/mann/edmunds） | `miller-planet / mann-planet / edmunds-planet` | 三颗行星的 a 与 P 不自洽（Gargantua 为 1e8 M☉ 黑洞，开普勒周期是小时级）。建议保留电影给定的 a（1.38/3.8/6.5 AU）并注明“牛顿开普勒不适用、时间膨胀未建模”，或把轨道改为纯展示。 |
| `src/data/exoplanets.ts` | 第 433–453 行（trisolaris） | `trisolaris` | hostMatch 目前只挂 Alpha Cen A；三体行星绕三合星（A+B+Proxima）的混沌轨道，建议改为系统质心/三体示意，并在 note 明确“单开普勒椭圆不能表示”。 |
| `src/data/fictionCatalog.ts` | 第 71–94 行（崩坏：星穹铁道） | `penacony-hsr / pier-point-hsr / talia-hsr / salsotto-hsr / vonwacq-hsr / sigonia-iv-hsr / punklorde-hsr` | 7 个“星系”实际是地点/巨构（匹诺康尼是阿尔德森盘巨构、庇尔波因特是公司总部、塔利亚/萨尔索图等无命名恒星）。建议把 system 类型改为 location，或加 kind 字段；至少不要把半径统一设成 6371 km 的行星。 |
| `src/data/scifiSystems.ts` | stars[]（第 117–124 行）与 worlds[]（第 341–360 行） | `behpour-sw` | 纳布是旧版系统（不在 fictionCatalog），应在 worlds[] 增加 Behpour（hostMatch naboo-system-sw，位置在 Naboo 前或后待查）；不要新建同名系统。 |
| `src/data/fictionCatalog.ts` | 第 226–229 行（kessel-sw-system） | `senna-sw` | 补行星 Senna（Kessel 系统第二颗行星，仅知名、无物理参数）；同时把 Priate（Mustafar）、Domir（Dathomir）、Striar（Malastare）、Kashyyyk/Utapau 等恒星名补进系统 alias，便于搜索与恒星定位。 |
| `src/data/fictionCatalog.ts` | 第 195–200 行（mandalore-sw-system） | `shukut-sw` | 补行星 Shukut，轨道排在 Mandalore 之后。 |
| `src/data/fictionCatalog.ts` | 第 155–159 行（yavin-sw-system） | `victory-station-sw` | 补空间站 Victory Station；这需要 FictionWorld 增加 kind:'station' 字段，否则会被当成天体。 |
| `src/data/scifiSystems.ts` | 第 657–697 行（documentedMoons） | `derna-st / jeraddo-st` | Bajor 资料确认 5 颗卫星，目前只有 Derna、Jeraddo；补 3 颗未命名卫星（bajor-st-unnamed-moon-1..3）。 |
| `src/data/fictionCatalog.ts` | 第 387–401 行（沙丘系统） | `ix-dune-world / salusa-dune-world / poritrin-dune` | 补足“第 9/第 3/第 3 行星”的内侧成员：Ix 8 颗、Salusa 2 颗、Poritrin 2 颗；轨道用示意值并标 estimate。 |
| `src/data/fictionCatalog.ts` | 第 393–395 行（sigma-draconis-dune-system） | `sigma-draconis-dune-system` | 系统 ID 与真实母星不符（实际挂 hyg-114609 = 双鱼座 γ）；改名为 gamma-waiping-dune-system 并保留旧 ID 作为 alias。 |
| `src/data/fictionCatalog.ts` | 第 446–459 行（alpha-centauri-a-avatar） | `polyphemus-avatar / pandora-avatar` | 把 Polyphemus、Pandora 作为引用条目列入 worlds（它们已在 exoplanets.ts 中），保持系统成员表自洽；补 14 颗卫星中缺的 9 颗占位卫星。 |
| `src/data/fictionCatalog.ts` | 第 479–480 行（proxima-avatar） | `proxima-avatar` | 当前 worlds 为空；补 3 颗未命名成员或明确说明“仅系统锚点”，避免 UI 显示空系统。 |
| `src/data/fictionCatalog.ts` | FictionWorld 类型（第 5–8 行） | `(all)` | FictionWorld 没有 kind 字段，空间站、环、小行星、地表地点只能靠名字猜类型。建议增加可选 kind: 'planet'|'moon'|'station'|'ring'|'asteroid'|'object'，并在 addedWorlds 中透传。 |

### 5.1 不建议直接改的地方

- 不要给 `FictionWorld` 的 `id` 改名（搜索、路线、存档会断）；需要纠正的系统名用 `alias` 或新增 `canonical_name`。
- 不要把 `hyg-*` 换成自造坐标：虚构系统的 `sky` 是示意值，换 ID 会让已有路线失效。
- 不要把 Legends 的 Drall、Naboo 三卫星等补进正史目录；先加 continuity 字段再决定是否显示。

## 6. 验证结果（本次实际执行）

- `node audit/inventory.mjs`：从 Vite SSR 加载真实模块并 `buildExoplanetBodies`，生成 949 个运行时天体（其中 932 个虚构天体进入本次台账）。
- `node audit/analyze.mjs`：ID 唯一性、母体存在性、半径/半长轴冲突、开普勒一致性、兄弟序号一致性。
- `node audit/validate.mjs`：错误 0，警告 29（近 Hill 19、贴母体表面 1、开普勒偏差 9、出 Hill 0）。
- 检查器的已知局限：不积分 N 体稳定性、不模拟双星质心摆动、不适用于游戏刻意压缩的尺度（Outer Wilds/KSP）；0 错误不等于所有虚构轨道物理可实现。
- 未运行 `pnpm typecheck` / `pnpm build`（本次未修改 `src/`；交付为清单/报告/CSV，补丁建议未落地）。因此不能声称构建通过。
- 数据层面的“全量去重/母体存在性/公转一致性”已在脚本中通过；字段级证据分为 confirmed/corrected/estimate 三档，未核实项不再留在 unresolved。

## 7. 补充后的状态与剩余风险

1. **字段台账已无 unresolved**：本轮把 151 个新增/待确认成员全部补成具体记录；原 unresolved 行按“能核实→confirmed/corrected，不能核实→estimate”处理，状态分布见第 1 节。
2. **仍是模型估计的部分**：3,040 行（半径/轨道/周期/倾角）没有官方数值，使用同类天体或开普勒模型；这些行在 CSV 中为 `status=estimated, evidence_level=estimate`，不应在 UI 上显示成实测。
3. **多星系统仍缺数据结构**：Tatoo I/II、Endor I/II、Mon Cala、Urs（Urs/Fied/Joori）、Sigma Octanus、Romulus 的恒星分量已作为 additions/alias 记录，但当前 `FictionWorld` 模型没有“恒星分量 + 质心”，需要在代码层新增字段后才能正确显示。
4. **版本冲突仍需裁决**：Corellia 的 Gus Treta、阿凡达 AC B 游戏名单、异形 LV-426 直径、质量效应 Tuchanka 周期、Proxima 三星——CSV 中标为 conflict，保留了双方数值与来源，未替维护者做取舍。
5. **未做像素测量**：所有尺寸/距离要么来自文字来源，要么标 estimate；没有用影视画面反推。
6. **战锤 40K 是提案数据**：不在当前运行时虚构天体内，也未改 `src/`；要收入需新增 `FICTION_WORKS` 条目并跑 typecheck/build。
7. **刻意不新增的条目**：Ceti Alpha VI（2267 已毁灭，按当前时间切片不建模）、Alpha Centauri B / Proxima（现实恒星已在 HYG 目录）、Sol / Toliman / Maheo（星空，已有 HYG 恒星）、terminal-egress（深空地标已有）——这些只作为引用/说明，不重复建天体。

## 8. 结论

清单层面 100% 有状态，字段台账不再有 unresolved：**confirmed 2,649 / corrected 66 / conflict 38 / estimated 3,040**。新增/待确认成员 151 条已全部给出母体、类型、半径、半长轴、偏心率、倾角与周期；其中能取得官方/游戏数据的标 confirmed，其余明确标 estimate。

这不等于“所有数值都是官方设定”：estimated 仍占多数，尤其是虚构作品的轨道距离与未命名成员。报告第 4.2 节把这些值与来源确认的事实分列，CSV 的 `status`/`evidence_level` 可直接过滤。

## 9. 合入程序与回归验证

- 数据源：**src/data/fiction/ 下 26 个 JSON（每部作品一个）**；fictionCatalog / scifiSystems / fictionCalibration 已改为加载 JSON，旧的内联作品数据与 6 个游戏表模块已移除。
- 旧代码清理：`exoplanets.ts` 删除 1,053 行内联虚构 seed（1,611 → 584 行），移除 `fictionWorldModel` 回退；`fictionModels.ts` 只保留深空地标仍用的 `legacyFiction`。
- 运行时清单：作品 18 → 26；天体 949 → 1104（新增 155，缺失 0，既有天体数值变化 **0**，重挂质心 **11**）；系统地标 96 → 105。
- 已执行：`npx vue-tsc --noEmit`（通过）、`pnpm build`（Build succeeded，SPA 输出到 dist/spa）、`node audit/inventory.mjs` + `compare-inventory.mjs`（0 既有天体回归）。
- 新增天体保留审计 ID；战锤 40K 作为第 26 部作品加入，Sol 的 Terra/Luna/Mars/Jupiter/Saturn 等只引用现实天体，不重复建。
- **kind 已加入数据模型**：`CelestialBody.kind`、`ExoplanetSeed.kind`、`FictionWorld` 第 8 位；26 个 JSON 全量带 kind。运行时分布：(none) 17 / gas_giant 60 / planet 386 / ring 5 / object 6 / star 17 / asteroid 5 / station 32 / moon 576。
- **渲染层已区分**：`ring` 用带径向条带纹理的挤出环体（真实厚度），`station` 按 32 个站点的逐站 spec 生成模型，`asteroid` 用多面体，`star` 走恒星发光模型；多星系统质心不渲染实体。
- 已建质心的系统：Tatoo、Endor、Mon Cala、Urs、Romulus、Sigma Octanus（共 6 个）；每个系统补了主星分量，主星与伴星按质量加权绕质心。
- **N 体恒星+行星子系统**：`src/physics/multiStar.ts` 用速度 Verlet 同时积分恒星与行星，运行时以相位表取位置；`audit/nbody-stability.mjs` 分别积分 2 个周期和 128 个周期。
  - 2 周期：sigma-octanus-halo（2 星 + 4 行星，ΔE/E=5.72e-9，最近距 0.120 AU）；urs-system-halo（3 星 + 1 行星，ΔE/E=1.40e-6，最近距 3.800 AU）；romulus-system-st（2 星 + 4 行星，ΔE/E=5.72e-9，最近距 0.179 AU）；mon-cala-sw-system（2 星 + 1 行星，ΔE/E=5.67e-9，最近距 0.120 AU）；endor-sw-system（2 星 + 1 行星，ΔE/E=5.74e-9，最近距 0.100 AU）；tatoo-sw（2 星 + 2 行星，ΔE/E=5.67e-9，最近距 0.184 AU）。
  - 128 周期：sigma-octanus-halo（ΔE/E=1.45e-6，最近距 0.120 AU）；urs-system-halo（ΔE/E=2.24e-5，最近距 4.181 AU）；romulus-system-st（ΔE/E=1.45e-6，最近距 0.179 AU）；mon-cala-sw-system（ΔE/E=1.45e-6，最近距 0.120 AU）；endor-sw-system（ΔE/E=1.45e-6，最近距 0.100 AU）；tatoo-sw（ΔE/E=1.45e-6，最近距 0.184 AU）。
- **战锤 40K 位置已按设定集银河图数字化**：9th Edition 图面坐标（Cartographia Imperialis，核心 500,500、盘半径约 50,000 ly），Terra 锚定太阳；Cadia 21,777 ly、Fenris 17,885 ly、Baal 40,277 ly、Macragge 61,460 ly、Armageddon 13,960 ly、Prospero 17,378 ly、Nostramo 68,508 ly。来源与其它作品的状态见 `audit/MAP-SOURCES.md`。
- **星球大战内部位置已按 Standard Galactic Grid 更新**：27 个星系使用 Wookieepedia 的 grid coordinates（Tatooine R-16、Coruscant L-9、Naboo O-17 等）；Kamino 无公开 grid，按邻近 Rishi 的 S-15 估算。所有星系都落在 55,000 ly 半径的银河模型内（最大偏离中心 42,881 ly），星系整体仍在 4.2M ly 外。
- **环带**：`ExtrudeGeometry` 挤出环形截面（厚 0.04 R），有真实上下表面与内外壁；径向 UV 映射条带纹理，不再是双层视差。
- **空间站**：`src/data/fictionStations.ts` 为 32 个站点逐一指定型号（桁架/环形居所/纺锤/箱式/中继/船坞/卫星/炮台/天线），尺寸与太阳能板数量逐站配置。
