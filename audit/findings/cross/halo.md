# cross/halo — 光环核验中顺带得到的可复用资料

## MediaWiki API：信息框以外的表格要取整页 wikitext
- 事实：`api.php?action=parse&page=X&format=json&prop=wikitext&section=0` 只返回导言+信息框；Halopedia 的《Planetary system》行星表在 Overview（section 1）。必须去掉 `&section=0`（或改用 section=1）才能拿到行星表、卫星表与表注。本次 Epsilon Eridani、Epsilon Indi、Urs、Sigma Octanus 四页均因此改为整页抓取才成功。
- 来源：https://www.halopedia.org/api.php?action=parse&page=Epsilon_Eridani_system&format=json&prop=wikitext
- 定位：Overview → Planetary system 表
- 可用于：所有用 Halopedia / Memory Alpha / Wookieepedia / Fandom MediaWiki 的核验（星际迷航、星球大战、沙丘等），凡“先取 section=0 却查不到行星表”的情况
- 可信度：official（API 行为可复现）

## 天苑四 / Epsilon Eridani（HYG 16496）
- 事实：目录恒星 = HYG 16496，别名 Ran、Eps Eri、HIP 16537、HD 22049、Gliese 144；HYG 谱型 K2V，距离 10.49 ly（Halopedia 系统页写 10.5 ly，一致，且同页写 K2 Orange-red dwarf）。目录 exoplanets.ts 的 OBSERVED_HOST_PARAMETERS 给 st_mass=0.82 M☉、st_rad=0.759 R☉（NASA PSCompPars）。真实系外行星 Ægir（Epsilon Eridani b）在 3.53 AU。
- 来源：https://www.halopedia.org/api.php?action=parse&page=Epsilon_Eridani_system&format=json&prop=wikitext ；public/data/stars-hyg.json
- 定位：Stellar infobox |distance / |type；Trivia 段（Ægir）
- 可用于：任何把虚构行星挂到 hyg-16496 的作品；也提醒“作品里的行星数（光环：至少六颗）与真实系统（仅一颗已确认）无关”，不要互相校验
- 可信度：official + community

## 印第安座 ε / Epsilon Indi（HYG 108526）
- 事实：HYG 108526，谱型 K5V，距离 11.81 ly（Halopedia：11.83 ly）。目录没有为它写 OBSERVED_HOST_PARAMETERS，中心恒星质量由 estimateStellarMassSolar('K5V') 得出：K 型区间 [0.45,0.8]、亚型 5 → 0.45+0.35×(1−5/9)=0.6056 M☉。因此目录 Harvest 0.75 AU → 0.835 年，任何新增行星的周期都应以此质量反推（本次 0.22/0.38/0.55/1.00 AU → 48.4/109.9/191.5/469.4 天）。
- 来源：public/data/stars-hyg.json；src/data/stellarParameters.ts
- 定位：HYG 表行 [108526,"Eps Ind",…,"K5V",…,11.81,…]；estimateStellarMassSolar 的 MASS_RANGES/DEFAULT_MASS
- 可用于：所有以邻近 K/M 矮星为锚点的作品（若其母星无观测质量，可直接复用“区间插值”结果，避免与目录现有的开普勒周期打架）
- 可信度：estimate（谱型估计，非实测质量）

## 谱型→质量插值规则（复算目录恒星质量）
- 事实：`mass = range[0] + (range[1]−range[0]) × (1 − subtype/9)`，区间 O[16,60] B[2.1,16] A[1.4,2.1] F[1.04,1.4] G[0.8,1.04] K[0.45,0.8] M[0.08,0.45]；无亚型时取默认 O16/B6/A2/F1.3/G1/K0.75/M0.3；带 III 等光度级另有查表（K III=1.3）。例：K2V→0.82（与 NASA 0.82 恰好一致）、K5V→0.6056、M2V→0.3678、G2V→0.9867。
- 来源：https://github.com/…/src/data/stellarParameters.ts（本仓库）
- 定位：estimateStellarMassSolar()
- 可用于：任何需要“目录会算出多少 M☉”的核验，避免与实际运行时开普勒周期不一致
- 可信度：estimate

## “至少 N 颗行星 + 部分成员位置未知”的处理惯例
- 事实：Halopedia 的 Epsilon Eridani 表把 Beta Gabriel、Circumstance、Tantalus 三颗具名殖民地明确标为 `Unknown orbital position`，且给 I、IV 两颗只有天文编号的行星加表注：I/IV 的俗名可能正是上述三者之一。也就是说维基同时存在“具名但无位置”和“有编号但无名字”的两组行星，不能靠排序把它们对齐。
- 来源：https://www.halopedia.org/api.php?action=parse&page=Epsilon_Eridani_system&format=json&prop=wikitext
- 定位：Planetary system 表 Beta Gabriel / Circumstance / Tantalus 行；表注 DesignationNotName
- 可用于：任何“作品说至少有 N 颗行星，但只给部分编号”的星表（星球大战、星际迷航的编号行星亦然）：编号成员与具名成员必须分别落库，禁止用占位距离硬排序
- 可信度：community

## Sigma Octanus ≠ 真实 Sigma Octantis
- 事实：Halopedia Trivia 明确：现实中没有叫 “Sigma Octanus” 的星；相近的 Sigma Octantis（Polaris Australis）是 F0 III 单星、距 270 ly，与作品的双星设定不符，且 270 ly 会让它成为最远的 UEG 殖民地、与《The Fall of Reach》里 Iroquois 一个月内返回 Reach 的航程矛盾。
- 来源：https://www.halopedia.org/api.php?action=parse&page=Sigma_Octanus_system&format=json&prop=wikitext
- 定位：Trivia 第 1–2 条
- 可用于：任何试图把虚构星系锚到真实恒星的作品核验（不要把双星虚构系统挂到真实单星上）
- 可信度：community（原书引用为 official）
