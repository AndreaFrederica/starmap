# 为星图补充科幻设定

内置星表由 GitHub Pull Request 更新。网站里的「云端星表编辑器」可用来试填坐标、轨道、航线和星历，也可以登录后共享社区条目。要让设定随网站版本内置，请按下面的步骤提交。

## 在 GitHub 上投稿

1. 登录 GitHub，在仓库点 **Fork**，从 `master` 创建分支。[打开仓库](https://github.com/AndreaFrederica/starmap)
2. 找到要补充的作品和星系。在 GitHub 上可以用文件右上的铅笔直接编辑，也可以在本地修改。[打开科幻星表数据](./src/data/fictionCatalog.ts)
3. 提交修改，打开 **Compare & pull request**，目标选 `AndreaFrederica/starmap` 的 `master`。[发起比较](https://github.com/AndreaFrederica/starmap/compare)
4. 在 PR 描述中列出新增或修正的天体、各天体的母星或母行星，以及支持这些关系的作品出处。书籍可写章节和版本，影视可写集数与时间点，游戏可写星表编号或相关任务。贴一张搜索或聚焦截图也方便核对。

## 填写数据

- 每部作品有 `title`、`aliases`、`source` 和 `systems`。说明用自己的话写，尽量使用能直接核查到该条设定的资料链接。
- 恒星系条目依次填写编号、原名、中文名、简介和天体列表。编号使用唯一的全小写短横线命名。更新已有条目时请沿用原编号，以便分享链接继续有效。
- 有真实母星时，在星系条目的最后填 `{ id, source }`。例如《光环》的波江座 ε 使用 `{ id: 'hyg-16496', source: 'https://www.halopedia.org/Epsilon_Eridani_system' }`，前一项示意坐标填 `undefined`。双星系统请注明作品指向的分量。如果作品只明确到整个系统，请在简介里说明星图采用哪个分量作定位。HYG 编号可在紧凑星表条目的首列核对。[查看真实恒星星表](./public/data/stars-hyg.json)
- 如果是同一颗现实天体的作品版本，例如地球，可在星球条目的最后填现实天体编号 `earth`。介绍会出现在现实天体的信息面板，对应的母星使用 `sol`。
- 卫星条目在颜色之后填写母行星编号，并将母行星条目写在前面。作品没有给出相对太阳的位置时，省略坐标即可使用星图示意位置。作品提供了可换算的位置时，填写 `[赤经度数, 赤纬度数, 距离光年]` 并附上来源与换算依据。
- 科幻航道填写两端天体编号及通行时间（秒）。超空间航道使用 `kind: 'hyperlane'`，虫洞还需要填写喉部半径 `throatRadiusKm`。航道支持双向通行。作品中的超空间航道若会随剧本或存档生成，请注明适用条件。提交任务或星历时说明参考系、历元、位置及速度单位。[航道与太阳系数据](./src/data/solarSystem.ts) · [历史任务](./src/data/historicalMissions.ts)

本地验证可执行 `pnpm install`、`pnpm typecheck` 和 `pnpm dev`。在「星表导览 → 科幻宇宙」按作品过滤，确认中英文名称可查，点击后聚焦到预期天体，并核对卫星和母行星的关系。
