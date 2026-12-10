# 星图导航 · AstroNav 3D (`starmap`)

[![License: MPL 2.0](https://img.shields.io/badge/License-MPL_2.0-brightgreen.svg)](./LICENSE)
[![Live Demo](https://img.shields.io/badge/Cloudflare-Live_Demo-F38020.svg)](https://starmap.qwe1798418253.workers.dev)
[![Vue 3](https://img.shields.io/badge/Vue-3.5-42b883.svg)](https://vuejs.org/)
[![Quasar](https://img.shields.io/badge/Quasar-2.36-1976d2.svg)](https://quasar.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-000000.svg)](https://threejs.org/)

> 在线体验：**https://starmap.qwe1798418253.workers.dev**

基于 **真实天文星表（HYG v4.1）** 与 **多体轨道力学 / 相对论推进引擎** 的交互式 3D 宇宙星图与星际导航 Web 应用。支持从 `140 km` 低地球轨道连续线性缩放至 `8,000 万光年` 本星系群与室女座超星系团尺度，兼具硬核航天动力学（霍曼转移、自动引力弹弓、10 体 RK4 机动节点规划、多参考系切换）与经典科幻星系/舰船推演。

---

## 核心特性

### 1. 真实 3D 星图与 1:1 连续缩放引擎
- **54,000+ 颗可选恒星**：整合 51,825 颗真实 **HYG v4.1** 星表恒星（含 130+ 中国传统星名及 88 星座拜耳/弗兰斯蒂德中文译名）+ 2,500 颗银河系旋臂与银核恒星 + 著名超巨星/脉冲星/星团。
- **太阳系 1:1 真实比例与 2K 真实贴图**：太阳、八大行星、冥王星、谷神星及主要卫星，采用 NASA / Solar System Scope 真实纹理、高精度 J2000 历表演化与大气菲涅耳边缘光晕。
- **Float64 浮动原点（Floating Origin）**：消除 WebGL Float32 远距抖动，支持 `140 km` → `80 Mly` 无缝连续缩放、视锥与角直径自动 LOD 裁剪、聚焦天体实时锁定跟随、**2D / 3D 视角一键切换** 及移动端手势适配。
- **全星表 HDR 高动态亮度与独立辉光**：全部 54,000+ 颗恒星按真实星等（Pogson 压缩）与 MK 光谱型计算独立 HDR 辐射度；提供 **HDR 高动态亮度**（零开销单通道 ACES Filmic）与 **星体辉光 Bloom**（独立半分辨率 16-bit HalfFloat 后处理）双开关，及星体大小、亮度增益、行星放大倍数滑块。

### 2. 真实系外行星、本星系群与经典科幻宇宙
- **近邻星系**取自 Karachentsev、Makarov 和 Kaisina 的近邻星系目录，选取目录距离不超过 11 Mpc 的 795 条记录并与现有星表去重。数据包含 J2000 天球坐标及目录距离。[VizieR 数据表](https://doi.org/10.26093/cds.vizier.51450101) · [原论文](https://doi.org/10.1088/0004-6256/145/4/101)
- **真实系外行星与本星系群**：TRAPPIST-1 七行星系、比邻星 b/d、天仓五 e/f、Kepler-186f、Kepler-22b、K2-18 b、LHS 1140 b；大/小麦哲伦云、仙女座星系 M31、三角座星系 M33、M87 等本星系群及河外星系，并支持银河系公转轨道与矮星系晕轨道可视化。
- **深空目录**覆盖 M1–M110，并收录 9,765 个具有红移的 OpenNGC 河外星系。批量星系采用 \(D \approx cz/H_0\) 估算距离，取 \(H_0 = 70\) km/s/Mpc，范围为 \(0.003 \le z \le 0.1\)。梅西耶距离采用目录估计，区间取中点，已有天体沿用星图原坐标。M102 采用纺锤星系 NGC 5866 的识别方案。[OpenNGC，Mattia Verga，CC BY-SA 4.0](https://github.com/mattiaverga/OpenNGC) · [梅西耶天体距离表，CC BY-SA 4.0](https://en.wikipedia.org/wiki/Messier_object#Objects) · [许可证](https://creativecommons.org/licenses/by-sa/4.0/)
- **经典科幻与游戏星系**：
  - 《挽救计划》阿德里安（天仓五 / 波江座 40）
  - 《星际穿越》卡冈图雅黑洞（米勒 / 曼恩 / 埃德蒙兹行星）
  - 《群星 Stellaris》完整天津四星系（奥林匹斯气态巨星与**联合星 Unity**）、L-星团（7 星系 + 9 纳米世界 + L-星门）、赛博勒克斯阿尔法环形世界、戴森球
  - 《坎巴拉太空计划 KSP》完整 17 天体 Kerbol 星系（含专属程序化星球纹理）
  - 《三体》三体星系、《星际迷航》瓦肯星、《阿凡达》潘多拉、《沙丘》厄拉科斯、《星球大战》塔图因、《光环》致远星
  - 《星球大战》遥远银河及科洛桑、纳布和塔图星系，《星际之门：亚特兰蒂斯》飞马座星系及兰蒂亚、萨泰达
  - 《基地》的川陀与端点星、《质量效应》的帕勒文与瑟西亚、《苍穹浩瀚》的伊鲁斯、《星际拓荒》的木炉星与邻近天体，以及《星际迷航》的克林贡、罗慕伦与贝久星系和《光环》的桑赫利奥斯。可以按作品名搜索，新增天体的坐标和轨道采用星图示意值。

### 3. 9 种参考系（含任意星体中心惯性系与 KSP Principia 旋转系）
- **参考系切换**：日心惯性系、地心惯性系、**任意星体中心惯性系**（右键任意行星/卫星/恒星/黑洞一键设为 `(0,0,0)` 原点）、**地月旋转系**、**日地旋转系**、**日火旋转系**、银河系银道系、本地静止标准（LSR）、飞船随动系。
- **实时时间加速（Time Warp）与一键航线分享**：默认暂停在当前历元，支持多档时间流速推进、模拟导航固定/跟随飞船视角切换，以及**URL 链接一键分享与自动解析复现**当前航线、舰船、参考系与轨道参数。

### 4. 7 种航行方式与 35 艘现役 / 近未来 / 科幻舰船
- **推进模式与 Δv 预算**：
  - **霍曼参考与快速高能转移（`1.0×`–`20.0×`）**：倍率设定相对于理想霍曼半周期的飞行时间。规划按出发和到达星历求解零圈 Lambert 轨道，使用传播得到的速度计算燃料预算，并可搜索单次无动力引力辅助。停泊和捕获使用拼接圆锥预算或中心天体停泊点模型。气动捕获需要额外的大气模型，历史气动选项按推进制动计算。
  - **变轨 N 体（KSP 风格）**：支持多机动节点手动拉轨（Prograde / Normal / Radial）、10 天体 RK4 多体引力数值积分、3D 停泊轨道环与目标捕获交会检测
  - **恒加速度（Brachistochrone）**：考虑目标实时运动拦截、载具最大亚光速上限三段巡航，以及驾驶舱 / 俯视视角的 **GLSL 真实相对论光行差、洛伦兹收缩与多普勒频移**
  - **三段巡航**：加速至巡航速度、关闭主引擎恒速滑行、翻转减速。可手动设定巡航速度，也可根据载具可用 Δv 自动规划。
  - **曲速（Warp）** / **超空间（Hyperspace）** / **虫洞网络（Dijkstra）**
- **35 艘可选舰船**：
  - **全球现役主力**：长征五号 CZ-5、猎鹰 9 号、猎鹰重型、NASA SLS 阿尔忒弥斯、ULA 火神半人马座、阿丽亚娜 6 号、日本 H3、安加拉 A5、印度 LVM3
  - **远期与近未来深空火箭**：SpaceX 星舰 V3 / V4（含油库补给）、**星舰 V4 + 舱内百吨一次性液氢上面级**、**长征九号 CZ-9（两级复用 + YF-79 液氢级）**、NASA/DARPA DRACO 核热推进舰、蓝色起源新格伦 + 蓝环拖船、普林斯顿直驱聚变 DFD、突破摄星光帆、猎户座核脉冲
  - **经典科幻舰船**：《火星救援》赫尔墨斯号、圣母玛丽亚号、罗西南特号、永恒号、发现号一号、自然选择号、进取号 Enterprise-D / TOS、诺曼底号 SR-2、群星泰坦/巨像/科研船、千年隼号等。

---

## 本地开发与构建

物理计算位于 `src/physics`，提供太阳系星历、开普勒传播、多体引力积分、相对论巡航和轨迹采样。航线策略位于 `src/planning`，负责选择飞行时间、求解转移与交会、检查 Δv。轨迹上的时间、位置和速度由规划结果传给地图和导航。

### 环境要求
- Node.js `>= 22.12`
- `pnpm`

### 安装与运行
```bash
# 安装依赖
pnpm install

# 启动本地开发服务器（默认 http://localhost:9000）
pnpm dev

# 类型检查
pnpm typecheck

# 代码格式化与 Lint 检查
pnpm lint:check

# 生产构建（输出至 dist/spa）
pnpm build
```

### 社区接口与账号

- 游客每分钟可读取 30 次、写入 10 次。Cloudflare 按边缘节点计数，超限返回 HTTP 429 和 `Retry-After`。登录后免除游客读写限额。
- 每个 IPv4 地址或 IPv6 `/64` 网段在数据库中最多注册 3 个账号。注册和登录共用每分钟 10 次的边缘限额。
- 本地使用社区接口时，在 `.dev.vars` 中配置 `ACCOUNT_SECRET`（至少 32 字节的随机值），执行 `pnpm exec wrangler d1 migrations apply starmap-db --local`，构建一次后启动 `pnpm preview`。Quasar 开发服务器会将 `/api` 转发到本地 Worker。
- 生产部署前执行 `pnpm exec wrangler d1 migrations apply starmap-db --remote`。首次部署需在 Cloudflare 设置并保管 `ACCOUNT_SECRET`，后续部署沿用该密钥，以维持已有登录凭据和注册配额。

### 数据与纹理说明
- 星表数据生成脚本位于 [`scripts/build-star-catalog.mjs`](./scripts/build-star-catalog.mjs)，预生成的紧凑星表位于 `public/data/stars-hyg.json`。
- 太阳系行星纹理位于 `public/textures/`。
- 木卫二使用 USGS 的 Voyager / Galileo 全球影像拼图。其余新增卫星影像来自 Celestia Content，各图的署名与许可随 WebP 一起保存。[USGS 木卫二拼图](https://planetarymaps.usgs.gov/mosaic/Europa_Voyager_GalileoSSI_global_mosaic_500m.tif) · [Celestia Content 影像出处](https://github.com/CelestiaProject/CelestiaContent/blob/master/README)
- M31 地图影像将 Hubble PHAT/PHAST 拼图重投影到 DSS2 彩色巡天底图，并在两者间羽化过渡。底图由 STScI/NASA 的 Digitized Sky Survey 提供，CDS 负责着色、HiPS 转换和 TAN 切图。地图去除了 M32 和 M110 的影像叠影，以便按星表三维位置显示这两颗伴星系。[Hubble 拼图及署名](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/) · [DSS 版权与署名](https://archive.stsci.edu/dss/copyright.html) · [CDS HiPS 元数据](https://alasky.cds.unistra.fr/DSS/DSSColor/properties)

---

## 投稿科幻设定

在星图的「星表导览 → 科幻宇宙」或「编辑」可打开 GitHub 投稿指南。欢迎通过 Pull Request 补充作品、天体、航道与星历，每条设定附上可核查的出处。[投稿指南](./CONTRIBUTING.md)

## 开源协议

本项目基于 **Mozilla Public License 2.0 (MPL-2.0)** 协议开源，详见 [LICENSE](./LICENSE)。
