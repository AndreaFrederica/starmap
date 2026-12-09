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
- **真实系外行星与本星系群**：TRAPPIST-1 七行星系、比邻星 b/d、天仓五 e/f、Kepler-186f、Kepler-22b、K2-18 b、LHS 1140 b；大/小麦哲伦云、仙女座星系 M31、三角座星系 M33、M87 等本星系群及河外星系，并支持银河系公转轨道与矮星系晕轨道可视化。
- **经典科幻与游戏星系**：
  - 《挽救计划》阿德里安（天仓五 / 波江座 40）
  - 《星际穿越》卡冈图雅黑洞（米勒 / 曼恩 / 埃德蒙兹行星）
  - 《群星 Stellaris》完整天津四星系（奥林匹斯气态巨星与**联合星 Unity**）、L-星团（7 星系 + 9 纳米世界 + L-星门）、赛博勒克斯阿尔法环形世界、戴森球
  - 《坎巴拉太空计划 KSP》完整 17 天体 Kerbol 星系（含专属程序化星球纹理）
  - 《三体》三体星系、《星际迷航》瓦肯星、《阿凡达》潘多拉、《沙丘》厄拉科斯、《星球大战》塔图因、《光环》致远星

### 3. 8 种参考系（含 KSP Principia 旋转系）与时间演化
- **参考系切换**：日心惯性系、地心惯性系、**地月旋转系**、**日地旋转系**、**日火旋转系**、银河系银道系、本地静止标准（LSR）、飞船随动系。
- **实时时间加速（Time Warp）**：默认暂停在当前历元，支持多档时间流速推进与重置，所有轨道曲线与天体位置随参考系实时变换。

### 4. 6 种推进引擎与 20 艘现实 / 科幻舰船
- **推进模式与 Δv 预算**：
  - **霍曼转移**：支持停泊轨道奥伯特效应与**自动多星引力弹弓寻路**（木星/金星借力）
  - **变轨 N 体（KSP 风格）**：支持多机动节点手动拉轨（Prograde / Normal / Radial）、10 天体 RK4 多体引力数值积分、3D 停泊轨道环与目标捕获交会检测
  - **恒加速度（Brachistochrone）**：考虑目标实时运动拦截、载具最大亚光速上限三段巡航，以及驾驶舱 / 俯视视角的 **GLSL 真实相对论光行差、洛伦兹收缩与多普勒频移**
  - **曲速（Warp）** / **超空间（Hyperspace）** / **虫洞网络（Dijkstra）**
- **20 艘可选舰船**：阿波罗 CSM+S-IVB、SpaceX 星舰 V3 / V4（含油库星舰在轨补给与有效载荷滑块）、旅行者 1 号、帕克太阳探测器、突破摄星、猎户座核脉冲、圣母玛丽亚号、罗西南特号、永恒号、自然选择号、进取号 Enterprise-D / TOS、诺曼底号 SR-2、群星泰坦/巨像/科研船、千年隼号等。

---

## 本地开发与构建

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

### 数据与纹理说明
- 星表数据生成脚本位于 [`scripts/build-star-catalog.mjs`](./scripts/build-star-catalog.mjs)，预生成的紧凑星表位于 `public/data/stars-hyg.json`。
- 太阳系行星纹理位于 `public/textures/`。

---

## 开源协议

本项目基于 **Mozilla Public License 2.0 (MPL-2.0)** 协议开源，详见 [LICENSE](./LICENSE)。
