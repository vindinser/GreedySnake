# GreedySnake 游戏合集

基于 TypeScript + Webpack 实现的小游戏合集网页应用，支持电脑键盘和手机触屏操控。
目前收录 **贪吃蛇**（复古游戏机主题）、 **游龙52式**（情侣扑克牌主题）、 **2048**（数字合成益智）、 **扫雷**（钢蓝经典推理）、 **翻牌配对**（墨绿绒面记忆）、 **打砖块**（深蓝霓虹街机）、 **生命游戏**（紫罗兰生物荧光）、 **五子棋**（暖木色对弈）、 **小行星**（3D 深空青）与 **霓虹贪吃蛇**（3D 霓虹柠檬），游戏注册表已预留扩展位，后续可继续添加其他小游戏。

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

**主页卡片墙**：宽屏两列、窄屏自动收成一列。每张卡片用所属游戏的强调色做顶部色条与悬停辉光，卡片本身是一个 `GameModule` 的字面投影 —— 图标、名称、英文标题、简介全部来自注册表。分类芯片同样由注册表推导，只列出实际存在的分类，将来加了 3D 游戏「3D」芯片会自动出现。

- **图标微动效**：贪吃蛇会游动、扑克牌会翻面、地雷旗会招展、打砖块的小球会弹跳……全部纯 CSS `@keyframes` 实现，没有把动画库带进主包
- **最高成绩**：卡片右上角显示该游戏的最佳记录（扫雷是最快用时、翻牌配对是最少步数、游龙52式显示比分），没有记录则不显示
- **底部统计**：`共 8 款游戏 · 已创下 N 项纪录`，每次回到主页都会重读，刚破的纪录立刻可见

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

## 游戏机功能

- **电源键**：开关机，关机后显示待机时钟页面
- **START 键**：开始游戏 / 暂停 / 继续
- **SELECT 键**：预留功能键
- **A 按钮**：加速模式
- **B 按钮**：恢复正常速度
- **LED 指示灯**：开机时常亮并呼吸闪烁

## 游戏规则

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
- **3D**：three.js（小行星与霓虹贪吃蛇使用，按需动态加载，两个游戏共用同一个 765 KiB 的 chunk，不进主包）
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

主题采用 CSS 变量 token（`--gs-accent` 等）。每款游戏声明 `theme` 字段，由外壳统一加挂 `body.theme-*` 并在退出时移除 —— 游戏本身不再操作 `document.body`。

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
│   ├── neon-snake/     # 霓虹 3D 贪吃蛇模块（柠檬绿主题，与小行星共用 three）
│   │   ├── index.ts    # 挂载逻辑与图标（异步加载 + 载入占位）
│   │   ├── runtime.ts  # 唯一的 import() 边界
│   │   ├── template.ts # 画面 HTML 模板
│   │   ├── logic.ts    # 走一步 / 撞墙撞自己 / 食物与速度纯逻辑（可单测）
│   │   ├── NeonSnake.ts # 管状蛇身、辉光、触屏方向键与存档
│   │   └── style.less  # 柠檬绿主题与画面样式
│   ├── three-kit.ts    # three 与后处理模块的唯一静态入口（两个 3D 游戏共用）
│   └── dragon52/       # 游龙52式游戏模块（自带粉色主题样式）
│       ├── index.ts    # 挂载逻辑与图标
│       ├── cards.ts    # 52 张牌的数据与特殊事件
│       ├── Dragon52.ts # 洗牌、抽牌、特殊事件、计分、牌堆轨道
│       ├── template.ts # 牌桌 HTML 模板
│       └── style.less  # 粉色主题样式
└── style/
    ├── index.less      # 全局样式（主页、贪吃蛇游戏机、主题 token、响应式）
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
└── smoke.test.ts       # 全注册表挂载/销毁冒烟测试
scripts/
└── e2e.mjs             # 无依赖 CDP 脚本：无头浏览器跑真实页面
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

### 引入第三方库

第三方库**不能**在 `index.ts` 里静态引入 —— `index.ts` 属于主包，静态引入会让所有访客都下载这个库。正确做法是用动态 `import()` 单独放在 `runtime.ts` 里：

```ts
// src/games/<id>/runtime.ts
export async function createGame(container: HTMLElement) {
  const THREE = await import(/* webpackChunkName: "three" */ 'three')
  return new Game(container, THREE)
}

// src/games/<id>/Game.ts
import type * as THREE_NS from 'three'   // 类型导入，编译期擦除，不产生运行时依赖
export class Game {
  constructor(container: HTMLElement, THREE: typeof THREE_NS) { /* ... */ }
}
```

`import type` 不产生运行时依赖；`import()` 会被 webpack 切成独立 chunk 落到 `dist/js/`。用 `webpackChunkName` 给 chunk 命名，产物目录才可读。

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

3D 太空射击，深空青主题 —— 第一款也是目前唯一的 three.js 游戏：

- **three.js 按需加载**：`three` 与后处理模块合并成一个 765 KiB 的独立 chunk，**主包里一行 three 代码都没有**，只有真正进入小行星才会下载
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
- **规则**：吃到光点 +10 分并变长，每 5 个光点提一档速度（有下限）；撞墙或撞到自己就结束；把棋盘占满则通关
- **与经典 2D 贪吃蛇一致的边界处理**：不吃食物时尾巴会让位，所以可以走进当前尾巴那一格
- **辉光**：`EffectComposer` + `UnrealBloomPass` + `OutputPass`
- **与「小行星」共用同一份 three.js**：两个 3D 游戏都对 `src/games/three-kit.ts` 做一次动态 `import()`，产物里 three 只有一个 chunk
- 规则在 `src/games/neon-snake/logic.ts` 里的纯函数中实现，有独立单元测试覆盖；**最高分**存 `gs:neon-snake.best`

## 作者

ZhangShuang
