# GreedySnake 游戏合集

基于 TypeScript + Webpack 实现的小游戏合集网页应用，支持电脑键盘和手机触屏操控。
目前收录 **贪吃蛇**（复古游戏机主题）、**游龙52式**（情侣扑克牌主题）、**2048**（数字合成益智）、**扫雷**（钢蓝经典推理）、**翻牌配对**（墨绿绒面记忆）、**打砖块**（深蓝霓虹街机）、**生命游戏**（紫罗兰生物荧光）、**五子棋**（暖木色对弈）、**推箱子**（灰岩推箱益智）、**黑白棋**（钴蓝翻转对弈）、**21点**（橙红牌桌博弈），以及 **15 款 3D 游戏**：**小行星**（深空青）、**台球**（青呢）、**切水果**（品红切球）、**弹珠台**（金黄挡板）、**数织**（灰蓝像素画）、**数独**（紫罗兰宫格）、**纸牌接龙**（橙金牌桌）、**弹珠台**（金黄挡板）、**切水果**（品红切球）、**霓虹贪吃蛇**（霓虹柠檬）、**弹跳方块**（暖黄蓄力）、**立体魔方**（电光蓝）、**3D 俄罗斯方块**（靛蓝）、**3D 保龄球**（橙红）、**立体井字棋**（品红）、**3D 堆堆塔**（琥珀）、**隧道跑酷**（玫红）、**3D 空气曲棍球**（宝蓝）、**重力迷宫**（翡翠绿）、**3D 太空侵略者**（紫红）。所有 3D 游戏共用同一套大屏掌机外壳与同一份 three.js，游戏注册表已预留扩展位，后续可继续添加其他小游戏。

## [在线体验](http://greedysnake.zsawxotof.site/)

```bash
npm install
npm run dev
```

浏览器访问 `http://localhost:8080` 即可开始游戏。

## 构建部署

```bash
npm run build        # 开发构建
npm run build:prod   # 生产构建（压缩 + 文件名哈希）
```

打包产物输出到 `dist/` 目录。

## 开发命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动 webpack-dev-server，访问 http://localhost:8080 |
| `npm run build` | 开发构建到 `dist/` |
| `npm run build:prod` | 生产构建到 `dist/`（压缩 + 哈希文件名，产物在 `dist/js/`） |
| `npm run typecheck` | `tsc --noEmit` 类型检查（覆盖 `src` 与 `test`） |
| `npm test` | Vitest 单元测试 + 全注册表冒烟测试 |
| `npm run test:watch` | Vitest 监听模式 |
| `npm run verify:e2e` | 用无头浏览器跑一遍真实页面（需先 `npm run build:prod`） |

## 页面结构

应用分为两个视图，通过 `.show` 类切换：

| 视图 | 说明 |
|------|------|
| **主页** `#homeView` | 游戏选择页：顶部分类筛选芯片，下方是两列卡片墙，点卡片进入对应游戏 |
| **游戏视图** `#gameView` | 顶部为标题条（含 `◀ MENU` 返回主页按钮），下方为游戏内容 |

**主页卡片墙**：宽屏两列、窄屏自动收成一列。每张卡片用所属游戏的强调色做顶部色条与悬停辉光，卡片本身是一个 `GameModule` 的字面投影 —— 图标、名称、英文标题、简介全部来自注册表。分类芯片同样由注册表推导，只列出实际存在的分类；目前共 29 款游戏，**3D 分类已有 12 款**。

- **图标微动效**：贪吃蛇会游动、扑克牌会翻面、地雷旗会招展、打砖块的小球会弹跳……全部纯 CSS `@keyframes` 实现，没有把动画库带进主包
- **最高成绩**：卡片右上角显示该游戏的最佳记录（扫雷是最快用时、翻牌配对是最少步数、游龙52式显示比分、立体魔方是最少步数、3D 堆堆塔是最高层数），没有记录则不显示
- **底部统计**：`共 20 款游戏 · 已创下 N 项纪录`，数字由注册表与存档实时计算，每次回到主页都会重读，刚破的纪录立刻可见

地址栏采用哈希路由：`#/home` 是主页，`#/<游戏id>` 直接进入对应游戏（深链可分享，浏览器后退键可用，未知 id 自动回落到主页）。

## 操作方式

| 操作 | 电脑 | 手机 |
|------|------|------|
| 选择游戏 | 在主页点击游戏卡片 | 同左 |
| 返回主页 | 点击 **◀ MENU** | 同左 |
| 开始游戏 | 按 **START** 键 或 任意方向键 | 点击 **START** 按钮 |
| 控制方向 | 方向键 ↑↓←→ | 点击十字方向键 / 在屏幕上滑动 |
| 加速 | 空格键 / 点击 **A** 按钮 | 点击 **A** 按钮 |
| 减速 | 点击 **B** 按钮 | 点击 **B** 按钮 |
| 暂停/继续 | **START** 键 / **ESC** / **P** | 点击 **START** 按钮 |
| 重启 | Game Over 后点击 **RESTART** | 同左 |
| 开/关机 | 电源按钮 | 同左 |

### 3D 游戏操作速查

| 游戏 | 电脑 | 手机 / 掌机 |
|------|------|-------------|
| 小行星 | `←` `→` 转向、`↑` 推进、空格开火 | ◀ ▶ 转向、▲ 推进、A 开火 |
| 霓虹贪吃蛇 | 方向键 / WASD 转向，Shift / 空格加速 | 十字键转向，A 加速 |
| 弹跳方块 | 空格蓄力，松开起跳 | A 按住蓄力、松开跳跃；点画面同样可蓄力 |
| 立体魔方 | `U` `D` `L` `R` `F` `B` 转层（Shift 反向） | 点贴纸选面，A 顺时针、B 逆时针，SELECT 打乱 |
| 3D 俄罗斯方块 | `←` `→` 移动、`↑` 旋转、`↓` 软降、空格硬降、`V` 视角 | 十字键操作，A 硬降，B 视角 |
| 3D 保龄球 | `←` `→` 瞄准；蓄力时 `←` `→` 加侧旋；空格蓄力，松开出手；`B` 出手 | ◀ ▶ 瞄准/侧旋，A 蓄力，B 出手 |
| 立体井字棋 | 方向键 `↑` `↓` 换层、`←` `→` 转视角；`U` 悔棋、`N` 新局 | 点空格落子，十字键换层/转视角，A 落子，B 悔棋，SELECT 新局 |
| 3D 堆堆塔 | 空格落块，`V` 换视角 | A 落块，B 换视角；点画面也可落块 |
| 隧道跑酷 | 方向键 / WASD 在管道内移动，空格冲刺，Shift 加速 | 十字键移动，A 冲刺，按住 B 加速 |
| 3D 空气曲棍球 | 双人同屏：WASD 控下半场、方向键控上半场；`V` 换视角 | 上 / 下半屏各拖一个挡板；P1 可用十字键，B 换视角 |
| 重力迷宫 | 方向键 / WASD 倾斜迷宫；`R` 重开本关；`V` 换视角 | 十字键倾斜，A 重开本关，B 换视角 |
| 3D 太空侵略者 | `←` `→` 或 A/D 横向移动；空格开火；Shift 护盾 | ◀ ▶ 移动，A 开火，按住 B 护盾 |
| 台球 | 拖动瞄准；按住 A 蓄力松开击球；`←` `→` 微调方向 | 拖动瞄准，按住 A 蓄力松开击球 |
| 切水果 | 手指划过屏幕切球；漏切 3 颗结束 | 划动切球，B 重开 |
| 弹珠台 | 按住 A/B 挥左右挡板击球；撞凸柱得分 | A 左挡板，B 右挡板（按住） |

所有 3D 游戏右上角都有 **「外观」** 按钮：可切换 **复古竖机 / 大屏掌机 / 横式掌机 / 街机柜 / 全幅沉浸**，以及机身配色（经典灰、午夜蓝、米白、霓虹、跟随游戏、自定义颜色）。选择会按游戏记住，切换外壳不会重开当前这一局。

## 掌机外壳

所有游戏共用 `src/ui/console.ts` + `src/style/console.less` 的同一套外壳，只是布局皮肤不同：

- **复古竖机**：贪吃蛇默认外观，屏幕 304×304，保留电源键、START / SELECT、A / B、喇叭格栅与 LED
- **大屏掌机**：所有 3D 游戏默认，屏幕吃掉大部分高度（≥55dvh），控制条固定在底部拇指区
- **横式掌机**：横屏时自动把方向键 / 动作键分居屏幕两侧，屏幕宽度 ≥500px
- **街机柜**：顶部 accent 发光 marquee + 4:3 屏幕 + `perspective` 斜面板，斜面板上的键帽命中区用 `elementFromPoint` 实测过
- **全幅沉浸**：屏幕铺满整个视口（手机竖屏可达 93%），按键变成半透明浮层；右上角「退出」回上一套外壳，「外观 → 隐藏按键」可把浮层收掉只留键盘操作
- **外观切换**：每个 3D 游戏右上角「外观」按钮，外壳与机身配色可独立更换并持久化；贪吃蛇默认仍是复古竖机 + 经典灰机身
- **DOM 舞台适配**：贪吃蛇的 304×304 逻辑舞台用 `createDomStage()` 等比缩放，逻辑坐标与碰撞判定不变；canvas 游戏用 `createStage()` 的 `ResizeObserver` 重算画布，切外壳不会重开当前一局
- **竖屏视野补偿**：透视相机的水平视野随宽高比缩小，`createStage()` 在 `aspect < 1` 时按 `baseFov / aspect^0.35`（上限 78°）补偿垂直视角，横版玩法在竖向全幅下也不会把两侧裁掉
- **贪吃蛇专属**：电源键开关机（关机显示待机时钟）、START 开始/暂停、A 加速、B 减速、LED 呼吸、SELECT 预留

## 贪吃蛇规则

- 蛇每吃到一个食物得 1 分，蛇身增长一节
- 每 10 分升一级，最高等级 10 级
- 等级越高蛇移动越快（速度公式：`300 - (等级-1) × 30` ms）
- 撞墙或撞到自身则 Game Over
- 开局蛇头位于网格中心 (150,150)，初始方向向右，四个方向都有空间，不会一开局就撞墙

## 技术栈

- **语言**：TypeScript 5.9（严格模式）
- **构建**：Webpack 5 + Babel + ts-loader
- **样式**：Less + PostCSS
- **测试**：Vitest + jsdom（单元测试 + 全注册表挂载/销毁冒烟测试）
- **3D**：three.js（12 款 3D 游戏使用，按需动态加载，共用同一个 767 KiB 的 chunk，不进主包）
- **3D 公共层**：`src/games/three-kit.ts`（three 与后处理的唯一静态入口）、`src/games/3d-stage.ts`（渲染器 / 相机 / 后处理 / resize / GPU 释放）、`src/games/3d-mount.ts`（加载占位 / 取消保护 / 失败重试）
- **掌机外壳**：`src/ui/console.ts` + `src/style/console.less`，一套 DOM、多套皮肤，游戏只声明按键与主题色
- **兼容性**：现代浏览器（Chrome 108+）。Webpack 运行时虽降级为 ES5，但业务代码按现代浏览器转译，**不再支持 IE 10**。3D 游戏需要 WebGL 2.0
- **代码分割**：动态 `import()` 会被切成独立 chunk，第三方库按需下载，不进首屏主包

## 公共基建

所有游戏共用 `src/core/` 与 `src/ui/`，新增游戏不用重复造轮子：

| 模块 | 能力 |
|------|------|
| `src/core/loop.ts` | 统一游戏循环：单 rAF、帧间隔截断、页面隐藏自动暂停 |
| `src/core/input.ts` | 统一输入：键盘（方向键 / WASD 归一化）与触屏滑动 |
| `src/core/audio.ts` | WebAudio 程序化音效，15 个内置 8-bit 音色，无音频素材文件 |
| `src/core/storage.ts` | `localStorage` 封装（`gs:` 前缀，异常兜底），用于最高分等存档 |
| `src/core/dispose.ts` | 逆序、幂等的清理动作收拢器 |
| `src/ui/` | 共享按钮 / 面板 / 覆盖层 / 信息条 / 载入占位组件 |
| `src/ui/console.ts` | 掌机外壳：按键声明、外壳/机身切换、外观选择层、`createConsole()` |
| `src/games/3d-stage.ts` | 3D 舞台：渲染器、相机、后处理、`ResizeObserver`、GPU 释放 |
| `src/games/3d-mount.ts` | 3D 异步挂载：加载占位、取消保护、失败重试 |

主题采用 CSS 变量 token（`--gs-accent` 等）。每款游戏声明 `theme` 字段，由外壳统一加挂 `body.theme-*` 并在退出时移除 —— 游戏本身不再操作 `document.body`。掌机外壳另有 `--cn-*` 变量（机身渐变、键帽、屏幕辉光），由机身主题与游戏主题分别写入。

## 项目结构

```
src/
├── index.html          # HTML 模板（主页 + 游戏视图两个容器）
├── index.ts            # 入口文件
├── core/               # 公共基建（循环 / 输入 / 音效 / 存档 / 清理）
│   ├── loop.ts         #   统一游戏循环
│   ├── input.ts        #   统一输入层
│   ├── audio.ts        #   WebAudio 音效引擎
│   ├── storage.ts      #   localStorage 封装
│   └── dispose.ts      #   清理动作收拢器
├── ui/                 # 共享 UI 组件（按钮 / 面板 / 覆盖层 / 信息条 / 载入）
│   ├── index.ts        # 统一导出
│   └── console.ts      # 掌机外壳（按键声明、外壳/机身切换、外观选择层）
├── moduls/             # 游戏模块（注意：目录名拼写如此）
│   ├── App.ts          # 应用外壳（主页渲染、哈希路由、主题托管、游戏挂载/销毁）
│   ├── GameControl.ts  # 贪吃蛇控制器（状态机、游戏循环、输入处理）
│   ├── Snake.ts        # 蛇（移动、碰撞检测）
│   ├── Food.ts         # 食物（随机生成）
│   └── ScorePanel.ts   # 计分板（分数、等级）
├── games/              # 游戏注册表（新增小游戏的扩展点）
│   ├── types.ts        # GameModule / GameInstance / GameCategory 接口定义
│   ├── index.ts        # 游戏清单，追加一项即可上线一款新游戏
│   ├── snake/          # 贪吃蛇游戏模块
│   │   ├── index.ts    # 挂载逻辑与图标
│   │   └── template.ts # 游戏机外壳 HTML 模板
│   ├── game2048/       # 2048 游戏模块（琥珀色主题）
│   │   ├── index.ts    # 挂载逻辑与图标
│   │   ├── template.ts # 棋盘 HTML 模板
│   │   ├── logic.ts    # 棋盘纯逻辑（移动 / 合并 / 死局判定，可单测）
│   │   ├── Game2048.ts # 渲染、输入、音效与存档
│   │   └── style.less  # 琥珀色主题与棋盘样式
│   ├── minesweeper/    # 扫雷游戏模块（钢蓝主题）
│   │   ├── index.ts    # 挂载逻辑与图标
│   │   ├── template.ts # 棋盘 HTML 模板
│   │   ├── logic.ts    # 棋盘纯逻辑（布雷 / 展开 / 插旗 / 胜负判定，可单测）
│   │   ├── Minesweeper.ts # 渲染、输入、计时与存档
│   │   └── style.less  # 钢蓝主题与格子样式
│   ├── memory/         # 翻牌配对游戏模块（墨绿绒面主题）
│   │   ├── index.ts    # 挂载逻辑与图标
│   │   ├── template.ts # 牌阵 HTML 模板
│   │   ├── logic.ts    # 牌堆与配对规则纯逻辑（可单测）
│   │   ├── Memory.ts   # 渲染、翻转、计步与存档
│   │   └── style.less  # 墨绿主题与 3D 翻转样式
│   ├── breakout/       # 打砖块游戏模块（深蓝霓虹主题，物理引擎按需加载）
│   │   ├── index.ts    # 挂载逻辑与图标（异步加载 + 载入占位）
│   │   ├── runtime.ts  # 动态 import('matter-js') 的边界
│   │   ├── template.ts # 画面 HTML 模板
│   │   ├── logic.ts    # 关卡与砖块布局纯逻辑（可单测）
│   │   ├── Breakout.ts # 渲染、物理接入、计分与存档
│   │   └── style.less  # 深蓝主题与画面样式
│   ├── conway/         # 生命游戏模块（紫罗兰生物荧光主题）
│   │   ├── index.ts    # 挂载逻辑与图标
│   │   ├── template.ts # 画面 HTML 模板
│   │   ├── logic.ts    # B3/S23 规则与图案库纯逻辑（可单测）
│   │   ├── Conway.ts   # 渲染、演化控制、辉光与图案放置
│   │   └── style.less  # 紫罗兰主题与画面样式
│   ├── gomoku/         # 五子棋模块（暖木色主题，人机对战）
│   │   ├── index.ts    # 挂载逻辑与图标
│   │   ├── template.ts # 棋盘 HTML 模板
│   │   ├── logic.ts    # 胜负判定与 AI 纯逻辑（极小化极大 + alpha-beta 剪枝）
│   │   ├── Gomoku.ts   # 渲染、落子、悔棋与 AI 调度
│   │   └── style.less  # 暖木色主题样式
│   ├── asteroids/      # 小行星模块（3D，深空青主题，three.js 按需加载）
│   │   ├── index.ts    # 挂载逻辑与图标（异步加载 + 载入占位）
│   │   ├── runtime.ts  # 唯一的 import() 边界
│   │   ├── template.ts # 画面 HTML 模板
│   │   ├── logic.ts    # 飞船运动 / 碰撞 / 陨石分裂纯逻辑（可单测）
│   │   ├── Asteroids.ts # 场景搭建、渲染、粒子、屏幕震动与存档
│   │   └── style.less  # 深空青主题与画面样式
│   ├── neon-snake/     # 霓虹 3D 贪吃蛇模块（柠檬绿主题，所有 3D 游戏共用 three）
│   │   ├── index.ts    # 挂载逻辑与图标（异步加载 + 载入占位）
│   │   ├── runtime.ts  # 唯一的 import() 边界
│   │   ├── template.ts # 画面 HTML 模板
│   │   ├── logic.ts    # 走一步 / 撞墙撞自己 / 食物与速度纯逻辑（可单测）
│   │   ├── NeonSnake.ts # 管状蛇身、辉光、触屏方向键与存档
│   │   └── style.less  # 柠檬绿主题与画面样式
│   ├── jump/           # 弹跳方块（3D，暖黄主题）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 蓄力 / 落点 / 平台间距 / 计分纯逻辑
│   │   ├── Jump.ts     # 抛物线跳跃、相机跟随、平台池
│   │   └── style.less
│   ├── rubik/          # 立体魔方（3D，电光蓝主题）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 54 贴纸状态、12 个转动置换、打乱与复原判定
│   │   ├── Rubik.ts    # 26 个 cubie、转层动画、Raycaster 点选
│   │   └── style.less
│   ├── tetris3d/       # 3D 俄罗斯方块（靛蓝主题）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 10×20 棋盘、7 种方块旋转、消行与计分
│   │   ├── Tetris3D.ts # 两个 InstancedMesh、软降/硬降、视角切换
│   │   └── style.less
│   ├── bowling3d/      # 3D 保龄球（橙红主题）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 瓶位、球路、连锁倒瓶与十局计分
│   │   ├── Bowling3D.ts # 球道、瞄准/侧旋、蓄力出手、相机跟随
│   │   └── style.less
│   ├── qubic/          # 立体井字棋（3D，品红主题）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 4×4×4 棋盘、76 条获胜线、alpha-beta AI
│   │   ├── Qubic.ts    # 64 格 + 棋子 InstancedMesh、点选落子、悔棋
│   │   └── style.less
│   ├── tower3d/        # 3D 堆堆塔（琥珀主题）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 重叠裁切、完美吸附、摆动与计分
│   │   ├── Tower3D.ts  # 塔身 InstancedMesh、吊臂/钢缆、相机上升
│   │   └── style.less
│   ├── tunnel/         # 隧道跑酷（玫红主题）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 管道钳制、圆-矩碰撞、穿环判定与速度曲线
│   │   ├── Tunnel.ts   # 隧道/肋环、障碍/光环、冲刺与加速
│   │   └── style.less
│   ├── airhockey3d/    # 3D 空气曲棍球（宝蓝主题，双人同屏）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 桌面钳制、球门、冰球步进与挡板击球
│   │   ├── AirHockey3D.ts # 双指拖拽、双侧键盘、回合与连胜记录
│   │   └── style.less
│   ├── mazeball/       # 重力迷宫（翡翠绿主题）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 确定性迷宫生成、BFS 寻路、圆-墙碰撞与滚球
│   │   ├── MazeBall.ts # 倾斜输入、迷宫 InstancedMesh、洞/出口与计时
│   │   └── style.less
│   ├── invaders3d/     # 3D 太空侵略者（紫红主题）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 编队行进、子弹命中、护盾能量与波次难度
│   │   ├── Invaders3D.ts # 越肩相机、编队/子弹 InstancedMesh、护盾与爆炸粒子
│   │   └── style.less
│   ├── sokoban/        # 推箱子（灰岩主题）
│   │   ├── index.ts / template.ts
│   │   ├── logic.ts    # 关卡解析、推动判定、胜负与撤销
│   │   ├── levels.ts   # 手工关卡数据
│   │   ├── Sokoban.ts  # 掌机外壳棋盘渲染、步数纪录与关卡推进
│   │   └── style.less
│   ├── reversi/        # 黑白棋（钴蓝主题）
│   │   ├── index.ts / template.ts
│   │   ├── logic.ts    # 夹子翻转、合法点、终局与 minimax AI
│   │   ├── Reversi.ts  # 光标落子、自动跳过、电脑回合调度
│   │   └── style.less
│   ├── blackjack/      # 21点（橙红主题）
│   │   ├── index.ts / template.ts
│   │   ├── logic.ts    # 牌堆、点数弹性、爆牌与庄家规则
│   │   ├── Blackjack.ts # 发牌、要牌停牌、结算与筹码纪录
│   │   └── style.less
│   ├── pool3d/         # 台球（青色主题）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 球-球碰撞、进袋判定与回合切换
│   │   ├── Pool3D.ts   # 桌面渲染、瞄准蓄力击球与进袋纪录
│   │   └── style.less
│   ├── fruit3d/        # 切水果（品红主题）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 抛物线生成、切片求交与连击计时
│   │   ├── Fruit3D.ts  # 轨迹切痕、粒子爆裂与漏切判定
│   │   └── style.less
│   ├── pinball3d/       # 弹珠台（金黄主题）
│   │   ├── index.ts / runtime.ts / template.ts
│   │   ├── logic.ts    # 重力、挡板胶囊碰撞与凸柱弹射
│   │   ├── Pinball3D.ts # 台面渲染、挡板输入与漏球纪录
│   │   └── style.less
│   ├── nonogram/        # 数织（灰蓝主题）
│   │   ├── index.ts / template.ts
│   │   ├── logic.ts    # 行列线索、填涂判定与胜利检查
│   │   ├── levels.ts   # 手工关卡解答数据
│   │   ├── Nonogram.ts # 线索条棋盘渲染与关卡推进
│   │   └── style.less
│   ├── sudoku/          # 数独（紫罗兰主题）
│   │   ├── index.ts / template.ts
│   │   ├── logic.ts    # 求解、唯一解生成与冲突检测
│   │   ├── Sudoku.ts   # 宫格棋盘、数字键盘与计时
│   │   └── style.less
│   ├── solitaire/       # 纸牌接龙（橙金主题）
│   │   ├── index.ts / template.ts
│   │   ├── logic.ts    # Klondike 发牌、移动规则与胜利判定
│   │   ├── Solitaire.ts # 拖拽移牌、翻牌与自动收牌
│   │   └── style.less
│   ├── three-kit.ts    # three 与后处理模块的唯一静态入口（所有 3D 游戏共用）
│   ├── 3d-stage.ts     # 3D 舞台脚手架（渲染器/相机/后处理/resize/GPU 释放）
│   ├── 3d-mount.ts     # 3D 异步挂载（加载占位/取消保护/失败重试）
│   └── dragon52/       # 游龙52式游戏模块（自带粉色主题样式）
│       ├── index.ts    # 挂载逻辑与图标
│       ├── cards.ts    # 52 张牌的数据与特殊事件
│       ├── Dragon52.ts # 洗牌、抽牌、特殊事件、计分、牌堆轨道
│       ├── template.ts # 牌桌 HTML 模板
│       └── style.less  # 粉色主题样式
└── style/
    ├── index.less      # 全局样式（主页、主题 token、响应式）
    ├── console.less    # 掌机外壳与外观选择层
    └── ui.less         # 共享 UI 组件样式

test/                  # Vitest 测试
├── setup.ts            # jsdom 环境补齐（布局偏移、AudioContext 等）
├── core.test.ts        # core 各模块单元测试
├── ui.test.ts          # UI 组件单元测试
├── games-2048.test.ts  # 2048 棋盘合并规则单元测试
├── games-minesweeper.test.ts # 扫雷布雷与展开规则单元测试
├── games-memory.test.ts # 翻牌配对牌堆与配对规则单元测试
├── games-breakout.test.ts # 打砖块关卡与砖块布局单元测试
├── games-conway.test.ts  # 生命游戏 B3/S23 规则与图案库单元测试
├── games-gomoku.test.ts  # 五子棋胜负判定与 AI 决策单元测试
├── games-asteroids.test.ts # 小行星飞船运动、碰撞与陨石分裂单元测试
├── games-neon-snake.test.ts # 霓虹贪吃蛇走步、碰撞与速度单元测试
├── games-jump.test.ts  # 弹跳方块蓄力、落点与平台间距单元测试
├── games-rubik.test.ts # 立体魔方置换、打乱与复原单元测试
├── games-tetris3d.test.ts # 3D 俄罗斯方块形状、消行与计分单元测试
├── games-bowling3d.test.ts # 3D 保龄球瓶位、球路与十局计分单元测试
├── games-qubic.test.ts # 立体井字棋胜负线、AI 与合法性单元测试
├── games-tower3d.test.ts # 3D 堆堆塔重叠、裁切与摆动单元测试
├── games-tunnel.test.ts # 隧道跑酷钳制、碰撞、穿环与速度单元测试
├── games-airhockey3d.test.ts # 空气曲棍球钳制、球门、冰球步进与击球单元测试
├── games-mazeball.test.ts # 重力迷宫生成、寻路、滚球与碰撞单元测试
├── games-invaders3d.test.ts # 太空侵略者编队、子弹命中、护盾与波次单元测试
├── games-sokoban.test.ts # 推箱子解析、推动、胜负与纯函数单元测试
├── games-reversi.test.ts # 黑白棋夹子翻转、合法点、终局与 AI 单元测试
├── games-blackjack.test.ts # 21点牌堆、点数弹性、爆牌与结算单元测试
├── games-pool3d.test.ts # 台球碰撞、进袋、回合与击球单元测试
├── games-fruit3d.test.ts # 切水果抛物线、切片求交、连击与漏切单元测试
├── games-pinball3d.test.ts # 弹珠台重力、挡板碰撞、凸柱弹射与漏球单元测试
├── games-nonogram.test.ts # 数织线索推导、填涂标记与胜利判定单元测试
├── games-sudoku.test.ts # 数独求解、唯一解生成、冲突检测与完成判定单元测试
├── games-solitaire.test.ts # 纸牌接龙发牌、堆叠规则、移动翻牌与胜利判定单元测试
├── games-3d-mount.test.ts # 3D 异步挂载的取消/重试边界测试
└── smoke.test.ts       # 全注册表挂载/销毁冒烟测试
scripts/
├── e2e.mjs             # 无依赖 CDP 脚本：无头浏览器跑真实页面
└── e2e/
    └── 3d-game.mjs     # 3D 公共断言（挂载/主题/WebGL/像素/清理）
```

## 新增一款小游戏

1. 新建 `src/games/<id>/index.ts`，导出一个 `GameModule`：

   ```ts
   const myGame: GameModule = {
     id: 'my-game',
     name: '我的游戏',
     title: 'MY GAME',
     description: '一句话简介',
     icon: '<svg>...</svg>',       // 主页卡片图标
     category: 'puzzle',           // 主页分类筛选：arcade / puzzle / card / board / 3d
     tags: ['单人'],               // 可选
     theme: 'my-game',             // 可选：外壳会自动加挂 body.theme-my-game
     accent: '#ed9b40',            // 主页卡片强调色，须与该主题的 --gs-accent 一致
     mount(container: HTMLElement) {
       container.innerHTML = '<div class="my-game"></div>'
       const loop = new GameLoop({ update: (dt) => { /* ... */ } })
       loop.start()
       return {
         destroy() {
           loop.stop()   // 清理定时器、事件监听
         }
       }
     }
   }
   ```

2. 在 `src/games/index.ts` 中登记：`const games: GameModule[] = [snake, dragon52, myGame]`

3. 主页卡片、游戏标题条、返回主页逻辑都由 `App` 自动处理，无需改动外壳代码。
4. 需要独立主题时，声明 `theme: '<名字>'` 即可 —— 外壳会在挂载时加 `body.theme-<名字>`、退出时移除。**游戏自己不要操作 `document.body`。**
5. 游戏循环、键盘输入、音效、存档一律用 `src/core/`，通用控件用 `src/ui/`，不要重复实现。
6. 需要按键/掌机外壳时用 `createConsole()`（`src/ui/console.ts`），游戏只声明按键与主题色，不要自己写一套按键样式。
7. 3D 游戏优先复用 `createStage()`（渲染器/相机/后处理/resize/释放）与 `mountLazy3d()`（加载/取消/重试），three 只从 `src/games/three-kit.ts` 进入。

### 引入第三方库

第三方库**不能**在 `index.ts` 里静态引入 —— `index.ts` 属于主包，静态引入会让所有访客都下载这个库。正确做法是用动态 `import()` 单独放在 `runtime.ts` 里，并且整个合集只保留一个 three 入口：

```ts
// src/games/<id>/runtime.ts
export async function createGame(container: HTMLElement) {
  const kitSource = await import(/* webpackChunkName: "three" */ '../three-kit')
  const kit: ThreeKit = {
    THREE: kitSource.THREE,
    EffectComposer: kitSource.EffectComposer,
    RenderPass: kitSource.RenderPass,
    UnrealBloomPass: kitSource.UnrealBloomPass,
    OutputPass: kitSource.OutputPass,
    createStage: kitSource.createStage
  }
  mountConsole(container)
  return new Game(container, kit)
}

// src/games/<id>/Game.ts
import type { ThreeKit } from '../three-kit'
export class Game {
  constructor(container: HTMLElement, kit: ThreeKit) { /* ... */ }
}
```

`import type` 不产生运行时依赖；`import()` 会被 webpack 切成独立 chunk 落到 `dist/js/`。**不要在别处再 `import('three')`**：`splitChunks` 关闭了默认 vendor 合并，第二个入口会把 767 KiB 的引擎再复制一份。3D 游戏还应复用 `createStage()` 与 `mountLazy3d()`，不要各写一套渲染器/加载逻辑。

## 收录游戏

### 贪吃蛇

复古游戏机外观的经典贪吃蛇，规则见「游戏规则」一节。

### 游龙52式

两个人的情侣扑克牌游戏，粉红主题，一副 52 张牌：

- **52 张牌** = 4 种花色 × A~K 13 个档位，洗牌后不放回抽取，两人轮流各抽 26 张
  - ♥ 红桃 · **真心话**（A→K 越来越私密）
  - ♠ 黑桃 · **大冒险**
  - ♣ 梅花 · **惩罚**（羞羞的那些都在这里）
  - ♦ 方块 · **奖励**
- **特殊事件**：每抽一张有 22% 概率触发，牌堆上方弹出横幅
  - 龙鳞护体：本次惩罚免除，惩罚牌转为奖励牌
  - 桃花劫：追加一条同类型附加任务
  - 双龙戏珠：立即重抽一张，本张作废
  - 龙抬头：直接加 5 分
  - 龙凤呈祥：双方各加 2 分
- **计分**：♥/♠ 由对方完成，抽牌方 +1 分；♣/♦ 由抽牌方承担，对方 +1 分
- **牌堆轨道**：52 格底牌实时显示已抽的牌，高亮当前牌
- 抽完全部 52 张结算比分，可「再来一局」

### 2048

经典数字合成益智游戏，琥珀色主题：

- **4×4 棋盘**，每回合随机出现一个 2 或 4
- **方向键 / WASD / 触屏滑动** 四向移动，相邻且相同的方块自动合并
- **一次移动中同一行/列最多合并一次**（`2 2 2` 左移得到 `4 2`，不是 `8`）
- **合并规则与得分**都在 `src/games/game2048/logic.ts` 里的纯函数中实现，有独立单元测试覆盖
- **动画**：方块滑动靠 CSS `transform` 过渡，合并时幸存方块弹出、被吸收方块滑过去后淡出，新方块缩放出现 —— 纯 CSS 实现，不引入动画库
- **合成 2048** 弹出胜利提示可继续挑战；**棋盘填满且无法合并**时结算
- **最高分**保存在 `gs:2048.best`

### 扫雷

经典扫雷，钢蓝主题：

- **三档难度**：初级 9×9 / 10 雷、中级 16×16 / 40 雷、高级 30×16 / 99 雷
- **首击永远安全** —— 首次点击时才生成棋盘，那一格及其八邻域都不放雷，所以首击必定展开一片
- **左键翻开**，空白区域连片自动展开并显示相邻雷数；**右键插旗**（手机长按插旗，或切换 🚩 标记模式）
- **计时与计数**：实时显示剩余雷数、用时与该难度的最佳通关时间；切到后台时计时自动暂停
- **胜负**：踩雷则揭开全部雷并标出错插的旗；所有非雷格翻开即胜利，剩余雷自动插旗
- **规则与布雷**在 `src/games/minesweeper/logic.ts` 里的纯函数中实现，有独立单元测试覆盖

### 翻牌配对

经典翻牌记忆游戏，墨绿绒面 + 金色主题：

- **三档难度**：简单 4×4 / 8 对、普通 4×5 / 10 对、困难 4×6 / 12 对
- **3D 翻转**：纯 CSS `transform: rotateY()` + `backface-visibility`，不依赖任何动画库
- **配对判定**：翻开两张牌，牌面相同即配对并保留，不相同则延时翻回
- **计数**：实时显示步数、用时与该难度的最佳步数（步数越少越好）
- **牌面复用**：花色与点数的唯一定义在 `src/ui/cardFace.ts`，与游龙52式共用同一份数据

### 打砖块

经典打砖块，深蓝霓虹主题：

- **三关**：满屏砖阵 → 菱形阵 → 交错阵，球速逐关递增
- **挡板角度控制**：球撞挡板的位置决定出球角度（越靠边角度越大），这是打砖块手感的关键
- **物理引擎按需加载**：`matter-js` 通过 `import()` 动态引入并被 webpack 切成独立 chunk（81 KiB），**主包里不含这个库** —— 只有真正进入打砖块时才会下载
- **载入占位**：物理引擎加载期间显示 `createLoading()` 占位，加载失败有重试入口
- **碎屑粒子**：砖块被击碎时迸出一圈小方块，纯 Canvas 手绘，未引入粒子库
- **规则与关卡**在 `src/games/breakout/logic.ts` 里的纯函数中实现，有独立单元测试覆盖

### 生命游戏

Conway 生命游戏，紫罗兰生物荧光主题：

- **B3/S23 规则**：死细胞恰好 3 个活邻居则诞生，活细胞有 2 或 3 个活邻居则存活
- **48×32 棋盘**，实时显示代数与存活细胞数
- **完整工具栏**：播放 / 暂停、单步、随机填充、清空，以及 1~30 代/秒的速度滑块
- **图案库**：滑翔机、闪灯、方块、蜂巢、蟾蜍、**滑翔机枪** —— 选中后点棋盘即可放置；点格子也能手动编辑
- **辉光效果**：离屏画布一格一像素画好 → `ctx.filter = 'blur()'` 模糊 → `globalCompositeOperation = 'lighter'` 加法叠加，得到真实的 bloom 效果，**零依赖**
- **生灭渐变**：每格保留一个辉光值，向目标缓慢过渡，所以细胞是"亮起/熄灭"而不是突变
- **规则与图案**在 `src/games/conway/logic.ts` 里的纯函数中实现；滑翔机枪的坐标经过模拟验证（会持续发射滑翔机），有独立单元测试

### 五子棋

人机对战的五子棋，暖木色主题：

- **15×15 棋盘**，玩家执黑先行，电脑执白
- **AI 用极小化极大 + alpha-beta 剪枝**：只在已有棋子附近两格内取候选点并按威胁分排序，
  搜索深度按难度分档（简单 2 层 / 普通 4 层 / 困难 6 层），并带 900ms 的时间上限防止卡住界面
- **威胁评估**按"连子数量 × 开放端数"打分（活四 ≫ 冲四 ≫ 活三 ≫ 眠三 ……），
  所以电脑既能自己成棋，也会封堵你的活三、活四
- **悔棋**一次撤掉一整回合（你的一手 + 电脑的一手），回到你的回合
- **胜负判定**：横、竖、两条斜任一方向连成五子即胜，并画出金色连线；棋盘填满算平局
- 空棋盘时电脑直接落天元
- **规则与 AI** 在 `src/games/gomoku/logic.ts` 里的纯函数中实现，有独立单元测试覆盖

### 小行星

3D 太空射击，深空青主题 —— 合集里的第一款 3D 游戏：

- **three.js 按需加载**：`three` 与后处理模块合并成一个 767 KiB 的独立 chunk，**主包里一行 three 代码都没有**，只有真正进入 3D 游戏才会下载；12 款 3D 游戏共用这一份
- **陨石群用 `InstancedMesh`** 渲染，三档大小（大 → 中 → 小）被击碎后分裂
- **操作**：键盘 `←` `→` 转向、`↑` 推进、空格射击；**手机端有同样一组触屏按键**（◀ ▶ 转向、▲ 推进、开火），按住持续转向/推进，长按开火连发
- **飞船惯性**滑行并带阻力，飞出边界从对面回来
- **辉光**：`EffectComposer` + `UnrealBloomPass` + `OutputPass`；爆炸时屏幕震动
- **性能**：像素比封顶 2，`GameLoop` 切页自动暂停
- **规则**在 `src/games/asteroids/logic.ts` 里的纯函数中实现（飞船运动、圆碰撞、陨石分裂、关卡数量），有独立单元测试覆盖；**最高分**存 `gs:asteroids.best`

### 霓虹贪吃蛇

3D 霓虹版贪吃蛇，柠檬绿 / 品红主题：

- **蛇身是真正的 3D 管状体**：每走一步按 `CatmullRomCurve3` + `TubeGeometry` 沿路径重建，所以转弯处是圆滑的霓虹管而不是方块；旧几何体每次手动 `dispose()`，不释放会持续吃显存
- **15×15 棋盘**，`GridHelper` 霓虹格线，食物是自转 + 呼吸的品红光点
- **操作三套**：键盘方向键 / WASD、手机上的四个方向键、在画面上滑动
- **加速**：按住 Shift / 空格 / 掌机 A 键冲刺，消耗顶部能量条，松开自动恢复；加速时蛇身辉光增强、蛇头放大
- **规则**：吃到光点 +10 分并变长，每 5 个光点提一档速度（有下限）；撞墙或撞到自己就结束；把棋盘占满则通关
- **与经典 2D 贪吃蛇一致的边界处理**：不吃食物时尾巴会让位，所以可以走进当前尾巴那一格
- **辉光**：`EffectComposer` + `UnrealBloomPass` + `OutputPass`
- **与其余 3D 游戏共用同一份 three.js**：所有 3D 游戏都对 `src/games/three-kit.ts` 做一次动态 `import()`，产物里 three 只有一个 chunk
- 规则在 `src/games/neon-snake/logic.ts` 里的纯函数中实现，有独立单元测试覆盖；**最高分**存 `gs:neon-snake.best`

### 弹跳方块

3D 蓄力跳跃，暖黄主题：

- **按住 A / 空格 / 画面蓄力，松开起跳**；蓄力越久跳得越远、越高
- 落在平台中心判定 **perfect**，累积连击并加分；落空或跳出边缘即结束
- 平台间距随连击提升但始终在可达范围内，不会出现必输间距
- 相机平滑跟随、落地光环、力量条与 SCORE / BEST / COMBO 信息条
- 规则在 `src/games/jump/logic.ts` 里的纯函数中实现，有独立单元测试覆盖；**最高分**存 `gs:jump.best`

### 立体魔方

真正的 3D 魔方，电光蓝主题：

- **3×3×3 / 54 贴纸**：12 个基本转动由 3D 坐标模型生成置换表，四次转动回到原状态
- **点贴纸选面转层**（Raycaster 命中），拖动旋转整体视角；A 顺时针、B 逆时针、SELECT 重新打乱
- 自动打乱 20 步，**计时 + 步数**双记录；最少步数存 `gs:rubik.best`
- 26 个 cubie 用 vertex colors + 共享材质，≤30 draw calls；转层用临时 pivot `attach` 回场景
- 规则在 `src/games/rubik/logic.ts` 里的纯函数中实现，有独立单元测试覆盖

### 3D 俄罗斯方块

立体井中的俄罗斯方块，靛蓝主题：

- **10×20 单层规则 + 自由视角**：B 键在正视 / 左斜 / 右斜之间切换，方便看堆叠高度
- 7 种方块 × 4 个预计算旋转态；`←` `→` 移动、`↑` 旋转、`↓` 软降、A 硬降
- **两个 `InstancedMesh`**（锁定 200 格 + 活动 4 格），只在移动/旋转/锁定/生成时更新矩阵与颜色，draw calls 仅 2
- 消行、等级、分数与下落速度阶梯；**最高分**存 `gs:tetris3d.best`
- 规则在 `src/games/tetris3d/logic.ts` 里的纯函数中实现，有独立单元测试覆盖

### 3D 保龄球

球道保龄球，橙红主题：

- **10 瓶三角瓶位 + 24 米球道 + 沟槽**，直接命中会连锁撞倒相邻的瓶
- `←` `→` 瞄准；**按住 A 蓄力，蓄力时 `←` `→` 加侧旋**；松手出手，B 快速出手
- **标准十局计分**：全中看后两球、补中看后一球、第十局最多三球，满分 300
- 相机跟随球路、倒瓶动画、力量条与 AIM / SPIN 状态；**最高分**存 `gs:bowling3d.best`
- 规则在 `src/games/bowling3d/logic.ts` 里的纯函数中实现，有独立单元测试覆盖

### 立体井字棋

4×4×4 立体井字棋，品红主题：

- **76 条获胜线**：三条轴、面对角线、空间对角线，任意方向连成四子即胜
- **点击空格落子**，拖动旋转视角，`↑` `↓` 切换当前层高亮
- A 落子、B 悔棋、SELECT 新局；获胜时四连子变金色并画出金线
- **AI 带 alpha-beta 剪枝 + 候选裁剪**；一步胜负在全部空格上检查，不会被裁剪漏掉
- 最高连胜存 `gs:qubic.best`；规则与 AI 在 `src/games/qubic/logic.ts` 中，有独立单元测试覆盖

### 3D 堆堆塔

落块堆塔，琥珀主题：

- 方块在吊臂上来回摆动，**按 A / 点画面落块**
- 偏心落块按**区间交集**裁切，塔身越来越窄；中心命中 perfect：吸附、略微增宽、连击加分
- 完全错开或重叠宽度低于下限即结束
- 相机随塔高上升，B 键切换视角；吊臂与钢缆跟随活动块
- 最高层数存 `gs:tower3d.best`；规则在 `src/games/tower3d/logic.ts` 中，有独立单元测试覆盖

### 隧道跑酷

霓虹管道跑酷，玫红主题：

- **自动前进**：在圆形管道内左右 / 上下移动，躲开方块与横杆障碍，穿过青色光环得分
- 方向键 / WASD 在管道内移动；**空格 / A 冲刺**（短暂无敌，3 秒冷却），**Shift / 按住 B 加速**
- 距离越远速度越快、障碍间距越短；相机随玩家轻微偏移并带少量侧倾
- 碰撞用圆-矩形检测，障碍在**穿过玩家平面**时结算，不会因为帧率漏判
- HUD：DIST / BEST / RINGS / SPEED 与冲刺冷却条；**最远距离**存 `gs:tunnel.best`
- 规则在 `src/games/tunnel/logic.ts` 里的纯函数中实现，有独立单元测试覆盖

### 3D 空气曲棍球

双人同屏空气曲棍球，宝蓝主题：

- **双人同屏**：上半屏拖上方粉色挡板、下半屏拖下方蓝色挡板；键盘 WASD 与方向键各控一边
- 冰球在桌面反弹，挡板沿法线反射并叠加自身速度；先得 7 分获胜
- 每次挡板击球累积 **RALLY**，最长拍数存 `gs:airhockey3d.best`
- 3D 桌面、球门、挡板与冰球全部程序化几何；B 键在俯视与斜视之间切换
- 规则在 `src/games/airhockey3d/logic.ts` 里的纯函数中实现，有独立单元测试覆盖

### 重力迷宫

倾斜迷宫滚球，翡翠绿主题：

- **三关递进**：9×9 → 11×11 → 13×13，每关由确定性回溯算法生成，洞只放在唯一解路径之外，保证可通关
- 方向键 / WASD / 掌机十字键倾斜迷宫，球受重力滚动、撞墙反弹、带阻尼与速度上限
- 掉进洞会回到本关起点并累计 **FALLS**；到达出口自动进入下一关
- 计时从第一关开始持续累计，三关通关记录总用时，最快时间存 `gs:mazeball.best`
- A 重开本关、B 切换俯视 / 斜视；迷宫会随倾斜轻微转动作为反馈
- 规则在 `src/games/mazeball/logic.ts` 里的纯函数中实现，有独立单元测试覆盖

### 3D 太空侵略者

地面推进式太空射击，紫红主题：

- **不是自由飞行**：玩家固定在自己的轨道上左右移动，敌方编队从远端一步步逼近，碰边反弹后整队向前推进
- 编队剩余越少行进越快；越线的编队会直接突破防线，所以不能一直躲
- **A 开火**（按住连射，有射速冷却）、**B 按住护盾**：护盾消耗能量条，松手回复，耗尽后必须松手才能重新充能
- 敌方每列最靠前的敌人开火，子弹是黄色圆球；命中机身掉一条命（共 3 条），击毁全部敌人进入下一波，波次越高行列越多、射速越快
- 最高分存 `gs:invaders3d.best`，HUD 显示 SCORE / WAVE / LIVES / BEST
- 规则在 `src/games/invaders3d/logic.ts` 里的纯函数中实现，有独立单元测试覆盖

### 推箱子

灰岩主题的经典推箱益智，掌机外壳：

- **目标**：把所有箱子推到目标点（虚线格）上，步数越少越好
- **操作**：十字键 / WASD / 触屏滑动移动；A 撤销上一步；B 重开本关；通关后进入下一关（共 5 关手工关卡）
- 箱子只能推不能拉，背后是墙或另一箱时推不动；撤销栈无步数上限
- 最高纪录存 `gs:sokoban.best`（最少通关步数），卡片显示「N步」
- 规则在 `src/games/sokoban/logic.ts` 的纯函数中实现，有独立单元测试覆盖

### 黑白棋

钴蓝主题的经典翻转棋，掌机外壳：

- **目标**：终局时己方棋子数多于对方；落子必须夹住对方棋子并翻转
- **操作**：十字键 / WASD 移动光标，A 落子（可落点有钴蓝小点提示），B 重开；直接点击棋盘格子也可落子
- 无子可下自动跳过；双方连续无子可下即终局
- 电脑 AI 用位置权重（占角好、角旁 X 位差）+ 机动性，minimax + alpha-beta 搜索
- 最高纪录存 `gs:reversi.best`（最多己方棋子数），卡片显示「N子」
- 规则在 `src/games/reversi/logic.ts` 的纯函数中实现，有独立单元测试覆盖

### 21点

橙红主题的牌桌博弈，掌机外壳：

- **目标**：点数尽量接近 21 且不爆牌；A 要牌、B 停牌；START 开局（每局下注 100 筹码，起始 1000）
- 开局 Blackjack（A + 10 点牌）按 1.5 倍赔付；庄家不足 17 必须牌、爆牌即输
- 庄家暗牌停牌前隐藏，结算时翻开；平局退还下注
- 筹码归零自动重置；最高筹码纪录存 `gs:blackjack.best`，卡片显示「N筹码」
- 规则在 `src/games/blackjack/logic.ts` 的纯函数中实现，有独立单元测试覆盖

### 台球

青呢 3D 桌球，掌机外壳：

- **目标**：拖动瞄准、按住 A 蓄力（力度条增长）松开击球，把 15 颗彩球打进 6 个袋口
- 球-球碰撞是沿连心线的确定性弹性传递；库边反弹带衰减；袋口附近库边不拦球
- 白球进袋自动重置回开球点（犯规不扣分）；进袋数即得分
- 键盘 `←` `→` 微调瞄准方向，空格蓄力，Enter 收杆
- 最高纪录存 `gs:pool3d.best`（单局最多进袋），卡片显示「N球」
- 规则在 `src/games/pool3d/logic.ts` 的纯函数中实现，有独立单元测试覆盖

### 切水果

品红主题的 3D 切球街机，掌机外壳：

- **目标**：手指划过飞起的彩球将其切开，连击得分；漏切 3 颗结束
- 水果从桌面向上抛（抛物线），轨迹切痕实时绘制，切中爆出同色粒子
- 1.1 秒内连续切中累计连击（10 × 连击数），超窗重置
- 键盘也可切：鼠标/手指在屏幕上划动即切痕；B 重开
- 最高纪录存 `gs:fruit3d.best`（单局最高分），卡片显示分数
- 规则在 `src/games/fruit3d/logic.ts` 的纯函数中实现，有独立单元测试覆盖

### 弹珠台

金黄主题的 3D 挡板弹珠，掌机外壳：

- **目标**：按住 A/B 挥动左右挡板把球击起，撞三个金色凸柱得分（每次 100 分），三颗球用完结束
- 重力 + 库边反弹 + 挡板胶囊碰撞（挥击给球上抛加成）+ 凸柱法线弹射，全部纯几何手写
- 球落底漏掉扣一颗，自动从顶部重新发球；游戏结束后按 B 重开
- 最高纪录存 `gs:pinball3d.best`（单局最高分），卡片显示分数
- 规则在 `src/games/pinball3d/logic.ts` 的纯函数中实现，有独立单元测试覆盖

### 数织

灰蓝主题的像素画推理，掌机外壳：

- **目标**：根据行列数字线索填涂格子，还原隐藏图案；填对全部格子即通关
- 点击格子填涂（再点取消）；B 在光标处标记 ✕（排除格）；十字键移动光标，A 填涂
- 行列线索条围绕棋盘：一行/列填满正确时线索划掉（灰蓝删除线）
- 共 4 关手工关卡（5×5 十字/钻石、10×10 圆与环），通关进入下一关，START 重开
- 最高纪录存 `gs:nonogram.best`（最远关卡），卡片显示「N关」
- 规则在 `src/games/nonogram/logic.ts` 的纯函数中实现，有独立单元测试覆盖

### 数独

紫罗兰主题的 9×9 宫格推理，掌机外壳：

- **目标**：把 1-9 填入空格，使每行/每列/每宫都不重复；全部填对即完成
- 点击格子选中（紫罗兰光标），点下方数字键盘填数（键盘显示剩余数量）；A 清除当前格，B 换题
- 键盘 1-9 直接填、Backspace 清除；十字键移动光标
- 填出重复时格子变红提示；题目由回溯生成器现场生成，**保证唯一解**，四档难度（简单/中等/困难/大师）递进
- 完成显示用时；最快通关纪录存 `gs:sudoku.best`，卡片显示「N秒」
- 规则在 `src/games/sudoku/logic.ts` 的纯函数中实现（求解器 + 唯一解挖洞生成器），有独立单元测试覆盖

### 纸牌接龙

橙金主题的经典 Klondike 接龙，掌机外壳：

- **目标**：把 52 张牌按花色升序收入右上角四个基础堆（A→K），全部收齐即通关
- 牌库翻牌（A 或点牌库）、废牌回收； tableau 列按降序红黑交替堆叠，空列只放 K
- 拖拽移牌：waste/tableau 顶牌或整段拖到目标列/基础堆；移走牌后自动翻开新顶牌
- 可自动收入基础堆的顶牌会随每次移动自动收牌；步数与用时统计
- 最少步数纪录存 `gs:solitaire.best`，卡片显示「N步」
- 规则在 `src/games/solitaire/logic.ts` 的纯函数中实现，有独立单元测试覆盖

## 作者

ZhangShuang
