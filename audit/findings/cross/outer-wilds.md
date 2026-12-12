# cross/outer-wilds — 星际拓荒核验中顺带得到的可复用资料

## Fandom API：`section=0` 只给导言+信息框，正文数据要取整页
- 事实：`https://<wiki>.fandom.com/api.php?action=parse&page=X&format=json&prop=wikitext&section=0` 返回的是第 0 节（导言 + 信息框）。Outer Wilds 的 `Signal Blocker`、`Movement`、`Location` 等关键段落都在正文小节里（例如 eye 的阻断器轨道 ~6.5 km 只在 `Eye of the Universe` 的 `== Signal Blocker ==` 节，`Stranger` 的 “does not orbit any astral body” 在导言所以 section=0 能拿到）。同一站点内规律不统一，凡 section=0 查不到就应去掉参数重取整页。
- 来源：https://outerwilds.fandom.com/api.php?action=parse&page=Eye_of_the_Universe&format=json&prop=wikitext （无 section=0 时返回 24508 字符全文）
- 定位：`== Signal Blocker ==`、`== Location ==`、`== Purpose ==` 节
- 可用于：所有走 Fandom/MediaWiki API 的核验（星际迷航、星球大战、沙丘、光环、质量效应等），尤其是“先在 section=0 里找不到数据就误判为 inaccessible”的情况
- 可信度：official（API 行为可复现）

## 星际拓荒是“公里级”游戏尺度系统，AU 数量级 ~1e-9…1e-6 属正常
- 事实：游戏把太阳系压缩到公里量级：太阳半径 2 km、行星绕日 9–28 km、宇宙之眼绕日 286 km、木炉星半径 250 m、宇宙之眼半径 314 m、沙漏双星互绕周期 100 s、闯入者近日点距日面 395 m / 远日点 22 km。因此目录里 aAU 在 1e-9…1e-6、周期短至分钟级都不是单位错误。
- 来源：https://outerwilds.fandom.com/wiki/Timber_Hearth 、/wiki/Hourglass_Twins 、/wiki/Interloper 、/wiki/Eye_of_the_Universe
- 定位：各页信息框的 radius / semi major axis / Orbital Period 字段；Interloper 的 Database info
- 可用于：任何“虚构目录里 AU 极小/周期极短是否算 bug”的判定（星际拓荒、坎巴拉太空计划、群星等压缩尺度作品）；也提醒不要拿真实天体密度/希尔球去要求这类作品
- 可信度：community（游戏内测量汇编）

## 目录内“设施”半径的既有量级（便于给无尺寸的飞船/站估占位值）
- 事实：`src/data/scifiSystems.ts` 里星际拓荒的设施半径：太阳站 0.035 km、轨道探测炮 0.06 km、木炉星摄影卫星 0.006 km、深空卫星 0.006 km、陌生人号（环形母船）0.18 km；行星侧木炉星 0.25 km、碎空星 0.56 km、闯入者 0.08 km。给“无公开尺寸”的飞行器取 0.05 km 与这套量级自洽。
- 来源：本仓库 src/data/scifiSystems.ts（Outer Wilds 段）；半径来源见 src/data/fictionCalibration.ts 的 FICTION_WORLD_CALIBRATIONS
- 定位：scifiSystems.ts 的 documentedWorlds 元组（id, name, zh, hostMatch, color, radiusKm, distanceKm, note, fixed, inclinationDeg）
- 可用于：其他要给“卫星/空间站/飞船”填占位半径的作品（凡母体半径已知，占位值不应大于母体的 1/3，否则视觉上穿模）
- 可信度：estimate
