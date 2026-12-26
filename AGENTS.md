# AGENTS.md

## Project Overview

Browser mini-game collection (currently: Greedy Snake, 游龙52式, 2048, 扫雷, 翻牌配对, 打砖块, 生命游戏, 五子棋, 推箱子, 黑白棋, 21点, 台球, 切水果, 弹珠台, 数织, 数独, 纸牌接龙, 打地鼠, 射箭, 3D打地鼠, 吃豆人, 滑动拼图, 连连看, 节奏打拍, 3D赛车, 消消乐, 迷宫跑, 小行星, 霓虹贪吃蛇, 弹跳方块, 立体魔方, 3D 俄罗斯方块, 3D 保龄球, 立体井字棋, 3D 堆堆塔, 隧道跑酷, 3D 空气曲棍球, 重力迷宫, 3D 太空侵略者) — TypeScript + webpack, no backend, no framework. DOM manipulation via `document.querySelector` and `offsetLeft/offsetTop`.

## Quick Start

```bash
npm install
npm run dev         # webpack-dev-server on localhost:8080
npm run build       # development build to dist/
npm run build:prod  # production build to dist/ (minified, hashed filenames)
npm run typecheck   # tsc --noEmit -p tsconfig.test.json
npm test            # vitest run (unit + smoke tests)
npm run test:watch  # vitest in watch mode
npm run verify:e2e  # headless-browser E2E over dist/ (needs `npm run build:prod` first)
```

## Architecture

Entry: `src/index.ts` → instantiates `App`.

Two views live in `src/index.html` and are toggled by the `show` class: the home page (`#homeView`, game picker) and the game view (`#gameView`, title bar + `#gameContent` mount point).

`App` (`src/moduls/App.ts`) renders the home page from the game registry, owns the hash route, and is the only place allowed to touch `document.body` theme classes.

### Home page — card wall + category filter

The home page is a **two-column card wall** (`grid-template-columns: repeat(2, minmax(0, 1fr))`, collapsing to one column at 560 px). Each card is a literal projection of its `GameModule`: `icon`, `name`, `title`, `description`, and `accent` — the shell sets `--card-accent` / `--card-glow` inline so hover lift, the top colour bar and the glow all use that game's colour.

The category chips are **derived from the registry**, not hard-coded: `App.renderFilters()` collects the `category` values actually in use and emits chips in `CATEGORY_LABELS` order, so the 「3D」chip appears by itself once a game declares `category: '3d'`. Filtering toggles `game-card--hidden` and replays a staggered `card-enter` animation on the cards that come back.

**Icon micro-animations use hook classes, not per-game CSS.** A game only marks which part of its `ICON` should move (`<g class="ic-flip">`, `ic-crawl`, `ic-pulse`, `ic-wave`, `ic-bounce`, `ic-blink`); every `@keyframes` lives once in `src/style/index.less`. The game module still owns only "what my icon looks like" — "how icons move" belongs to the home shell, so changing an effect touches one file.

**Highest scores are declared per game, not formatted by the shell.** `GameModule.record = { key, format(value) }` lets each game read its own storage shape (扫雷 picks the fastest of three difficulties, 翻牌配对 the fewest moves, 游龙52式 renders `p0:p1`). The shell only renders the resulting short string as an accent-coloured pill on the card and counts how many games have one for the footer line. `refreshRecords()` re-reads on every return to the home page.

### Shared core — `src/core/`

Every game builds on these instead of re-implementing timers, input, audio and persistence.

| Module | Exports | Notes |
|---|---|---|
| `core/loop.ts` | `GameLoop` | Single `requestAnimationFrame`; `dt` clamped to `maxDelta` (0.05 s); auto-pause when the tab is hidden, auto-resume only if the pause was caused by hiding |
| `core/input.ts` | `InputManager`, `Direction` | Keyboard (`onKey` / `onAnyKey` / `onDirection`) and pointer swipe (`onSwipe`); directions are normalised to `up`/`down`/`left`/`right` from arrow keys **and** WASD; every subscription returns an unsubscribe function |
| `core/audio.ts` | `audio`, `AudioEngine`, `SfxSpec` | WebAudio synthesis, no audio asset files; 15 built-in 8-bit sounds (`click/move/eat/coin/flip/place/clear/boom/win/lose/laser/explode/blip/select/error`); games may `define()` their own; mute state persists |
| `core/storage.ts` | `storage` | `localStorage` behind a `gs:` prefix, JSON-serialised, silently falls back when storage is unavailable |
| `core/dispose.ts` | `DisposableGroup` | Reverse-order, idempotent disposer collection |

### Shared UI — `src/ui/`

`createButton` / `createPanel` / `createOverlay` / `createHud` / `createLoading` — all styled from the CSS custom properties in `src/style/index.less` via `src/style/ui.less`. Use these instead of hand-rolling buttons and panels.

`createConsole` (`src/ui/console.ts` + `src/style/console.less`) is the shared handheld shell for every keyboard/touch game. Five shells, one DOM: `portrait` / `hybrid` / `wide` / `arcade` (4:3 screen on a tilted panel) / `immersive` (full-viewport screen, translucent floating keys). Controllers only ever touch `.cn-stage`, `.cn-key[data-dir]` and `.cn-key[data-hold]`; the shell never branches on game logic. `immersive` needs **no** `body` class and no `overflow: hidden` — it is `position: fixed` on its own root plus two floating buttons (`外观` and `退出`), so leaving the game cannot leave the page locked.

### Game registry

| File | Responsibility |
|---|---|
| `src/games/types.ts` | `GameModule` / `GameInstance` / `GameCategory` — the extension point for new games |
| `src/games/index.ts` | Game registry — add a game by appending one entry here |
| `src/games/snake/index.ts` | Snake game module: injects the console template, owns the `GameControl` lifecycle |
| `src/games/snake/template.ts` | Snake console HTML template |
| `src/games/dragon52/index.ts` | 游龙52式 game module: injects the card template, declares `theme: 'dragon52'` |
| `src/games/dragon52/cards.ts` | 52 card definitions (4 suits × 13 ranks), special-event table |
| `src/games/dragon52/Dragon52.ts` | 游龙52式 controller: shuffle, draw, special events, scoring, deck track |
| `src/games/dragon52/template.ts` | 游龙52式 HTML template |
| `src/games/dragon52/style.less` | 游龙52式 styles (imported by the module, pink theme) |
| `src/games/game2048/index.ts` | 2048 game module: injects the board template, declares `theme: '2048'` |
| `src/games/game2048/logic.ts` | 2048 board logic as pure functions (move / merge / dead-board) — no DOM, unit-testable |
| `src/games/game2048/Game2048.ts` | 2048 controller: rendering, input, SFX, high score |
| `src/games/game2048/style.less` | 2048 styles (imported by the module, amber theme) |
| `src/games/minesweeper/index.ts` | 扫雷 game module: injects the board template, declares `theme: 'minesweeper'` |
| `src/games/minesweeper/logic.ts` | 扫雷 board logic as pure functions (mine placement / flood-fill reveal / flagging / win check) |
| `src/games/minesweeper/Minesweeper.ts` | 扫雷 controller: rendering, pointer input, timer, high scores |
| `src/games/minesweeper/style.less` | 扫雷 styles (imported by the module, steel-blue theme) |
| `src/games/memory/index.ts` | 翻牌配对 game module: injects the board template, declares `theme: 'memory'` |
| `src/games/memory/logic.ts` | 翻牌配对 deck + matching rules as pure functions |
| `src/games/memory/Memory.ts` | 翻牌配对 controller: rendering, flip animation, move counting, high scores |
| `src/games/memory/style.less` | 翻牌配对 styles (imported by the module, green-felt theme, 3D flip) |
| `src/games/breakout/index.ts` | 打砖块 game module: async mount with a loading placeholder, declares `theme: 'breakout'` |
| `src/games/breakout/runtime.ts` | The dynamic-`import()` boundary for `matter-js` — the only place the physics engine is referenced |
| `src/games/breakout/logic.ts` | 打砖块 level + brick-layout logic as pure functions |
| `src/games/breakout/Breakout.ts` | 打砖块 controller: canvas rendering, matter.js bodies, scoring, high score |
| `src/games/breakout/style.less` | 打砖块 styles (imported by the module, neon-blue theme) |
| `src/games/conway/index.ts` | 生命游戏 game module: injects the board template, declares `theme: 'life'` |
| `src/games/conway/logic.ts` | 生命游戏 B3/S23 rules + the classic pattern library as pure functions |
| `src/games/conway/Conway.ts` | 生命游戏 controller: canvas rendering, evolution loop, bloom, pattern placement |
| `src/games/conway/style.less` | 生命游戏 styles (imported by the module, violet bioluminescent theme) |
| `src/games/gomoku/index.ts` | 五子棋 game module: injects the board template, declares `theme: 'gomoku'` |
| `src/games/gomoku/logic.ts` | 五子棋 win detection + minimax with alpha-beta pruning as pure functions |
| `src/games/gomoku/Gomoku.ts` | 五子棋 controller: canvas rendering, move history, undo, AI scheduling |
| `src/games/gomoku/style.less` | 五子棋 styles (imported by the module, warm-wood theme) |
| `src/games/asteroids/index.ts` | 小行星 game module: async mount with a loading placeholder, declares `category: '3d'` and `theme: 'asteroids'` |
| `src/games/asteroids/runtime.ts` | The **only** `import()` boundary for three.js |
| `src/games/three-kit.ts` | The **only** static entry for `three` + postprocessing modules, **shared by every 3D game** — one dynamic import, one chunk |
| `src/games/asteroids/logic.ts` | 小行星 ship physics, collision and asteroid-splitting logic as pure functions |
| `src/games/asteroids/Asteroids.ts` | 小行星 controller: three.js scene, InstancedMesh, bloom, particles, screen shake |
| `src/games/asteroids/style.less` | 小行星 styles (imported by the module, deep-space teal theme) |
| `src/games/neon-snake/index.ts` | 霓虹贪吃蛇 game module: async mount, `category: '3d'`, `theme: 'neon'` |
| `src/games/neon-snake/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/neon-snake/logic.ts` | 霓虹贪吃蛇 step/collision/food/speed rules as pure functions |
| `src/games/neon-snake/NeonSnake.ts` | 霓虹贪吃蛇 controller: CatmullRomCurve3 + TubeGeometry body, bloom, touch d-pad |
| `src/games/neon-snake/style.less` | 霓虹贪吃蛇 styles (imported by the module, neon-lime theme) |
| `src/games/jump/index.ts` | 弹跳方块 game module: async mount, `category: '3d'`, `theme: 'jump'` |
| `src/games/jump/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/jump/logic.ts` | 弹跳方块 charge-to-jump, landing, platform generation and scoring rules as pure functions |
| `src/games/jump/Jump.ts` | 弹跳方块 controller: hold-to-charge, parabolic jump, camera follow, platform pool, bloom |
| `src/games/jump/style.less` | 弹跳方块 styles (imported by the module, warm-yellow theme) |
| `src/games/rubik/index.ts` | 立体魔方 game module: async mount, `category: '3d'`, `theme: 'rubik'` |
| `src/games/rubik/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/rubik/logic.ts` | 立体魔方 54-sticker state, 12 generated move permutations, scramble and solved check as pure functions |
| `src/games/rubik/Rubik.ts` | 立体魔方 controller: 26 vertex-coloured cubies, layer pivot animation, Raycaster face picking, move/timer records |
| `src/games/rubik/style.less` | 立体魔方 styles (imported by the module, electric-blue theme) |
| `src/games/tetris3d/index.ts` | 3D 俄罗斯方块 game module: async mount, `category: '3d'`, `theme: 'tetris3d'` |
| `src/games/tetris3d/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/tetris3d/logic.ts` | 3D 俄罗斯方块 10×20 board, 7 shapes × 4 rotations, line clear and scoring as pure functions |
| `src/games/tetris3d/Tetris3D.ts` | 3D 俄罗斯方块 controller: two InstancedMeshes, view rotation, soft/hard drop |
| `src/games/tetris3d/style.less` | 3D 俄罗斯方块 styles (imported by the module, indigo theme) |
| `src/games/bowling3d/index.ts` | 3D 保龄球 game module: async mount, `category: '3d'`, `theme: 'bowling3d'` |
| `src/games/bowling3d/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/bowling3d/logic.ts` | 3D 保龄球 pin layout, ball curve, chain knockdown and ten-frame scoring as pure functions |
| `src/games/bowling3d/Bowling3D.ts` | 3D 保龄球 controller: lane, pins, aim/spin, charge throw, camera follow, pin fall |
| `src/games/bowling3d/style.less` | 3D 保龄球 styles (imported by the module, orange-red theme) |
| `src/games/qubic/index.ts` | 立体井字棋 game module: async mount, `category: '3d'`, `theme: 'qubic'` |
| `src/games/qubic/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/qubic/logic.ts` | 立体井字棋 4×4×4 board, 76 win lines, winner check and alpha-beta AI as pure functions |
| `src/games/qubic/Qubic.ts` | 立体井字棋 controller: InstancedMesh cells/pieces, Raycaster picking, layer highlight, undo |
| `src/games/qubic/style.less` | 立体井字棋 styles (imported by the module, magenta theme) |
| `src/games/tower3d/index.ts` | 3D 堆堆塔 game module: async mount, `category: '3d'`, `theme: 'tower3d'` |
| `src/games/tower3d/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/tower3d/logic.ts` | 3D 堆堆塔 overlap/trim, perfect snap, oscillation and scoring as pure functions |
| `src/games/tower3d/Tower3D.ts` | 3D 堆堆塔 controller: InstancedMesh tower, crane beam/cable, camera rise, fall-off |
| `src/games/tower3d/style.less` | 3D 堆堆塔 styles (imported by the module, amber theme) |
| `src/games/tunnel/index.ts` | 隧道跑酷 game module: async mount, `category: '3d'`, `theme: 'tunnel'` |
| `src/games/tunnel/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/tunnel/logic.ts` | 隧道跑酷 tunnel clamp, circle/rect collision, ring pass and speed curve as pure functions |
| `src/games/tunnel/Tunnel.ts` | 隧道跑酷 controller: tube + rib InstancedMesh, obstacles/rings, dash and boost |
| `src/games/tunnel/style.less` | 隧道跑酷 styles (imported by the module, rose theme) |
| `src/games/airhockey3d/index.ts` | 3D 空气曲棍球 game module: async mount, `category: '3d'`, `theme: 'airhockey3d'` |
| `src/games/airhockey3d/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/airhockey3d/logic.ts` | 3D 空气曲棍球 table clamp, goal, puck step and paddle impulse as pure functions |
| `src/games/airhockey3d/AirHockey3D.ts` | 3D 空气曲棍球 controller: two-finger drag by pointerId, keyboard per side, rally record |
| `src/games/airhockey3d/style.less` | 3D 空气曲棍球 styles (imported by the module, royal-blue theme) |
| `src/games/mazeball/index.ts` | 重力迷宫 game module: async mount, `category: '3d'`, `theme: 'mazeball'` |
| `src/games/mazeball/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/mazeball/logic.ts` | 重力迷宫 deterministic maze generation, BFS path, circle-wall collision and ball step as pure functions |
| `src/games/mazeball/MazeBall.ts` | 重力迷宫 controller: tilt input, maze InstancedMesh, holes/exit, timer and best time |
| `src/games/mazeball/style.less` | 重力迷宫 styles (imported by the module, emerald theme) |
| `src/games/invaders3d/index.ts` | 3D 太空侵略者 game module: async mount, `category: '3d'`, `theme: 'invaders3d'` |
| `src/games/invaders3d/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/invaders3d/logic.ts` | 3D 太空侵略者 formation stepping, bullet hits, shield energy and wave scaling as pure functions |
| `src/games/invaders3d/Invaders3D.ts` | 3D 太空侵略者 controller: over-shoulder camera, formation/bullet InstancedMeshes, shield and particles |
| `src/games/invaders3d/style.less` | 3D 太空侵略者 styles (imported by the module, magenta theme) |
| `src/games/sokoban/index.ts` | 推箱子 game module: injects the console template, declares `theme: 'sokoban'` |
| `src/games/sokoban/logic.ts` | 推箱子 level parsing, push validation, win check and undo as pure functions |
| `src/games/sokoban/levels.ts` | 推箱子 handcrafted level data (string arrays) |
| `src/games/sokoban/Sokoban.ts` | 推箱子 controller: console board rendering, move counter, level progression |
| `src/games/sokoban/style.less` | 推箱子 styles (imported by the module, grey-stone theme) |
| `src/games/reversi/index.ts` | 黑白棋 game module: injects the console template, declares `theme: 'reversi'` |
| `src/games/reversi/logic.ts` | 黑白棋 legal moves, flipping, win check and minimax AI as pure functions |
| `src/games/reversi/Reversi.ts` | 黑白棋 controller: cursor placement, auto-pass, AI turn scheduling |
| `src/games/reversi/style.less` | 黑白棋 styles (imported by the module, cobalt theme) |
| `src/games/blackjack/index.ts` | 21点 game module: injects the console template, declares `theme: 'blackjack'` |
| `src/games/blackjack/logic.ts` | 21点 deck, flexible ace totals, bust and dealer rules as pure functions |
| `src/games/blackjack/Blackjack.ts` | 21点 controller: dealing, hit/stand, settlement and chip record |
| `src/games/blackjack/style.less` | 21点 styles (imported by the module, orange-red theme) |
| `src/games/pool3d/index.ts` | 台球 game module: async mount, `category: '3d'`, `theme: 'pool3d'` |
| `src/games/pool3d/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/pool3d/logic.ts` | 台球 ball-ball collision, pocket detection and turn rules as pure functions |
| `src/games/pool3d/Pool3D.ts` | 台球 controller: table rendering, aim/charge shooting and pocket records |
| `src/games/pool3d/style.less` | 台球 styles (imported by the module, teal theme) |
| `src/games/fruit3d/index.ts` | 切水果 game module: async mount, `category: '3d'`, `theme: 'fruit3d'` |
| `src/games/fruit3d/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/fruit3d/logic.ts` | 切水果 parabola generation, slice-plane intersection and combo timing as pure functions |
| `src/games/fruit3d/Fruit3D.ts` | 切水果 controller: slice trail, particle bursts and miss detection |
| `src/games/fruit3d/style.less` | 切水果 styles (imported by the module, magenta theme) |
| `src/games/pinball3d/index.ts` | 弹珠台 game module: async mount, `category: '3d'`, `theme: 'pinball3d'` |
| `src/games/pinball3d/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/pinball3d/logic.ts` | 弹珠台 gravity, flipper collision and bumper impulse as pure functions |
| `src/games/pinball3d/Pinball3D.ts` | 弹珠台 controller: table rendering, flipper input and drain records |
| `src/games/pinball3d/style.less` | 弹珠台 styles (imported by the module, amber theme) |
| `src/games/nonogram/index.ts` | 数织 game module: injects the console template, declares `theme: 'nonogram'` |
| `src/games/nonogram/logic.ts` | 数织 clue derivation, paint/mark toggles and win check as pure functions |
| `src/games/nonogram/levels.ts` | 数织 handcrafted level solutions |
| `src/games/nonogram/Nonogram.ts` | 数织 controller: clue-strip board rendering and level progression |
| `src/games/nonogram/style.less` | 数织 styles (imported by the module, grey-blue theme) |
| `src/games/sudoku/index.ts` | 数独 game module: injects the console template, declares `theme: 'sudoku'` |
| `src/games/sudoku/logic.ts` | 数独 solver, unique-solution generator and conflict detection as pure functions |
| `src/games/sudoku/Sudoku.ts` | 数独 controller: box-grid board, number pad and timer |
| `src/games/sudoku/style.less` | 数独 styles (imported by the module, violet theme) |
| `src/games/solitaire/index.ts` | 纸牌接龙 game module: injects the console template, declares `theme: 'solitaire'` |
| `src/games/solitaire/logic.ts` | 纸牌接龙 Klondike dealing, stacking rules and win check as pure functions |
| `src/games/solitaire/Solitaire.ts` | 纸牌接龙 controller: drag moves, stock draw and auto-collect |
| `src/games/solitaire/style.less` | 纸牌接龙 styles (imported by the module, amber theme) |
| `src/games/whack/index.ts` | 打地鼠 game module: injects the console template, declares `theme: 'whack'` |
| `src/games/whack/logic.ts` | 打地鼠 timer, random hole spawn and combo timing as pure functions |
| `src/games/whack/Whack.ts` | 打地鼠 controller: 3×3 hole grid, timing and combo display |
| `src/games/whack/style.less` | 打地鼠 styles (imported by the module, cyan theme) |
| `src/games/archery3d/index.ts` | 射箭 game module: async mount, `category: '3d'`, `theme: 'archery3d'` |
| `src/games/archery3d/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/archery3d/logic.ts` | 射箭 pure projectile physics with wind as pure functions |
| `src/games/archery3d/Archery3D.ts` | 射箭 controller: aim/charge shooting and target rendering |
| `src/games/archery3d/style.less` | 射箭 styles (imported by the module, blue theme) |
| `src/games/whack3d/index.ts` | 3D打地鼠 game module: async mount, `category: '3d'`, `theme: 'whack3d'` |
| `src/games/whack3d/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/whack3d/logic.ts` | 3D打地鼠 mole spawn, rise/stay timing, hit and combo as pure functions |
| `src/games/whack3d/Whack3D.ts` | 3D打地鼠 controller: 3×3 hole grid, mole InstancedMesh, raycast hits |
| `src/games/whack3d/style.less` | 3D打地鼠 styles (imported by the module, cyan theme) |
| `src/games/pacman/index.ts` | 吃豆人 game module: injects the console template, declares `theme: 'pacman'` |
| `src/games/pacman/logic.ts` | 吃豆人 map parsing, movement, dot eating and ghost BFS AI as pure functions |
| `src/games/pacman/levels.ts` | 吃豆人 level map data (string arrays) |
| `src/games/pacman/Pacman.ts` | 吃豆人 controller: grid rendering, player input and ghost turn scheduling |
| `src/games/pacman/style.less` | 吃豆人 styles (imported by the module, violet theme) |
| `src/games/sliding-puzzle/index.ts` | 滑动拼图 game module: injects the console template, declares `theme: 'sliding-puzzle'` |
| `src/games/sliding-puzzle/logic.ts` | 滑动拼图 shuffle (guaranteed solvable), slide moves and win check as pure functions |
| `src/games/sliding-puzzle/SlidingPuzzle.ts` | 滑动拼图 controller: 4×4 grid rendering, direction input and move timer |
| `src/games/sliding-puzzle/style.less` | 滑动拼图 styles (imported by the module, amber theme) |
| `src/games/matching-link/index.ts` | 连连看 game module: injects the console template, declares `theme: 'matching-link'` |
| `src/games/matching-link/logic.ts` | 连连看 tile pairing, ≤2-turn connection check, hint and deadlock reshuffle as pure functions |
| `src/games/matching-link/MatchingLink.ts` | 连连看 controller: tile grid rendering, cursor selection and move timer |
| `src/games/matching-link/style.less` | 连连看 styles (imported by the module, jade-green theme) |
| `src/games/rhythm/index.ts` | 节奏打拍 game module: injects the console template, declares `theme: 'rhythm'` |
| `src/games/rhythm/logic.ts` | 节奏打拍 beat sequence, rhythm match judgment and fail penalty as pure functions |
| `src/games/rhythm/Rhythm.ts` | 节奏打拍 controller: listen/perform phases, beat dots and level progression |
| `src/games/rhythm/style.less` | 节奏打拍 styles (imported by the module, steel-blue theme) |
| `src/games/race3d/index.ts` | 3D赛车 game module: async mount via `mountLazy3d`, declares `category: '3d'` and `theme: 'race3d'` |
| `src/games/race3d/runtime.ts` | Its `import()` boundary — same `three-kit` target as 小行星 |
| `src/games/race3d/logic.ts` | 3D赛车 lane/speed/obstacle stepping, collision and solvable spawning as pure functions |
| `src/games/race3d/Race3D.ts` | 3D赛车 controller: straight three-lane track, camera follow and obstacle instances |
| `src/games/race3d/style.less` | 3D赛车 styles (imported by the module, cobalt theme) |
| `src/games/match3/index.ts` | 消消乐 game module: injects the console template, declares `theme: 'match3'` |
| `src/games/match3/logic.ts` | 消消乐 match detection, swap resolution, gravity refill, cascade scoring and deadlock reshuffle as pure functions |
| `src/games/match3/Match3.ts` | 消消乐 controller: 8×8 gem grid, tap-to-swap input and level progression |
| `src/games/match3/style.less` | 消消乐 styles (imported by the module, orange-red theme) |
| `src/games/maze-run/index.ts` | 迷宫跑 game module: injects the console template, declares `theme: 'maze-run'` |
| `src/games/maze-run/logic.ts` | 迷宫跑 maze generation, BFS solving and ball movement collision as pure functions |
| `src/games/maze-run/MazeRun.ts` | 迷宫跑 controller: maze grid rendering and direction/swipe input |
| `src/games/maze-run/style.less` | 迷宫跑 styles (imported by the module, magenta theme) |
| `src/ui/cardFace.ts` | Shared card primitives — the single definition of suits and ranks, used by 游龙52式 and 翻牌配对 |

Four classes in `src/moduls/` (note: directory is misspelled as "moduls"):

| Class | File | Responsibility |
|---|---|---|
| `GameControl` | `GameControl.ts` | Orchestrates the game loop, keyboard input, collision detection; `destroy()` stops the loop and unbinds input |
| `Snake` | `Snake.ts` | DOM-based snake movement, wall/self collision |
| `Food` | `Food.ts` | Random food positioning |
| `ScorePanel` | `ScorePanel.ts` | Score tracking, level-ups |

`Snake` / `Food` / `ScorePanel` / `GameControl` query elements **inside the container passed to their constructor**, never `document` — one game can be mounted at a time.

### Routing

The hash is the single source of truth: `#/home` is the home page, `#/<gameId>` is a game. `App` listens to `hashchange` and mounts/unmounts accordingly; unknown ids fall back to `#/home`. Returning home uses `history.replaceState` so the browser back button does not re-enter the game you just left. Deep links (`dist/index.html#/snake`) work.

### Theming

Theme tokens live as CSS custom properties on `body` (`--gs-accent`, `--gs-surface`, `--gs-border`, `--gs-text`, `--gs-text-dim`, `--gs-accent-soft`, `--gs-accent-dark`). A game declares `theme: '<name>'` and the shell adds `body.theme-<name>` on mount and removes it on unmount — **games never touch `document.body` themselves**. The home page uses the base dark tokens.

## Adding a game

1. Create `src/games/<id>/index.ts` exporting a `GameModule` (`id`, `name`, `title`, `description`, `icon`, optional `category` / `tags` / `theme` / `accent`, `mount(container)`).
2. `mount()` must render its own DOM into `container` and return `{ destroy() }` that clears timers and listeners.
3. Register it in `src/games/index.ts`.
4. Build on `src/core/` and `src/ui/` — do not re-implement game loops, keyboard handling, audio or persistence.
5. A game may own its own `.less` (import it from the module). Theme switching goes through the declarative `theme` field, not by adding body classes in `mount()`.
6. **`category` and `accent` are both required in practice** even though the types mark them optional: the home card wall needs `accent` for its colour (a missing one renders a grey card) and the filter chips need `category` (a missing one hides the game from every category). `accent` must equal the theme's `--gs-accent`.
7. Declare `record: { key, format }` if the game persists a best score — that is what puts the 「最佳 xx」pill on its card. Return `''` from `format` when there is no record yet.

### Loading a third-party library

Third-party libraries must never be statically imported from `index.ts` — `index.ts` is in the main bundle, so a static import would ship the library to every visitor of the home page. Load them through a dynamic `import()` in a separate module:

```ts
// src/games/<id>/runtime.ts
export async function createGame(container: HTMLElement) {
  const THREE = await import(/* webpackChunkName: "three" */ 'three')
  return new Game(container, THREE)
}

// src/games/<id>/Game.ts
import type * as THREE_NS from 'three'   // type-only import, erased at compile time
export class Game {
  constructor(container: HTMLElement, THREE: typeof THREE_NS) { /* ... */ }
}
```

`import type` produces no runtime dependency; `import()` is split into its own chunk under `dist/js/`. Give the chunk a name via the `webpackChunkName` magic comment so the output stays readable.

**One library, one dynamic entry.** `splitChunks` has the default vendor merging disabled, so a module shared by several `import()` targets is **copied into each of them**. If a game needs a library plus its addons (`three` + `three/examples/jsm/postprocessing/*`), re-export them from a single module (`src/games/three-kit.ts`) and `import()` that one module — otherwise a 765 KiB engine gets inlined once per entry. With **two** 3D games this matters twice over: both `runtime.ts` files point at the same `three-kit`, so the engine still lands in exactly one chunk. Verify with a case-sensitive search for a library-internal string across `dist/js/*.js`: it must appear in exactly one chunk.

## Key Implementation Details

- **Grid system**: 10px increments. Stage is 304x304px, playable area is 30x30 cells (0–290px range).
- **Speed formula**: `300 - (level - 1) * 30` ms per tick. Starts at 300ms, min ~30ms at level 10.
- **Level-up**: Every 10 points. Max level 10.
- **Collision**: Throws `Error` on wall hit or self-collision. Caught in `GameControl.step()`.
- **Snake body**: New segments added via `insertAdjacentHTML('beforeend', '<div></div>')`.
- **Snake start**: The head spawns at the grid center (150,150) with an initial direction of `right`, so the first input can never be an instant wall hit. `Snake.reset()` re-centers it (start / restart / power-off).
- **Movement**: the snake advances inside `GameLoop.update()` via a millisecond accumulator, so the tick rate no longer drifts and the game pauses itself when the tab is hidden.
- **Directions**: normalised to `up`/`down`/`left`/`right` by `core/input`; the d-pad buttons carry `data-dir="up|down|left|right"`.
- **High scores**: persisted via `core/storage` under `gs:snake.best`, `gs:dragon52.best` and `gs:2048.best`, and shown through `createHud`.
- **Board games**: keep the rules in a separate pure module (e.g. `src/games/game2048/logic.ts`) and let the controller own only DOM, input, audio and storage. Pure rules get cheap, thorough unit tests; the controller stays thin.
- **Shared data belongs in `src/ui/`**: suits and ranks live once in `src/ui/cardFace.ts`; 游龙52式 imports them and adds its own task tables on top, 翻牌配对 renders them via `createCardFace()`. Never duplicate the suit definitions in a second game.
- **3D flip cards**: the *back* of the card faces the viewer at rest (`transform: none`) and the *face* is pre-rotated `rotateY(180deg)`; flipping rotates the inner wrapper. Get this backwards and the game starts with every card face-up — the class names still look right, so verify with a hit test (`document.elementFromPoint`) rather than by reading the DOM classes.
- **Turn-based games do not need a game loop**: only games with continuous motion start a `GameLoop`. The smoke test measures timer leaks against a per-mount baseline, not an absolute count. A timed board game (扫雷) uses the loop purely as a stopwatch — the loop's tab-hide auto-pause then pauses the clock for free.
- **A game that loads a library asynchronously** shows `createLoading()` in its container, resolves the library inside `import()`, and disposes the instance if the user navigated away before it resolved. `matter-js` (打砖块) is the reference implementation — it lands in its own 81 KiB chunk and never enters the main bundle.
- **Canvas games**: size the backing store for the device pixel ratio (`canvas.width = cssWidth * dpr`) and scale the context with `ctx.setTransform(scale, 0, 0, scale, 0, 0)` so all drawing uses logical coordinates.
- **Canvas bloom without a shader**: draw the bright elements into a small offscreen canvas, then draw that canvas scaled up with `ctx.filter = 'blur(4px)'` and `globalCompositeOperation = 'lighter'`. 生命游戏 uses this for its glow.
- **Board-game AI stays on the main thread but bounded**: 五子棋 searches with minimax + alpha-beta over a *candidate list* (empty cells within two steps of a stone, sorted by threat), not the whole 15×15 board — that is what keeps the branching factor ~12 instead of ~200. A 900 ms deadline aborts the search early so a deep "困难" turn can never freeze the page. Run the search in a `setTimeout(..., 30)` so the "思考中" state paints first; a synchronous search blocks the UI for its whole duration.
- **A rail shooter must not become a free-flight twin of 小行星.** 3D 太空侵略者 keeps the player on one fixed lane (`stepPlayer` clamps to `LANE_HALF`), moves the enemies instead (`enemyStep` = left/right plus a forward step per edge bounce), and adds a shield — the rhythm is dodge + timed shots, not thrust + turn.
- **A hold-to-block shield needs a release gate.** `shieldRemaining` drains while held, recharges only while released, and returns the energy unchanged when held at 0 — otherwise holding B forever is an invincible turret.
- **Formation bounce must clamp *and* flip.** Clamping the edge position without flipping `dir` leaves the formation stuck oscillating outside the lane; flipping without clamping lets it drift past the wall while it turns around.
- **`line-height: normal` differs between CJK and Latin**, so mixed-language siblings in a grid end up a few pixels apart (`.card-name` measured 22 px for "贪吃蛇" vs 17 px for "2048", which broke the card wall's row heights). Set an explicit `line-height` on any element whose text mixes scripts, and verify with `getBoundingClientRect()` — the eye does not catch 3 px.
- **Baseline is Chrome 108, so newer CSS functions silently no-op**: `color-mix()` needs 111. To tint with an accent colour, compute `rgba()` in TS and expose it as a second custom property (`--card-glow`) instead of relying on `color-mix()`.
- **WebGL works in headless Chrome even with `--disable-gpu`** (SwiftShader software rendering), so a 3D game can be exercised in E2E. Do not stop at "we got a context" — an empty context also returns one. Read the framebuffer back with `gl.readPixels` **inside your own `requestAnimationFrame` callback** (the game's loop renders first, so the buffer is still intact) and count non-black samples. `performance.getEntriesByType('resource')` returns nothing useful on `file://`, so chunk-download assertions have to happen at build-output level instead.
- **`.game-content` must stretch to the shell's width (`align-self: stretch`).** It is a flex item of `.app-game`, which uses `align-items: center`; without stretching it shrink-wraps to its content, so a panel with `width: 500px` widens the container to 500 px and then `max-width: 100%` on the panel resolves against **that already-widened** container — circular, effectively dead. Symptom: 打砖块 / 生命游戏 / 五子棋 / 小行星 all overflowed a 390 px phone viewport (by 19–59 px) while the narrow panels happened to look fine. Fixed once in the shell for every game; `e2e.mjs` now asserts `scrollWidth <= clientWidth` at 390 px for the home page and the two widest panels.
- **Recompute `renderer.setPixelRatio()` in the resize handler**, not just once at construction — the ratio changes when a window moves between screens with different DPR. Cap it at 2 either way.
- **A perspective camera's horizontal FOV shrinks with the stage's aspect ratio**, so a portrait or full-bleed-vertical stage crops the sides of a side-scrolling game (3D 太空侵略者 lost the outer enemy columns). `createStage` compensates: for `aspect < 1` it raises the vertical FOV by `baseFov / aspect^0.35`, capped at 78°, which recovers the width without the fisheye a full `1/aspect` correction produces. No game touches `camera.fov` itself, so the fix lives in one place.
- **An `immersive` shell must not need `document.body`.** Making it `position: fixed; inset: 0` on the console root plus two floating buttons (`退出` / `外观`) means the page behind it never gains a class or `overflow: hidden`, so unmounting cannot leave the home page unscrollable — nothing to clean up. The exit control has to live *inside* the console, because the fixed layer covers `.game-bar` (and with it the MENU button).
- **Legacy snake CSS leaks into new shells on phones.** `src/style/index.less` still carries `.console { min-height: 100vh; display: flex; justify-content: space-between }` and `.game-content .console { flex: 1 }` inside its `max-width: 480px` block. Those are snake-only leftovers, but they now hit every shell: the 街机柜 stretched to full height and `space-between` tore it into three bands with dead space. New shells need an equal-or-higher-specificity override (`.game-content .console.console--arcade { flex: none; min-height: 0 }`).
- **A tilted control panel must be hit-tested, not eyeballed.** 街机柜 rotates `.cn-controls` with `perspective(700px) rotateX(10deg)`; `e2e.mjs` walks every visible `.cn-key`, takes its centre and requires `document.elementFromPoint` to return that same key. Also close the appearance picker first — the overlay (`z-index: 30`) sits above the keys, so an open picker makes the whole test measure the overlay instead.
- **A game that needs continuous input must ship a touch equivalent on day one.** Keyboard-only input makes a game unplayable on a phone, which is half this project's audience. 小行星's `.as-key` row uses `pointerdown`/`pointerup` + `setPointerCapture` for hold-to-turn, `touch-action: none` so holding doesn't scroll the page, `min-height: 46px` for the 44 px touch target, and an explicit `.is-down` class because `:active` does not persist once the pointer is captured. 霓虹贪吃蛇 adds a 4-key d-pad plus swipe-on-canvas.
- **Rebuilding geometry every frame means disposing the old one.** 霓虹贪吃蛇 regenerates the snake's `TubeGeometry` on every step (~0.1–0.22 s); the previous geometry must be `dispose()`d or GPU memory climbs for the whole session. Same rule in `destroy()`: traverse the scene and dispose geometries/materials before `renderer.dispose()` + `forceContextLoss()`.
- **Snake turning needs a pending-direction buffer.** Validating a turn against the *current* direction has a classic bug: while moving right, pressing up then left **in the same tick** passes the check (left is not opposite to up) and the snake instantly reverses into its own neck. Validate against `pendingDir || dir` and commit the pending turn once per step.
- **Hold-to-charge and release-to-jump need one state machine.** 弹跳方块 binds both the A button and the canvas; `setCharging()` is the single entry point, ignores launch while a jump is active, and resets power on launch. Otherwise a pointerup from one surface can launch a second jump from the other.
- **Rubik cubies use vertex colors, not six materials per cubie.** One shared `MeshStandardMaterial({ vertexColors: true })` plus a per-cubie `BoxGeometry` keeps the cube at 26 draw calls; six materials per cubie would be 156 and blow the 3D budget. Layer turns must `attach()` the nine cubies to a pivot and `attach()` them back afterwards — `add()` drops the world transform — and then round positions back onto the grid before updating `userData.pos`.
- **3D 俄罗斯方块 uses two `InstancedMesh`es but updates them only on change.** The locked board (200 instances) and the active piece (4) are separate meshes, so draw calls stay at 2. Rewrite matrices/colors in `move` / `rotate` / `lock` / `spawn`, never every frame, and flag `instanceMatrix.needsUpdate` / `instanceColor.needsUpdate`; the render loop only draws.
- **Bowling scoring must flatten frames before walking them.** Frame-local sums break strike/spare bonuses across frame boundaries; flatten all rolls and advance `index` by 1 for a strike, 2 for a spare/open frame, while the 10th frame simply consumes its up-to-three rolls. Pin knockdown uses a deterministic chain radius instead of physics, so the same throw always yields the same score in tests.
- **Qubic win lines need canonicalising, and immediate threats need a full scan.** Iterating all 26 directions over 64 cells finds every line twice (forward and reverse), so sort each line's indices and dedupe — otherwise you get 152 lines instead of 76. Candidate pruning is only for the minimax search; the one-move win/block check must scan **all empty cells**, or a threat outside the top 12 candidates is silently missed.
- **Stack overlap is an interval intersection, not `width - |dx|`.** Compute `[max(left edges), min(right edges)]`; the overlap width becomes the new block width and its midpoint the new centre. The subtraction shortcut silently breaks once the active block is wider or narrower than the base. After a successful drop, reset the oscillation clock to 0 so the next block always starts from the centre instead of mid-swing.
- **Tunnel collisions must resolve on plane crossing, not per-frame proximity.** At 30 units/s and 60 fps an obstacle moves ~0.5 units per frame, so a `|z| < 0.4` window can be skipped completely. Keep the previous z and resolve when `prevZ < 0 && z >= 0`; do the same for ring scoring. A dash's invulnerability must mark the entity resolved too, or it can hit on the following frame.
- **A paddle with two control sources must not lerp to a stale touch target.** 3D 空气曲棍球 supports both `pointerId`-tracked drag and keyboard per side; if `moveToward(target)` runs after a keyboard move, the paddle snaps back to the old touch point. Track which pointers are active per side and only follow the target while that side has a pointer; otherwise let the keyboard write the target. Resolve paddle→puck with a relative-velocity reflection plus the paddle's own velocity, then cap the speed.
- **Maze holes go in the complement of the solved path, and wall collisions need a push-out pass.** A perfect maze has one solution, so scattering holes randomly can make a level unsolvable; BFS the path first and only place holes on off-path floor cells. For the ball, resolve circle-vs-AABB by moving the centre to `closestPoint + normal * radius` and reflecting only when the velocity points into the wall; run two passes so corner contacts settle instead of jittering.
- **"Step into the current tail cell" is the classic snake edge case.** It is legal because the tail vacates — unless that same step eats food, in which case the tail stays and the move is a self-collision. `blocking = ate ? body : body.slice(0, -1)` handles both in one expression.

## Toolchain

- TypeScript 5.9, strict mode, ES2015 target, `module: ESNext`, `moduleResolution: bundler` (matches webpack's resolution: directory index + `exports` maps). `ESNext` module is required for dynamic `import()`
- Two tsconfigs: `tsconfig.json` covers `src/**` only and is what ts-loader/webpack reads; `tsconfig.test.json` extends it and adds `test/**` + `vitest.config.ts` for `npm run typecheck`
- Webpack 5 with babel-loader → ts-loader chain; `node_modules` is excluded from babel, so third-party code is not rewritten by core-js
- Vitest 5 + jsdom for unit and smoke tests; `test/setup.ts` shims what jsdom lacks (layout offsets, AudioContext, matchMedia, ResizeObserver, **canvas 2D context**)
- **Canvas games need a canvas stub in tests** — jsdom's `getContext('2d')` returns null, so a Canvas game would throw on mount. `test/setup.ts` provides a no-op 2D context; without it the Conway smoke test fails and the 打砖块 game (async mount) is never really constructed.
- Less for styles, PostCSS with `postcss-preset-env` for browser compat
- Browser baseline is Chrome 108+ (`@babel/preset-env` target). `output.environment` keeps webpack's *runtime* ES5-only — it does not make the app IE10-compatible, since business code is transpiled for modern browsers
- Code splitting: the default vendor merging in `splitChunks` is disabled, so every dynamic `import()` becomes an independent chunk under `dist/js/`
- HTML template at `src/index.html`

## Testing

- `test/core.test.ts` — unit tests for `storage` / `dispose` / `loop` / `input` / `audio`
- `test/ui.test.ts` — unit tests for the shared UI components
- `test/games-2048.test.ts` — unit tests for the 2048 board rules (merge, one-merge-per-line, no mutation of the input board, dead-board detection)
- `test/games-minesweeper.test.ts` — unit tests for the 扫雷 board rules (mine count, first-click safety, flood-fill reveal, flagging, win check)
- `test/games-memory.test.ts` — unit tests for the 翻牌配对 deck rules (card count, each face appears exactly twice, matching)
- `test/games-breakout.test.ts` — unit tests for the 打砖块 level rules (brick count, layout inside the field, row scoring, paddle clamping) + an async-mount test that actually boots the physics engine
- `test/games-conway.test.ts` — unit tests for the 生命游戏 B3/S23 rules (birth, survival, death, blinker period, glider translation, stable patterns) and the pattern library
- `test/games-gomoku.test.ts` — unit tests for the 五子棋 rules (five-in-a-row in all four directions, blocked runs don't win) and the AI (takes the win, blocks an open four, plays 天元 on an empty board, never mutates the input board)
- `test/games-asteroids.test.ts` — unit tests for the 小行星 rules (wrap-around, circle collision, thrust/drag/speed cap, three-tier asteroid splitting, wave spawning)
- `test/games-neon-snake.test.ts` — unit tests for the 霓虹贪吃蛇 rules (direction deltas, wall/self collision, moving into the vacating tail is legal but not when eating, speed ramp with a floor)
- `test/games-jump.test.ts` — unit tests for the 弹跳方块 rules (charge mapping, landing thresholds, reachable platform gaps, perfect/combo scoring)
- `test/games-rubik.test.ts` — unit tests for the 立体魔方 rules (4× identity per face, move/inverse cancellation, legality after scramble, scramble determinism and solvability)
- `test/games-tetris3d.test.ts` — unit tests for the 3D 俄罗斯方块 rules (shape rotations, placement/collision, drop distance, line clear, level and scoring, drop speed floor)
- `test/games-bowling3d.test.ts` — unit tests for the 3D 保龄球 rules (pin layout, aim/spin curve, direct hits and chain knockdown, strike/spare detection, ten-frame scoring)
- `test/games-qubic.test.ts` — unit tests for the 立体井字棋 rules (76 unique win lines, winner in all directions, AI takes wins, blocks threats, opens near the centre, never mutates the board)
- `test/games-tower3d.test.ts` — unit tests for the 3D 堆堆塔 rules (overlap ranges, perfect snap/grow with cap, off-centre trim, miss thresholds, oscillation bounds and scoring)
- `test/games-tunnel.test.ts` — unit tests for the 隧道跑酷 rules (tunnel clamp, speed curve/boost, distance integration, circle-rect collision, ring pass, spawn gap)
- `test/games-airhockey3d.test.ts` — unit tests for the 3D 空气曲棍球 rules (paddle clamp per half, reflection, goal detection, puck step/wall bounce, paddle impulse and speed cap)
- `test/games-mazeball.test.ts` — unit tests for the 重力迷宫 rules (deterministic maze generation, border/start/exit, BFS path, holes never on the solution path, tilt acceleration, wall bounce, hole/exit detection)
- `test/games-invaders3d.test.ts` — unit tests for the 3D 太空侵略者 rules (wave caps, formation edge bounce and advance, remaining-count speed ramp, player lane clamp, bullet step/hit, one-target-per-bullet resolution, shield drain/recharge, lose line, shooter choice)
- `test/games-sokoban.test.ts` — unit tests for the 推箱子 rules (level parsing with all six cell chars, push/move validation, win check, move purity)
- `test/games-reversi.test.ts` — unit tests for the 黑白棋 rules (standard opening, legal moves, multi-direction flipping, win/draw, AI move validity and purity)
- `test/games-blackjack.test.ts` — unit tests for the 21点 rules (deck uniqueness/shuffle purity, ace flexibility, bust, blackjack, dealer 17 rule, settlement)
- `test/games-pool3d.test.ts` — unit tests for the 台球 rules (rack layout, cushion bounce, ball-ball momentum transfer, pocket detection, pocket-mouth no-bounce, shoot purity)
- `test/games-fruit3d.test.ts` — unit tests for the 切水果 rules (spawn waves, parabola arc, slice-plane hit/miss, combo window, miss limit)
- `test/games-pinball3d.test.ts` — unit tests for the 弹珠台 rules (gravity fall, wall bounce, bumper impulse scoring, flipper rotation, drain and ball respawn)
- `test/games-nonogram.test.ts` — unit tests for the 数织 rules (clue derivation, paint/mark purity, win and wrong-fill checks)
- `test/games-sudoku.test.ts` — unit tests for the 数独 rules (placement legality, solver, uniqueness, generator validity, conflicts, candidates)
- `test/games-solitaire.test.ts` — unit tests for the 纸牌接龙 rules (deck, deal, stacking rules, stock draw/recycle, segment move, foundation win)
- `test/games-whack.test.ts` — unit tests for the 打地鼠 rules (spawn waves, timing, combo window, miss limit)
- `test/games-archery3d.test.ts` — unit tests for the 射箭 rules (trajectory, gravity/wind drift, ring scoring, miss)
- `test/games-whack3d.test.ts` — unit tests for the 3D打地鼠 rules (spawn waves, rise/stay timing, hit scoring, combo window, miss limit)
- `test/games-pacman.test.ts` — unit tests for the 吃豆人 rules (map parsing, movement, dot eating, ghost BFS AI, win/lose)
- `test/games-sliding-puzzle.test.ts` — unit tests for the 滑动拼图 rules (shuffle solvability, slide/move validity, win check)
- `test/games-matching-link.test.ts` — unit tests for the 连连看 rules (pairing, ≤2-turn connection, hint, deadlock reshuffle)
- `test/games-rhythm.test.ts` — unit tests for the 节奏打拍 rules (beat sequence, match judgment, fail penalty, level progression)
- `test/games-race3d.test.ts` — unit tests for the 3D赛车 rules (lane switching, speed modes, collision, solvable spawning)
- `test/games-match3.test.ts` — unit tests for the 消消乐 rules (match detection, swap resolution, gravity, cascade, deadlock reshuffle)
- `test/games-maze-run.test.ts` — unit tests for the 迷宫跑 rules (maze generation, BFS solving, ball movement collision)
- `test/smoke.test.ts` — registry integrity (unique ids, every game has a valid `accent` and a known `category`) plus mounting **every** game in the registry twice, asserting no exception and **no timers left behind** after `destroy()` (fake timers + `vi.getTimerCount()` compared against a per-mount baseline)
- `scripts/e2e.mjs` — zero-dependency CDP script driving headless Chromium over `dist/`: routing, deep links, browser back, theme switching, score persistence, 2048 tile alignment, and a clean console

## Conventions

- Comments are in Chinese (Simplified)
- Classes use getter/setter for coordinate access (`get X()`, `set X(val)`)
- DOM queries use non-null assertions (`!`) extensively
- Reach for `src/core/` and `src/ui/` before writing anything a third game would need
