# 各作品星图位置来源

本文件记录 `src/data/fiction/*.json` 中 `posLy` / `distLy` 的依据。原则：

1. 有真实宿主星的，直接锚定 HYG/真实恒星位置；
2. 有官方或半官方银河图的，按图数字化；
3. 没有坐标系统的，明确标为星图示意，不伪装成实测。

## 战锤 40K（已按银河图更新）

- 参照 **9th Edition Era Indomitus 银河图**；数字化坐标来自 [Cartographia Imperialis](https://cartographia40k.com)（0–1000 图面坐标，核心 `(500,500)`，盘半径约 470 = 50,000 ly）。
- Terra 锚定太阳位置 `(0,0,0)`；Terra = Earth，位于猎户臂、距银心约 27,000 ly（[40K Online 讨论](https://40konline.com/index.php?topic=29744.0)）。
- 图面坐标经“Terra→银心”方向旋转后转成 ICRS J2000，盘面 z=0。
- 结果（距太阳）：

| 星系 | 距离 |
|---|---:|
| Cadia | 21,777 ly |
| Fenris | 17,885 ly |
| Baal | 40,277 ly |
| Macragge | 61,460 ly |
| Armageddon | 13,960 ly |
| Prospero | 17,378 ly |
| Nostramo | 68,508 ly |

> 注意：GW 各版地图互相矛盾，且没有官方坐标系统；这是“按设定集图面数字化”的近似，不是官方测量值。

## 其他作品

| 作品 | 位置依据 | 状态 |
|---|---|---|
| 星球大战 | 银河网格地图（A–Z / 1–20，如 Tatooine R-16、Coruscant L-9）；星系本身在 4.2M ly 外 | **已按 Wookieepedia grid coordinates 更新 27 个星系**；Kamino 无公开 grid，按 Wild Space 邻近 Rishi 的 S-15 格估算并偏移 3,500 ly |
| 星际迷航 | 多数命名星系是真实恒星（40 Eridani、Wolf 359 等）；象限图只给方位 | 有 `realHost` 的已锚定 HYG；虚构星系为示意 |
| 沙丘 | 无官方银河坐标；厄拉科斯/卡拉丹等挂在 Canopus、Delta Pavonis 等真实宿主星 | 真实宿主已锚定 |
| 基地 | 川陀按“银河中心”设定放在约 25,500 ly | 设定级近似 |
| 光环 | 真实宿主星（Epsilon Eridani、Epsilon Indi 等） | 已锚定 |
| 质量效应 | 真实星名 + 虚构中继站；Arcturus 等有真实宿主 | 部分真实宿主已锚定 |
| 苍穹浩瀚 | 太阳系内，位置由轨道计算 | 不涉及银河坐标 |
| 星空 / 阿凡达 / 异形 | 真实宿主星（HYG） | 已锚定 |
| EVE Online / 星际公民 | 虚构星团/星系，官方未给出银河系坐标 | 当前为星图示意，不能当真实位置 |

## 后续可做

- 星球大战：Kamino 没有公开 grid 坐标，按邻近 Rishi 的 S-15 估算；27 个星系全部落在半径 55,000 ly 的银河模型内（最大偏离中心 42,881 ly）。
- 星际迷航：把剩余虚构星系（Qo'noS、Bajor 等）按象限图落到银河盘面。
- EVE / 星际公民：如果官方发布银河坐标，再补；否则保持“虚构星团”标注。

