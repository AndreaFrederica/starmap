# Starmap 科幻星表核验（审计工作区）

本目录存放核验脚本、中间数据与交付物。**数据已合入 `src/data/fiction/<work>.json`（每部作品一个 JSON），并已通过 `vue-tsc` 与 `pnpm build`。**

## 代码结构（合入后）

- `src/data/fiction/*.json`：26 部作品的唯一数据源（系统、天体、校准、恒星校准）。
- `src/data/fictionData.ts`：`import.meta.glob` 加载全部 JSON，导出 `FICTION_WORKS`、`FICTION_SYSTEM_RECORDS`、`FICTION_BODY_RECORDS`、校准。
- `src/data/fictionCatalog.ts`：只保留类型与 `FICTION_WORKS` 导出。
- `src/data/scifiSystems.ts`：从 JSON 生成 `SCIFI_LANDMARKS`、`SCIFI_PLANET_SEEDS`、`FICTION_REFERENCES`。
- `src/data/fictionCalibration.ts`：暴露 JSON 中的校准表。
- `src/data/exoplanets.ts`：只保留真实系外行星 seed；虚构天体统一来自 JSON。
- `src/data/fictionStations.ts`：32 个空间站的逐站型号/尺寸/太阳能板配置；另有 ISS/CSS 两个真实近地轨道站专模。
- 地球轨道：`solarSystem.ts` 新增 `iss`（419 km / 51.64°）与 `css`（390 km / 41.47°），`kind='station'`，渲染走 `iss` / `css` 专用模型并做 30× 可见性放大。
- `src/physics/multiStar.ts`：多星系统的恒星 + 行星 N 体（速度 Verlet）积分与相位表；`audit/nbody-stability.mjs` 做 2 周期和 128 周期稳定性检查。
- `kind`：`CelestialBody.kind` / `ExoplanetSeed.kind` / `FictionWorld` 第 8 位，取值为 `star | gas_giant | planet | dwarf_planet | moon | asteroid | ring | station | object`；26 个 JSON 全部带 kind，搜索结果的类型行会显示中文标签。
- 渲染：`ring` 用挤出环体（真实厚度 + 径向条带纹理），`station` 按站点 spec 建模，`star` 走恒星发光模型，质心不渲染。
- 旧代码清理：`exoplanets.ts` 只保留真实系外行星（虚构 seed 已删除），`fictionModels.ts` 只保留 `legacyFiction`。
- 当前运行时：26 部作品 / 1,104 个天体（kind 分布：star 17、gas_giant 60、planet 386、moon 576、station 32、object 6、ring 5、asteroid 5、未标 17 个现实系外行星）。

## 交付物

| 文件 | 内容 |
|---|---|
| `output/fiction-audit.csv` | 字段级台账：每个天体每一项字段一行（identity / radius / semi_major_axis / period / eccentricity / inclination），以及本次研究得到的具体发现行。14 列，UTF-8 BOM，Excel 可直接打开。 |
| `output/fiction-additions.csv` | **全部新增/待确认成员的完整参数**：母体、类型、半径、半长轴、偏心率、倾角、周期、质量、环带内外径、依据等级。可直接转成数据条目。 |
| `output/fiction-missing-bodies.csv` | 与 additions 同源，保留“缺失成员”语义与逐条出处；`parameters` 列是 JSON 形式的具体参数。 |
| `output/fiction-audit-report.md` | 按批次/作品汇总的核验报告：覆盖、建议改动、剩余待查、来源事实与估值分列、修改建议、验证结果。 |
| `output/stats.json` | 机器可读统计（每作品状态计数、字段行数、新增数），供 CI 或后续批次使用。 |
| `findings/CROSS-WORK.md` | 各作品核验中顺手发现的**跨作品公共资料**（恒星数据、换算规则、许可、页码），由 `cross/*.md` 合并。 |

## 复现

```powershell
node audit/inventory.mjs   # 用 Vite 的 SSR 模块加载真实数据模块 → generated/inventory.json
node audit/analyze.mjs     # 归一化、去重、母体/开普勒/序号检查 → generated/analysis.json
node audit/validate.mjs    # 轨道面/母体表面/Hill 半径/周期一致性 → generated/validation.json
node audit/slice.mjs       # 按作品切分清单（研究用） → generated/slices/*.md
node audit/merge.mjs       # 合并 findings + 基线字段 → output/*.csv
node audit/complete.mjs    # 应用 per-work 补齐/裁决 → additions.csv，残余 unresolved 降为 estimate
node audit/validate-additions.mjs  # 校验 additions 的父体/数值/周期
node audit/merge-cross.mjs # cross/*.md → CROSS-WORK.md
node audit/report.mjs      # 生成报告 → output/fiction-audit-report.md
node audit/check-csv.mjs   # 校验 CSV 列数/枚举值

# 数据合入（每作品 JSON）
node audit/migrate-json.mjs       # 运行时清单 + additions → src/data/fiction/*.json
node audit/migrate-warhammer.mjs  # 战锤 40K → src/data/fiction/warhammer-40k.json
node audit/verify-merge.mjs       # 对比合并前后清单 → generated/merge-stats.json
node audit/nbody-stability.mjs    # 多星系统 2 周期 N 体积分稳定性 → generated/stability.json
```

`inventory.mjs` 需要项目依赖（`vite` 通过 pnpm 的传递依赖解析）。它调用与页面相同的 `buildExoplanetBodies`，因此半径、GM、周期、Hill 裁剪等运行时修正都会反映在清单里，而不是只读原始 seed。

## 状态语义

- `confirmed`：本次实际打开的来源与代码值一致（或系统成员关系被来源覆盖）。
- `corrected`：来源给出不同的值/成员关系，并给出建议值。
- `estimated`：没有官方数值，星图用模型/参考值；这是**合法**的示意值，但界面上不应显示成实测。
- `unresolved`：代码引用了来源但本次没取得原文，或来源不足以判定；后续批次要补。
- `conflict`：同一对象在不同来源/版本中互相矛盾，需维护者裁决。

`evidence_level`：`official`（原著/官方参考书/官方站）> `game`（游戏原始数据）> `community`（可追溯考据）> `estimate`（本次估算）。

## 重要局限

1. 大部分官方参考书（Star Wars Complete Locations、Halo Encyclopedia、Dune 附录等）只有代码中的页码引用，本次未取得原书扫描；这些行已按“能核实→confirmed/corrected，不能核实→estimate”处理，不冒充已核对。
2. Fandom 直链会 403，研究使用 MediaWiki API（`api.php?action=parse&...&prop=wikitext&section=0`）取信息框/首段；`source_url` 即该 API 地址，可复现。
3. 没有做影视画面的像素测量；所有尺寸/距离要么来自文字来源，要么明确标 `estimate`。
4. `node audit/validate.mjs` 只做几何/开普勒一致性检查，不做完整 N 体稳定性积分。
5. 已运行 `npx vue-tsc --noEmit` 与 `pnpm build`（通过）；`audit/compare-inventory.mjs` 显示既有天体 0 回归。

## 许可提醒

EVE SDE 受 CCP Developer License 约束（非商业、需 CCP/Fenris 声明），与本仓库 MPL-2.0 直接再分发存在冲突；详见报告 4.3。星空/星际公民的游戏数据与 Wiki 转录也受各自条款约束，不要打包游戏资产。



