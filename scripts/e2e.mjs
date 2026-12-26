// 浏览器端 E2E 验收：用 CDP 驱动 Chromium 跑一遍真实页面
// 覆盖 jsdom 测不到的部分——真实布局、真实 CSS、真实路由与历史记录
//
// 用法：先 npm run build:prod，再 node scripts/e2e.mjs
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check3dScene, leave3dGame } from './e2e/3d-game.mjs'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const DIST_INDEX = resolve(HERE, '../dist/index.html')
const SHOT_DIR = resolve(HERE, '../output/playwright')
const PORT = 9333

// 注册表期望清单：新增游戏只改这里，主页数量/名称/分类计数都从它推导
const EXPECTED_GAMES = [
  { id: 'snake', name: '贪吃蛇', category: 'arcade', accent: '#44cc44' },
  { id: 'dragon52', name: '游龙52式', category: 'card', accent: '#ff4d6d' },
  { id: '2048', name: '2048', category: 'puzzle', accent: '#ed9b40' },
  { id: 'minesweeper', name: '扫雷', category: 'puzzle', accent: '#7fb3d5' },
  { id: 'memory', name: '翻牌配对', category: 'puzzle', accent: '#d4af6a' },
  { id: 'breakout', name: '打砖块', category: 'arcade', accent: '#4dabf7' },
  { id: 'conway', name: '生命游戏', category: 'puzzle', accent: '#b07cff' },
  { id: 'gomoku', name: '五子棋', category: 'board', accent: '#e8b23a' },
  { id: 'asteroids', name: '小行星', category: '3d', accent: '#35e0d0' },
  { id: 'neon-snake', name: '霓虹贪吃蛇', category: '3d', accent: '#b6ff3d' },
  { id: 'jump', name: '弹跳方块', category: '3d', accent: '#ffd93d' },
  { id: 'rubik', name: '立体魔方', category: '3d', accent: '#00d4ff' },
  { id: 'tetris3d', name: '3D 俄罗斯方块', category: '3d', accent: '#6a7bff' },
  { id: 'bowling3d', name: '3D 保龄球', category: '3d', accent: '#ff5a2a' },
  { id: 'qubic', name: '立体井字棋', category: '3d', accent: '#e839ff' },
  { id: 'tower3d', name: '3D 堆堆塔', category: '3d', accent: '#ffb703' },
  { id: 'tunnel', name: '隧道跑酷', category: '3d', accent: '#ff3f8e' },
  { id: 'airhockey3d', name: '3D 空气曲棍球', category: '3d', accent: '#2f6bff' },
  { id: 'mazeball', name: '重力迷宫', category: '3d', accent: '#00d084' },
  { id: 'invaders3d', name: '3D 太空侵略者', category: '3d', accent: '#ff3ea5' },
  { id: 'sokoban', name: '推箱子', category: 'puzzle', accent: '#9aa0a6' },
  { id: 'reversi', name: '黑白棋', category: 'board', accent: '#2f6df6' },
  { id: 'blackjack', name: '21点', category: 'card', accent: '#ff5a3c' },
  { id: 'pool3d', name: '台球', category: '3d', accent: '#22d3ee' },
  { id: 'fruit3d', name: '切水果', category: '3d', accent: '#e84cff' },
  { id: 'pinball3d', name: '弹珠台', category: '3d', accent: '#ffc24d' },
  { id: 'nonogram', name: '数织', category: 'puzzle', accent: '#6e7f92' },
  { id: 'sudoku', name: '数独', category: 'puzzle', accent: '#8b5cf6' },
  { id: 'solitaire', name: '纸牌接龙', category: 'card', accent: '#f59e0b' },
  { id: 'whack', name: '打地鼠', category: 'arcade', accent: '#0097a7' },
  { id: 'archery3d', name: '射箭', category: '3d', accent: '#4dabf7' },
  { id: 'whack3d', name: '3D打地鼠', category: '3d', accent: '#22d3ee' },
  { id: 'pacman', name: '吃豆人', category: 'arcade', accent: '#b07cff' },
  { id: 'sliding-puzzle', name: '滑动拼图', category: 'puzzle', accent: '#e8b23a' },
  { id: 'matching-link', name: '连连看', category: 'puzzle', accent: '#4e9e6b' },
  { id: 'rhythm', name: '节奏打拍', category: 'arcade', accent: '#5b8def' },
  { id: 'race3d', name: '3D赛车', category: '3d', accent: '#1565c0' },
  { id: 'match3', name: '消消乐', category: 'puzzle', accent: '#e53935' },
  { id: 'maze-run', name: '迷宫跑', category: 'puzzle', accent: '#e84cff' }
]
const EXPECTED_COUNT = EXPECTED_GAMES.length
const EXPECTED_NAMES = EXPECTED_GAMES.map(g => g.name).join('|')
const CATEGORY_LABELS = { arcade: '街机', puzzle: '益智', card: '卡牌', board: '棋盘', '3d': '3D' }
const CATEGORY_ORDER = ['arcade', 'puzzle', 'card', 'board', '3d']
const CATEGORY_COUNTS = EXPECTED_GAMES.reduce((counts, game) => {
  counts[game.category] = (counts[game.category] || 0) + 1
  return counts
}, {})
const EXPECTED_CHIPS = ['全部', ...CATEGORY_ORDER
  .filter(category => CATEGORY_COUNTS[category])
  .map(category => CATEGORY_LABELS[category])].join('|')

const BROWSER_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
]
const BROWSER = BROWSER_CANDIDATES.find(p => existsSync(p))
if (!BROWSER) {
  console.error('未找到可用的 Chromium 内核浏览器')
  process.exit(1)
}
if (!existsSync(DIST_INDEX)) {
  console.error('找不到 dist/index.html，请先执行 npm run build:prod')
  process.exit(1)
}

const PAGE_URL = 'file:///' + DIST_INDEX.replace(/\\/g, '/')

const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  -> ' + detail : ''}`)
}

const userDataDir = mkdtempSync(join(tmpdir(), 'cdp-'))
const chrome = spawn(BROWSER, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${userDataDir}`,
  '--window-size=1280,900',
  PAGE_URL
], { stdio: 'ignore' })

const sleep = (ms) => new Promise(r => setTimeout(r, ms))

async function findPage() {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`)
      const list = await res.json()
      const page = list.find(t => t.type === 'page' && t.url.startsWith('file:'))
      if (page) return page
    } catch { /* 调试端口还没起来 */ }
    await sleep(250)
  }
  throw new Error('浏览器调试端口未就绪')
}

let ws
let msgId = 0
const pending = new Map()
const consoleErrors = []
const exceptions = []

function send(method, params = {}) {
  const id = ++msgId
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise(res => pending.set(id, res))
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (r.result?.exceptionDetails) {
    const desc = r.result.exceptionDetails.exception?.description || JSON.stringify(r.result.exceptionDetails)
    const snippet = expression.replace(/\s+/g, ' ').slice(0, 120)
    throw new Error(`页面脚本异常: ${desc}\n    表达式: ${snippet}`)
  }
  return r.result?.result?.value
}

async function shot(name) {
  if (!existsSync(SHOT_DIR)) mkdirSync(SHOT_DIR, { recursive: true })
  const r = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(SHOT_DIR, name), Buffer.from(r.result.data, 'base64'))
}

try {
  const page = await findPage()
  ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((res, rej) => {
    ws.addEventListener('open', res)
    ws.addEventListener('error', rej)
  })
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data)
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map(a => a.value ?? a.description).join(' '))
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      exceptions.push(msg.params.exceptionDetails.exception?.description || 'unknown')
    }
  })
  await send('Runtime.enable')
  await send('Page.enable')
  await sleep(1200)

  // ========== 1. 主页 ==========
  const cardCount = await evaluate(`document.querySelectorAll('.game-card').length`)
  check(`主页渲染出 ${EXPECTED_COUNT} 张游戏卡片`, cardCount === EXPECTED_COUNT, `实际 ${cardCount}`)
  const cardNames = await evaluate(`[...document.querySelectorAll('.card-name')].map(e => e.textContent).join('|')`)
  check('卡片包含注册表期望的全部游戏', cardNames === EXPECTED_NAMES, cardNames)
  const homeHash = await evaluate(`window.location.hash`)
  check('初始路由为空（视作主页）', homeHash === '', `hash=${homeHash}`)

  // 卡片墙：网格两列
  const homeLayout = await evaluate(`(() => {
    const list = document.getElementById('gameList')
    const style = getComputedStyle(list)
    return { display: style.display, columns: style.gridTemplateColumns.split(' ').length }
  })()`)
  check('主页是两列卡片墙', homeLayout.display === 'grid' && homeLayout.columns === 2, JSON.stringify(homeLayout))

  // 所有卡片尺寸一致 —— 中英文混排时 line-height: normal 会给出不同行高，导致卡片高低不齐
  const sizes = await evaluate(`(() => {
    document.querySelectorAll('.game-card').forEach((c) => c.getAnimations().forEach((a) => a.finish()))
    const rects = [...document.querySelectorAll('.game-card')].map(c => c.getBoundingClientRect())
    const w = rects[0].width
    const h = rects[0].height
    return {
      w: Math.round(w),
      h: Math.round(h),
      uniform: rects.every(r => Math.abs(r.width - w) < 1 && Math.abs(r.height - h) < 1)
    }
  })()`)
  check('所有卡片尺寸一致', sizes.uniform === true, JSON.stringify(sizes))

  // 每张卡片带所属游戏的强调色
  const accents = await evaluate(`[...document.querySelectorAll('.game-card')].map(c => c.style.getPropertyValue('--card-accent'))`)
  check('每张卡片都有强调色', accents.length === EXPECTED_COUNT && accents.every(a => /^#[0-9a-fA-F]{6}$/.test(a)), accents.join(','))

  // 分类芯片只列出注册表里真实存在的分类
  const chips = await evaluate(`[...document.querySelectorAll('.filter-chip')].map(c => c.textContent).join('|')`)
  check('分类芯片来自注册表', chips === EXPECTED_CHIPS, chips)

  // 筛选：益智
  await evaluate(`[...document.querySelectorAll('.filter-chip')].find(c => c.textContent === '益智').click()`)
  await sleep(350)
  const puzzleCount = await evaluate(`document.querySelectorAll('.game-card:not(.game-card--hidden)').length`)
  check('筛选「益智」只剩益智游戏', puzzleCount === CATEGORY_COUNTS.puzzle, `可见 ${puzzleCount}`)
  const activeChip = await evaluate(`document.querySelector('.filter-chip--active')?.textContent || ''`)
  check('选中的芯片高亮', activeChip === '益智', activeChip)

  // 筛选：街机
  await evaluate(`[...document.querySelectorAll('.filter-chip')].find(c => c.textContent === '街机').click()`)
  await sleep(350)
  const arcadeCount = await evaluate(`document.querySelectorAll('.game-card:not(.game-card--hidden)').length`)
  check('筛选「街机」只剩街机游戏', arcadeCount === CATEGORY_COUNTS.arcade, `可见 ${arcadeCount}`)

  // 切回全部
  await evaluate(`[...document.querySelectorAll('.filter-chip')].find(c => c.textContent === '全部').click()`)
  await sleep(350)
  const allCount = await evaluate(`document.querySelectorAll('.game-card:not(.game-card--hidden)').length`)
  check(`切回「全部」恢复 ${EXPECTED_COUNT} 款`, allCount === EXPECTED_COUNT, `可见 ${allCount}`)

  // 图标微动效：卡片上的 SVG 确实带动画，且不是 none
  const animated = await evaluate(`[...document.querySelectorAll('.card-screen svg [class^="ic-"]')]
    .filter(el => { const n = getComputedStyle(el).animationName; return n && n !== 'none' })
    .map(el => getComputedStyle(el).animationName)`)
  check('卡片图标都在播放 CSS 动画', animated.length >= Math.min(8, EXPECTED_COUNT), `${animated.length} 个：${animated.join(',')}`)

  // 最高成绩标签与底部统计
  await evaluate(`localStorage.setItem('gs:snake.best', '42')`)
  await evaluate(`document.querySelector('[data-game-id="snake"]').click()`)
  await sleep(400)
  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(400)
  const snakeBadge = await evaluate(`document.querySelector('[data-game-id="snake"] .card-record').textContent`)
  check('卡片显示最高成绩标签', snakeBadge === '最佳 42', snakeBadge)
  const statsText = await evaluate(`document.getElementById('homeStats').textContent`)
  check('底部显示游戏总数与纪录数', new RegExp(`共 ${EXPECTED_COUNT} 款游戏 · 已创下 \\d+ 项纪录`).test(statsText), statsText)

  // 主题 token 进出游戏要复原
  const baseAccent = await evaluate(`getComputedStyle(document.body).getPropertyValue('--gs-accent').trim()`)
  await evaluate(`document.querySelector('[data-game-id="2048"]').click()`)
  await sleep(400)
  const gameAccent = await evaluate(`getComputedStyle(document.body).getPropertyValue('--gs-accent').trim()`)
  check('进入游戏后 --gs-accent 切到该游戏主题', gameAccent === '#ed9b40', `${baseAccent} -> ${gameAccent}`)
  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(400)
  const backAccent = await evaluate(`getComputedStyle(document.body).getPropertyValue('--gs-accent').trim()`)
  check('返回主页后 --gs-accent 复原', backAccent === baseAccent, `${gameAccent} -> ${backAccent}`)

  await shot('01-home.png')

  // ========== 2. 点击进入贪吃蛇：路由与挂载 ==========
  await evaluate(`document.querySelector('[data-game-id="snake"]').click()`)
  await sleep(400)
  const snakeHash = await evaluate(`window.location.hash`)
  check('路由变为 #/snake', snakeHash === '#/snake', snakeHash)
  const snakeMounted = await evaluate(`!!document.querySelector('#gameContent .console')`)
  check('贪吃蛇挂载成功', snakeMounted === true)
  const noTheme = await evaluate(`![...document.body.classList].some(c => c.startsWith('theme-'))`)
  check('贪吃蛇不切换主题（沿用默认暗色）', noTheme === true)

  // ========== 3. 玩法 ==========
  await evaluate(`document.getElementById('startBtn').click()`)
  await sleep(700)
  const headLeft = await evaluate(`document.querySelector('.snake > div').offsetLeft`)
  check('蛇头已从 150px 移动', headLeft !== 150, `offsetLeft=${headLeft}`)
  await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowUp', bubbles:true}))`)
  await sleep(500)
  const headTop = await evaluate(`document.querySelector('.snake > div').offsetTop`)
  check('方向键 ArrowUp 生效（蛇头上移）', headTop < 150, `offsetTop=${headTop}`)
  await shot('02-snake-playing.png')

  // ========== 4. 返回主页 ==========
  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(400)
  const backHash = await evaluate(`window.location.hash`)
  check('返回后路由变为 #/home', backHash === '#/home', backHash)
  const homeShown = await evaluate(`!document.querySelector('#gameContent .console') && document.getElementById('homeView').classList.contains('show')`)
  check('游戏 DOM 已清空并回到主页', homeShown === true)

  // ========== 5. 浏览器后退不应重新进入刚退出的游戏 ==========
  await evaluate(`history.back()`)
  await sleep(500)
  const afterBackHash = await evaluate(`window.location.hash`)
  const afterBackInGame = await evaluate(`!!document.querySelector('#gameContent .console')`)
  check('浏览器后退停留在主页，没有重新进入游戏', afterBackInGame === false, `hash=${afterBackHash}`)

  // ========== 6. 深链直达 ==========
  await evaluate(`window.location.hash = '#/snake'`)
  await sleep(400)
  const deepLink = await evaluate(`!!document.querySelector('#gameContent .console')`)
  check('深链 #/snake 直达游戏', deepLink === true)

  // ========== 7. 最高分持久化 ==========
  await evaluate(`localStorage.setItem('gs:snake.best', '7')`)
  await evaluate(`location.reload()`)
  await sleep(1200)
  await evaluate(`window.location.hash = '#/snake'`)
  await sleep(500)
  const bestText = await evaluate(`document.querySelector('#bestSlot .gs-hud-value')?.textContent || ''`)
  check('最高分从存档恢复并显示', bestText === '7', `best=${bestText}`)
  await shot('03-snake-best.png')

  // ========== 8. 游龙52式与主题 ==========
  await evaluate(`window.location.hash = '#/home'`)
  await sleep(300)
  await evaluate(`document.querySelector('[data-game-id="dragon52"]').click()`)
  await sleep(400)
  const dragonHash = await evaluate(`window.location.hash`)
  check('路由变为 #/dragon52', dragonHash === '#/dragon52', dragonHash)
  const themeOn = await evaluate(`document.body.classList.contains('theme-dragon52')`)
  check('游龙52式应用 theme-dragon52 主题', themeOn === true)
  const trackCells = await evaluate(`document.querySelectorAll('#trackGrid .track-cell').length`)
  check('牌堆轨道 52 格', trackCells === 52, `实际 ${trackCells}`)
  const dragonBest = await evaluate(`document.querySelector('#bestSlot .gs-hud-value')?.textContent || ''`)
  check('游龙52式显示历史最佳', /^\d+ : \d+$/.test(dragonBest), `best=${dragonBest}`)
  await shot('04-dragon52.png')

  await evaluate(`document.getElementById('drawBtn').click()`)
  await sleep(600)
  const cardNumber = await evaluate(`document.getElementById('cardNumber').textContent`)
  check('抽牌后牌号已显示', !!cardNumber && cardNumber.length > 0, `cardNumber=${cardNumber}`)
  const s0 = await evaluate(`document.getElementById('score0').textContent`)
  const s1 = await evaluate(`document.getElementById('score1').textContent`)
  check('抽牌后双方计分已更新', (Number(s0) + Number(s1)) > 0, `${s0} : ${s1}`)

  // ========== 9. 返回主页后主题复位 ==========
  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(400)
  const themeOff = await evaluate(`!document.body.classList.contains('theme-dragon52')`)
  check('返回主页后主题已移除', themeOff === true)
  const homeAgain = await evaluate(`document.getElementById('homeView').classList.contains('show')`)
  check('返回主页正常', homeAgain === true)

  // ========== 10. 未知路由回落 ==========
  await evaluate(`window.location.hash = '#/not-a-game'`)
  await sleep(500)
  const fallback = await evaluate(`document.getElementById('homeView').classList.contains('show')`)
  const fallbackHash = await evaluate(`window.location.hash`)
  check('未知路由回落到主页', fallback === true, `hash=${fallbackHash}`)

  // ========== 11. 2048 ==========
  await evaluate(`window.location.hash = '#/2048'`)
  await sleep(500)
  const g2048Mounted = await evaluate(`!!document.querySelector('#gameContent .g2048')`)
  check('2048 挂载成功', g2048Mounted === true)
  const theme2048 = await evaluate(`document.body.classList.contains('theme-2048')`)
  check('2048 应用 theme-2048 主题', theme2048 === true)
  const gridCells = await evaluate(`document.querySelectorAll('.g2048-cell').length`)
  check('棋盘 16 格', gridCells === 16, `实际 ${gridCells}`)
  const initialTiles = await evaluate(`document.querySelectorAll('.g2048-tile').length`)
  check('开局生成 2 个方块', initialTiles === 2, `实际 ${initialTiles}`)
  const scoreText = await evaluate(`document.querySelector('#hudSlot .gs-hud-value')?.textContent || ''`)
  check('分数信息条已渲染', scoreText === '0', `score=${scoreText}`)

  const readBoard = `[...document.querySelectorAll('.g2048-tile')].map(e => e.dataset.v + '@' + e.style.getPropertyValue('--x') + ',' + e.style.getPropertyValue('--y')).sort().join('|')`
  const beforeMove = await evaluate(readBoard)
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', {key:'${key}', bubbles:true}))`)
    await sleep(220)
  }
  const afterMove = await evaluate(readBoard)
  check('方向键驱动方块移动', beforeMove !== afterMove, `before=${beforeMove} after=${afterMove}`)
  const tileCount = await evaluate(`document.querySelectorAll('.g2048-tile').length`)
  check('移动后棋盘方块数量合理', tileCount >= 2, `实际 ${tileCount}`)

  // 方块必须与对应的网格格严格对齐（纯 CSS 定位，逻辑测试发现不了）
  const alignment = await evaluate(`(() => {
    const cells = [...document.querySelectorAll('.g2048-cell')]
    const tiles = [...document.querySelectorAll('.g2048-tile:not(.g2048-tile--absorbed)')]
    if (!tiles.length) return 'no-tiles'
    for (const t of tiles) {
      const x = parseInt(t.style.getPropertyValue('--x'))
      const y = parseInt(t.style.getPropertyValue('--y'))
      const cell = cells[y * 4 + x]
      if (!cell) return 'missing-cell'
      const a = t.getBoundingClientRect()
      const b = cell.getBoundingClientRect()
      if (Math.abs(a.left - b.left) > 1 || Math.abs(a.top - b.top) > 1) return 'misaligned'
    }
    return 'aligned'
  })()`)
  check('方块与网格格严格对齐', alignment === 'aligned', alignment)
  await shot('05-2048.png')

  // 滑动操控：四个方向各滑一次。单个方向可能被堵住（2048 会忽略无效移动），
  // 所以不能断言某一次滑动一定改变棋盘 —— 只要有一个方向生效即可
  const beforeSwipe = await evaluate(readBoard)
  const swipes = [
    [100, 100, 100, 180],
    [180, 100, 100, 100],
    [100, 180, 100, 100],
    [100, 100, 180, 100]
  ]
  for (const [x1, y1, x2, y2] of swipes) {
    await evaluate(`(() => {
      const board = document.getElementById('board')
      board.dispatchEvent(new MouseEvent('pointerdown', {clientX: ${x1}, clientY: ${y1}, bubbles: true}))
      board.dispatchEvent(new MouseEvent('pointerup', {clientX: ${x2}, clientY: ${y2}, bubbles: true}))
    })()`)
    await sleep(220)
  }
  const afterSwipe = await evaluate(readBoard)
  check('滑动操控生效', beforeSwipe !== afterSwipe, `before=${beforeSwipe} after=${afterSwipe}`)

  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(400)
  const theme2048Off = await evaluate(`!document.body.classList.contains('theme-2048')`)
  check('返回主页后 2048 主题已移除', theme2048Off === true)

  // ========== 12. 扫雷 ==========
  await evaluate(`window.location.hash = '#/minesweeper'`)
  await sleep(500)
  const msMounted = await evaluate(`!!document.querySelector('#gameContent .ms')`)
  check('扫雷挂载成功', msMounted === true)
  const msTheme = await evaluate(`document.body.classList.contains('theme-minesweeper')`)
  check('扫雷应用 theme-minesweeper 主题', msTheme === true)
  const easyCells = await evaluate(`document.querySelectorAll('.ms-cell').length`)
  check('初级棋盘 81 格', easyCells === 81, `实际 ${easyCells}`)
  const minesCounter = await evaluate(`document.querySelector('#hudSlot .gs-hud-value')?.textContent || ''`)
  check('雷数计数显示 10', minesCounter === '10', `mines=${minesCounter}`)

  // 首击：必定安全，且会翻开一片
  await evaluate(`(() => {
    const cell = document.querySelector('.ms-cell')
    cell.dispatchEvent(new MouseEvent('pointerdown', {bubbles: true, button: 0}))
    cell.dispatchEvent(new MouseEvent('pointerup', {bubbles: true, button: 0}))
  })()`)
  await sleep(300)
  const revealedCount = await evaluate(`document.querySelectorAll('.ms-cell--revealed').length`)
  check('首击翻开了一片区域', revealedCount > 0, `翻开 ${revealedCount} 格`)
  const hitMine = await evaluate(`document.querySelectorAll('.ms-cell--hit').length`)
  check('首击不会踩到雷', hitMine === 0, `踩雷 ${hitMine} 处`)

  // 右键插旗
  await evaluate(`(() => {
    const cells = [...document.querySelectorAll('.ms-cell:not(.ms-cell--revealed)')]
    cells[0].dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true}))
  })()`)
  await sleep(200)
  const flagCount = await evaluate(`document.querySelectorAll('.ms-cell--flag').length`)
  check('右键可以插旗', flagCount === 1, `旗子 ${flagCount} 面`)
  const minesAfterFlag = await evaluate(`document.querySelector('#hudSlot .gs-hud-value')?.textContent || ''`)
  check('插旗后雷数减一', minesAfterFlag === '9', `mines=${minesAfterFlag}`)
  await shot('06-minesweeper.png')

  // 切换到中级：棋盘变成 16×16
  await evaluate(`document.querySelector('.ms-level[data-level="normal"]').click()`)
  await sleep(300)
  const normalCells = await evaluate(`document.querySelectorAll('.ms-cell').length`)
  check('切换中级后棋盘 256 格', normalCells === 256, `实际 ${normalCells}`)
  const minesNormal = await evaluate(`document.querySelector('#hudSlot .gs-hud-value')?.textContent || ''`)
  check('中级雷数显示 40', minesNormal === '40', `mines=${minesNormal}`)

  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(400)
  const msThemeOff = await evaluate(`!document.body.classList.contains('theme-minesweeper')`)
  check('返回主页后扫雷主题已移除', msThemeOff === true)

  // ========== 13. 记忆翻牌 ==========
  await evaluate(`window.location.hash = '#/memory'`)
  await sleep(500)
  const mmMounted = await evaluate(`!!document.querySelector('#gameContent .mm')`)
  check('记忆翻牌挂载成功', mmMounted === true)
  const mmTheme = await evaluate(`document.body.classList.contains('theme-memory')`)
  check('记忆翻牌应用 theme-memory 主题', mmTheme === true)
  const easyCards = await evaluate(`document.querySelectorAll('.mm-card').length`)
  check('简单难度 16 张牌', easyCards === 16, `实际 ${easyCards}`)

  // 牌面初始必须朝下。用 elementFromPoint 命中测试看哪一面真的在最上层 ——
  // 只看 flipped 类名发现不了 CSS 3D 正反面写反的问题
  const visibleFace = (index) => evaluate(`(() => {
    const card = document.querySelectorAll('.mm-card')[${index}]
    const r = card.getBoundingClientRect()
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    const face = el ? el.closest('.mm-card-face') : null
    return face ? face.className : 'none'
  })()`)
  const faceBefore = await visibleFace(0)
  check('牌面初始朝下（显示牌背）', faceBefore.includes('mm-card-back'), faceBefore)

  // 找出牌面相同的两张（配对判定必须基于真实牌面，不能基于下标）
  const pair = await evaluate(`(() => {
    const cards = [...document.querySelectorAll('.mm-card')]
    const seen = {}
    for (let i = 0; i < cards.length; i++) {
      const key = cards[i].querySelector('.mm-card-front').textContent
      if (seen[key] !== undefined) return [seen[key], i]
      seen[key] = i
    }
    return null
  })()`)
  check('牌堆中存在可配对的牌', Array.isArray(pair), JSON.stringify(pair))

  if (Array.isArray(pair)) {
    // 先翻开第一张
    await evaluate(`document.querySelectorAll('.mm-card')[${pair[0]}].click()`)
    await sleep(250)
    const flippedCount = await evaluate(`document.querySelectorAll('.mm-card--flipped').length`)
    check('点按可以翻开牌面', flippedCount === 1, `翻开 ${flippedCount} 张`)
    const faceAfter = await visibleFace(pair[0])
    check('翻开后显示牌面（花色点数）', faceAfter.includes('mm-card-front'), faceAfter)

    // 再翻开相同牌面的一张
    await evaluate(`document.querySelectorAll('.mm-card')[${pair[1]}].click()`)
    await sleep(300)
    const matchedCount = await evaluate(`document.querySelectorAll('.mm-card--matched').length`)
    check('相同牌面配对成功', matchedCount === 2, `配对 ${matchedCount} 张`)
    const movesText = await evaluate(`document.querySelector('#hudSlot .gs-hud-value')?.textContent || ''`)
    check('步数计数为 1', movesText === '1', `moves=${movesText}`)
  }
  await shot('07-memory.png')

  // 切换到困难：24 张牌
  await evaluate(`document.querySelectorAll('.mm-level')[2].click()`)
  await sleep(300)
  const hardCards = await evaluate(`document.querySelectorAll('.mm-card').length`)
  check('切换困难后 24 张牌', hardCards === 24, `实际 ${hardCards}`)
  const hardCols = await evaluate(`document.getElementById('grid').dataset.cols`)
  check('困难难度为 6 列', hardCols === '6', `cols=${hardCols}`)

  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(400)
  const mmThemeOff = await evaluate(`!document.body.classList.contains('theme-memory')`)
  check('返回主页后记忆翻牌主题已移除', mmThemeOff === true)

  // ========== 14. 打砖块 ==========
  await evaluate(`window.location.hash = '#/breakout'`)
  // 物理引擎是按需 chunk，要等它加载完
  let bkMounted = false
  for (let i = 0; i < 40; i++) {
    await sleep(150)
    bkMounted = await evaluate(`!!document.querySelector('#gameContent #canvas')`)
    if (bkMounted) break
  }
  check('打砖块挂载成功（物理引擎按需加载完成）', bkMounted === true)
  const bkTheme = await evaluate(`document.body.classList.contains('theme-breakout')`)
  check('打砖块应用 theme-breakout 主题', bkTheme === true)
  const canvasSize = await evaluate(`(() => {
    const c = document.getElementById('canvas')
    return c ? c.width + 'x' + c.height : 'none'
  })()`)
  check('画布已按 DPR 分配尺寸', canvasSize !== 'none' && !canvasSize.startsWith('0'), canvasSize)

  // 采样画布内容：在 rAF 回调里取，游戏的渲染先于它执行
  const canvasSignature = `new Promise(resolve => {
    requestAnimationFrame(() => {
      const c = document.getElementById('canvas')
      if (!c) { resolve({ h: 0, colors: 0 }); return }
      const ctx = c.getContext('2d')
      const d = ctx.getImageData(0, 0, c.width, c.height).data
      let h = 0
      const colors = new Set()
      for (let i = 0; i < d.length; i += 41 * 4) {
        colors.add(d[i] + ',' + d[i+1] + ',' + d[i+2])
        h = (h * 31 + d[i] + d[i+1] * 3 + d[i+2] * 7) >>> 0
      }
      resolve({ h, colors: colors.size })
    })
  })`
  const painted = await evaluate(canvasSignature)
  check('画布已绘制内容（砖块着色）', painted.colors > 3, `颜色数 ${painted.colors}`)

  // 检查关键颜色是否真的出现在画面上：砖块色板、挡板色、球色
  const palette = await evaluate(`new Promise(resolve => {
    requestAnimationFrame(() => {
      const c = document.getElementById('canvas')
      const ctx = c.getContext('2d')
      const d = ctx.getImageData(0, 0, c.width, c.height).data
      const counts = {}
      for (let i = 0; i < d.length; i += 4) {
        const key = d[i] + ',' + d[i+1] + ',' + d[i+2]
        counts[key] = (counts[key] || 0) + 1
      }
      const has = (r, g, b) => (counts[r + ',' + g + ',' + b] || 0) > 50
      resolve({
        brickRed: has(255, 107, 107),
        brickOrange: has(255, 169, 77),
        brickGreen: has(105, 219, 124),
        paddle: has(77, 171, 247),
        ball: has(255, 212, 59)
      })
    })
  })`)
  check('砖块色板已上屏（红/橙/绿）', palette.brickRed && palette.brickOrange && palette.brickGreen, JSON.stringify(palette))
  check('挡板与球已上屏', palette.paddle && palette.ball, JSON.stringify(palette))

  // 发球：点一下画面，球应当开始运动
  await evaluate(`(() => {
    const c = document.getElementById('canvas')
    const r = c.getBoundingClientRect()
    c.dispatchEvent(new PointerEvent('pointerdown', {
      clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true
    }))
  })()`)
  await sleep(250)
  const sigA = await evaluate(canvasSignature)
  await sleep(400)
  const sigB = await evaluate(canvasSignature)
  check('发球后球在运动（画面持续变化）', sigA.h !== sigB.h, `h ${sigA.h} vs ${sigB.h}`)
  await shot('08-breakout.png')

  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(500)
  const bkThemeOff = await evaluate(`!document.body.classList.contains('theme-breakout')`)
  check('返回主页后打砖块主题已移除', bkThemeOff === true)

  // ========== 15. 生命游戏 ==========
  await evaluate(`window.location.hash = '#/conway'`)
  await sleep(500)
  const lifeMounted = await evaluate(`!!document.querySelector('#gameContent .life')`)
  check('生命游戏挂载成功', lifeMounted === true)
  const lifeTheme = await evaluate(`document.body.classList.contains('theme-life')`)
  check('生命游戏应用 theme-life 主题', lifeTheme === true)
  const lifeCanvas = await evaluate(`(() => {
    const c = document.getElementById('canvas')
    return c ? c.width + 'x' + c.height : 'none'
  })()`)
  check('生命游戏画布已分配尺寸', lifeCanvas !== 'none' && !lifeCanvas.startsWith('0'), lifeCanvas)

  const hudValues = `() => [...document.querySelectorAll('#hudSlot .gs-hud-value')].map(e => e.textContent).join(',')`
  const initialHud = await evaluate(`(${hudValues})()`)
  check('初始计数为 0 代 0 活细胞', initialHud === '0,0', initialHud)

  // 点一个格子：应该点亮一格
  await evaluate(`(() => {
    const c = document.getElementById('canvas')
    const r = c.getBoundingClientRect()
    c.dispatchEvent(new PointerEvent('pointerdown', {
      clientX: r.left + r.width * 0.3, clientY: r.top + r.height * 0.3, bubbles: true
    }))
  })()`)
  await sleep(200)
  const afterClick = await evaluate(`(${hudValues})()`)
  check('点格子可以点亮一格', afterClick.endsWith(',1'), afterClick)

  // 选中滑翔机图案后点棋盘：应该放置 5 格
  await evaluate(`[...document.querySelectorAll('.life-pattern')].find(b => b.textContent.includes('滑翔机')).click()`)
  await sleep(200)
  await evaluate(`(() => {
    const c = document.getElementById('canvas')
    const r = c.getBoundingClientRect()
    c.dispatchEvent(new PointerEvent('pointerdown', {
      clientX: r.left + r.width * 0.6, clientY: r.top + r.height * 0.6, bubbles: true
    }))
  })()`)
  await sleep(200)
  const afterPattern = await evaluate(`(${hudValues})()`)
  check('放置滑翔机图案（+5 格）', afterPattern.endsWith(',6'), afterPattern)

  // 随机填充
  await evaluate(`[...document.querySelectorAll('.life-btn')].find(b => b.textContent.includes('随机')).click()`)
  await sleep(250)
  const afterRandom = await evaluate(`(${hudValues})()`)
  const randomAlive = Number(afterRandom.split(',')[1])
  check('随机填充后有大量活细胞', randomAlive > 100, `存活 ${randomAlive}`)

  // 画布像素：背景、亮起的细胞、以及辉光带来的渐变层次
  const lifePalette = await evaluate(`new Promise(resolve => {
    requestAnimationFrame(() => {
      const c = document.getElementById('canvas')
      const ctx = c.getContext('2d')
      const d = ctx.getImageData(0, 0, c.width, c.height).data
      const counts = {}
      let bright = 0
      for (let i = 0; i < d.length; i += 4) {
        const key = d[i] + ',' + d[i+1] + ',' + d[i+2]
        counts[key] = (counts[key] || 0) + 1
        if (d[i] > 140 && d[i+1] > 130 && d[i+2] > 180) bright++
      }
      resolve({
        background: (counts['8,6,15'] || 0) > 1000,
        bright: bright,
        colors: Object.keys(counts).length
      })
    })
  })`)
  check('生命游戏画布已绘制（背景 + 亮起的细胞）', lifePalette.background && lifePalette.bright > 200, JSON.stringify(lifePalette))
  check('辉光渐变产生了丰富的色彩层次', lifePalette.colors > 50, `颜色数 ${lifePalette.colors}`)

  // 播放：代数应当增长
  await evaluate(`[...document.querySelectorAll('.life-btn')].find(b => b.textContent.includes('播放')).click()`)
  await sleep(700)
  const afterPlay = await evaluate(`(${hudValues})()`)
  const gen = Number(afterPlay.split(',')[0])
  check('播放后代数在增长', gen > 0, `代数 ${gen}`)
  await shot('09-conway.png')

  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(400)
  const lifeThemeOff = await evaluate(`!document.body.classList.contains('theme-life')`)
  check('返回主页后生命游戏主题已移除', lifeThemeOff === true)

  // ========== 16. 五子棋 ==========
  await evaluate(`window.location.hash = '#/gomoku'`)
  await sleep(500)
  const gmMounted = await evaluate(`!!document.querySelector('#gameContent .gm')`)
  check('五子棋挂载成功', gmMounted === true)
  const gmTheme = await evaluate(`document.body.classList.contains('theme-gomoku')`)
  check('五子棋应用 theme-gomoku 主题', gmTheme === true)
  const gmCanvas = await evaluate(`(() => {
    const c = document.getElementById('canvas')
    return c ? c.width + 'x' + c.height : 'none'
  })()`)
  check('五子棋画布已分配尺寸', gmCanvas !== 'none' && !gmCanvas.startsWith('0'), gmCanvas)

  const gmHud = `() => [...document.querySelectorAll('#hudSlot .gs-hud-value')].map(e => e.textContent).join(',')`
  check('开局 0 步、轮到你', (await evaluate(`(${gmHud})()`)) === '0,你', await evaluate(`(${gmHud})()`))

  // 在交叉点上落一子
  const clickPoint = (row, col) => evaluate(`(() => {
    const c = document.getElementById('canvas')
    const r = c.getBoundingClientRect()
    // 棋盘 15 路：PADDING 22 + i*30，总 464
    const x = r.left + (22 + ${col} * 30) / 464 * r.width
    const y = r.top + (22 + ${row} * 30) / 464 * r.height
    c.dispatchEvent(new PointerEvent('pointerdown', {clientX: x, clientY: y, bubbles: true}))
  })()`)

  await clickPoint(7, 7)
  await sleep(1500)
  const gmAfterMove = await evaluate(`(${gmHud})()`)
  check('落子后电脑应手（共 2 步）', gmAfterMove.startsWith('2'), gmAfterMove)
  check('应手后回到你的回合', gmAfterMove.endsWith(',你'), gmAfterMove)

  // 悔棋：撤掉一整回合
  await evaluate(`[...document.querySelectorAll('.gm-toolbar .gs-btn')].find(b => b.textContent.includes('悔棋')).click()`)
  await sleep(300)
  const gmAfterUndo = await evaluate(`(${gmHud})()`)
  check('悔棋回到 0 步', gmAfterUndo.startsWith('0'), gmAfterUndo)

  // 切换难度
  await evaluate(`[...document.querySelectorAll('.gm-level')].find(b => b.textContent.includes('困难')).click()`)
  await sleep(300)
  const hardActive = await evaluate(`[...document.querySelectorAll('.gm-level')].some(b => b.textContent.includes('困难') && b.className.includes('gm-level--active'))`)
  check('可以切换电脑难度', hardActive === true)

  // 再落一子，确认画面确实有棋子（棋盘底色 + 黑子 + 白子）
  await clickPoint(7, 8)
  await sleep(1800)
  const gmPixels = await evaluate(`new Promise(resolve => {
    requestAnimationFrame(() => {
      const c = document.getElementById('canvas')
      const ctx = c.getContext('2d')
      const d = ctx.getImageData(0, 0, c.width, c.height).data
      let dark = 0
      let light = 0
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] < 40 && d[i+1] < 40 && d[i+2] < 40) dark++
        if (d[i] > 200 && d[i+1] > 200 && d[i+2] > 200) light++
      }
      resolve({ dark, light })
    })
  })`)
  check('棋盘上画出了黑白子', gmPixels.dark > 100 && gmPixels.light > 100, JSON.stringify(gmPixels))
  await shot('10-gomoku.png')

  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(400)
  const gmThemeOff = await evaluate(`!document.body.classList.contains('theme-gomoku')`)
  check('返回主页后五子棋主题已移除', gmThemeOff === true)

  // ========== 17. 小行星（3D） ==========
  await check3dScene({
    id: 'asteroids', name: '小行星', theme: 'asteroids',
    evaluate, check, sleep, minColors: 20
  })

  const asShell = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('小行星默认使用大屏掌机外壳', asShell === 'hybrid', String(asShell))
  const asStageSize = await evaluate(`(() => {
    const r = document.querySelector('#gameContent .cn-stage').getBoundingClientRect()
    return { w: Math.round(r.width), h: Math.round(r.height) }
  })()`)
  check('大屏掌机画面高度 ≥ 300px', asStageSize.h >= 300, JSON.stringify(asStageSize))

  await evaluate(`document.querySelector('#gameContent canvas').dataset.keep = '1'`)
  await evaluate(`document.querySelector('.cn-appearance-btn').click()`)
  await sleep(200)
  await evaluate(`document.querySelector('[data-shell-choice="portrait"]').click()`)
  await sleep(300)
  const asShellSwitched = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('可切换为复古竖机外壳', asShellSwitched === 'portrait', String(asShellSwitched))
  await evaluate(`document.querySelector('[data-picker-tab="body"]').click()`)
  await evaluate(`document.querySelector('[data-body-choice="ivory"]').click()`)
  await sleep(200)
  const asBody = await evaluate(`document.querySelector('#gameContent .console')?.dataset.body`)
  check('机身可独立更换', asBody === 'ivory', String(asBody))
  const asKept = await evaluate(`document.querySelector('#gameContent canvas')?.dataset.keep === '1'`)
  check('切换外壳与机身不重开游戏', asKept === true)
  await evaluate(`document.querySelector('[data-close-picker]').click()`)
  await sleep(200)

  // 街机柜外壳：4:3 屏 + 透视斜面板，键帽命中区必须仍然对得上
  await evaluate(`document.querySelector('.cn-appearance-btn').click()`)
  await sleep(200)
  await evaluate(`document.querySelector('[data-shell-choice="arcade"]').click()`)
  await sleep(300)
  const arcadeShell = await evaluate(`(() => {
    const consoleEl = document.querySelector('#gameContent .console')
    const stage = document.querySelector('#gameContent .cn-stage').getBoundingClientRect()
    return {
      shell: consoleEl?.dataset.shell,
      ratio: +(stage.width / stage.height).toFixed(2),
      w: Math.round(stage.width),
      h: Math.round(stage.height)
    }
  })()`)
  check('可切换为街机柜外壳', arcadeShell.shell === 'arcade', String(arcadeShell.shell))
  check('街机柜屏幕接近 4:3', Math.abs(arcadeShell.ratio - 4 / 3) < 0.12, JSON.stringify(arcadeShell))
  // 机身换回跟随游戏，截图里才是这款游戏的配色
  await evaluate(`document.querySelector('[data-picker-tab="body"]').click()`)
  await evaluate(`document.querySelector('[data-body-choice="auto"]').click()`)
  await sleep(200)
  // 命中测试必须在选择层关闭后做，否则量到的是覆盖层
  await evaluate(`document.querySelector('[data-close-picker]').click()`)
  await sleep(300)
  const arcadeHits = await evaluate(`[...document.querySelectorAll('.cn-key')].filter(b => b.offsetParent).map(b => {
    const r = b.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return { key: b.dataset.hold || b.dataset.dir || '', ok: !!hit && (hit === b || b.contains(hit)) }
  })`)
  check('斜面板上每个键帽都能命中', arcadeHits.length > 0 && arcadeHits.every(item => item.ok), JSON.stringify(arcadeHits))
  await shot('23-shell-arcade.png')

  // 全幅沉浸：画面铺满视口，浮层可隐藏，退出回到上一套外壳
  await evaluate(`document.querySelector('.cn-appearance-btn').click()`)
  await sleep(200)
  await evaluate(`document.querySelector('[data-shell-choice="immersive"]').click()`)
  await sleep(400)
  const immersiveShell = await evaluate(`(() => {
    const consoleEl = document.querySelector('#gameContent .console')
    const box = consoleEl.getBoundingClientRect()
    const stage = document.querySelector('#gameContent .cn-stage').getBoundingClientRect()
    return {
      shell: consoleEl.dataset.shell,
      position: getComputedStyle(consoleEl).position,
      full: Math.abs(box.left) < 1 && Math.abs(box.top) < 1 &&
        Math.abs(box.width - innerWidth) < 1 && Math.abs(box.height - innerHeight) < 1,
      ratio: +((stage.width * stage.height) / (innerWidth * innerHeight)).toFixed(2),
      stage: Math.round(stage.width) + 'x' + Math.round(stage.height),
      viewport: innerWidth + 'x' + innerHeight
    }
  })()`)
  check('可切换为全幅沉浸外壳', immersiveShell.shell === 'immersive' && immersiveShell.position === 'fixed', JSON.stringify(immersiveShell))
  check('全幅外壳铺满整个视口', immersiveShell.full === true, JSON.stringify(immersiveShell))
  check('全幅模式下画面占视口 ≥ 85%', immersiveShell.ratio >= 0.85, JSON.stringify(immersiveShell))
  const immersiveKept = await evaluate(`document.querySelector('#gameContent canvas')?.dataset.keep === '1'`)
  check('切到全幅模式不重开游戏', immersiveKept === true)
  const immersiveTools = await evaluate(`!document.querySelector('[data-immersive-tools]').hidden`)
  check('全幅模式下出现退出与隐藏按键入口', immersiveTools === true)
  await evaluate(`document.querySelector('[data-immersive-toggle]').click()`)
  await sleep(200)
  const keysHidden = await evaluate(`(() => {
    const consoleEl = document.querySelector('#gameContent .console')
    const controls = document.querySelector('#gameContent .cn-controls')
    return { cls: consoleEl.classList.contains('cn-ctrl-hidden'), display: controls ? getComputedStyle(controls).display : 'none' }
  })()`)
  check('全幅模式下按键浮层可隐藏', keysHidden.cls === true && keysHidden.display === 'none', JSON.stringify(keysHidden))
  await evaluate(`document.querySelector('[data-immersive-toggle]').click()`)
  await evaluate(`document.querySelector('[data-close-picker]').click()`)
  await sleep(300)
  const exitHit = await evaluate(`(() => {
    const b = document.querySelector('.cn-marquee [data-immersive-exit]')
    const r = b.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return { sized: r.width > 0 && r.height > 0, ok: !!hit && (hit === b || b.contains(hit)) }
  })()`)
  check('全幅模式的退出按钮浮在画面上且可点', exitHit.sized === true && exitHit.ok === true, JSON.stringify(exitHit))
  await shot('24-shell-immersive.png')
  const immersiveNoScroll = await evaluate(`document.documentElement.scrollHeight <= innerHeight + 1`)
  check('全幅模式下页面不产生滚动', immersiveNoScroll === true)
  await evaluate(`document.querySelector('.cn-appearance-btn').click()`)
  await sleep(200)
  await evaluate(`document.querySelector('[data-immersive-exit]').click()`)
  await sleep(300)
  const afterExit = await evaluate(`(() => {
    const consoleEl = document.querySelector('#gameContent .console')
    return { shell: consoleEl.dataset.shell, toolsHidden: document.querySelector('[data-immersive-tools]').hidden }
  })()`)
  check('退出全幅回到上一套外壳', afterExit.shell === 'arcade', JSON.stringify(afterExit))
  check('退出全幅后收起全幅专用入口', afterExit.toolsHidden === true, JSON.stringify(afterExit))

  // 换回大屏掌机，后续按键断言仍按默认外壳来
  await evaluate(`document.querySelector('.cn-appearance-btn').click()`)
  await sleep(200)
  await evaluate(`document.querySelector('[data-shell-choice="hybrid"]').click()`)
  await evaluate(`document.querySelector('[data-close-picker]').click()`)
  await sleep(300)
  const restoredShell = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('可以切回大屏掌机外壳', restoredShell === 'hybrid', String(restoredShell))

  // 操作：推进 + 开火，不应抛异常
  await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowUp', bubbles:true}))`)
  await sleep(300)
  await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', {key:' ', bubbles:true}))`)
  await sleep(300)
  await evaluate(`document.dispatchEvent(new KeyboardEvent('keyup', {key:'ArrowUp', bubbles:true}))`)
  await sleep(300)
  const asAlive = await evaluate(`!!document.querySelector('#gameContent canvas')`)
  check('推进与开火后场景仍在运行', asAlive === true, '')
  const asScore = await evaluate(`document.querySelector('#hudSlot .gs-hud-value')?.textContent || ''`)
  // 打出去的子弹有可能真打中陨石，分数涨了才是对的 —— 只断言它是个数
  check('分数信息条已渲染', /^\d+$/.test(asScore), `score=${asScore}`)

  // 触屏按键：手机上唯一的操控入口，必须存在、够大、且接对了动作
  const touchKeys = await evaluate(`[...document.querySelectorAll('.cn-key[data-hold], .cn-key[data-dir]')].map(b => {
    const r = b.getBoundingClientRect()
    return { hold: b.dataset.hold || b.dataset.dir || '', label: b.textContent.trim(), h: Math.round(r.height), w: Math.round(r.width) }
  })`)
  check('有一组可点的触屏按键', touchKeys.length === 4, JSON.stringify(touchKeys))
  check('每个按键都够大（≥44px 高）', touchKeys.every(k => k.h >= 44), `高度 ${touchKeys.map(k => k.h).join(',')}`)
  check('四个按键分别对应左转/右转/推进/开火', touchKeys.map(k => k.hold).join(',') === 'left,right,thrust,fire', touchKeys.map(k => k.hold).join(','))
  check('左右转向键标签正确', touchKeys[0].label === '◀' && touchKeys[1].label === '▶', touchKeys.slice(0, 2).map(k => k.label).join(','))

  // 按下 / 抬起要真正进入、解除按下态
  await evaluate(`document.querySelector('.cn-key[data-dir="left"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 1}))`)
  await sleep(150)
  const keyDown = await evaluate(`document.querySelector('.cn-key[data-dir="left"]').classList.contains('is-down')`)
  check('按下触屏键进入按下态', keyDown === true)
  await evaluate(`document.querySelector('.cn-key[data-dir="left"]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 1}))`)
  await sleep(150)
  const keyUp = await evaluate(`!document.querySelector('.cn-key[data-dir="left"]').classList.contains('is-down')`)
  check('抬起触屏键解除按下态', keyUp === true)

  // 长按开火不应把场景弄崩
  await evaluate(`document.querySelector('.cn-key[data-hold="fire"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 2}))`)
  await sleep(700)
  await evaluate(`document.querySelector('.cn-key[data-hold="fire"]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 2}))`)
  await sleep(200)
  const afterFire = await evaluate(`!!document.querySelector('#gameContent canvas')`)
  check('长按开火后场景仍在运行', afterFire === true, '')
  await shot('11-asteroids.png')

  // 全幅模式下直接回主页：不能留下固定定位或锁滚动
  await evaluate(`document.querySelector('.cn-appearance-btn').click()`)
  await sleep(200)
  await evaluate(`document.querySelector('[data-shell-choice="immersive"]').click()`)
  await sleep(300)
  await evaluate(`document.querySelector('[data-close-picker]').click()`)
  await sleep(200)
  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(500)
  const immersiveLeft = await evaluate(`(() => {
    const body = getComputedStyle(document.body)
    return {
      console: !!document.querySelector('.console'),
      cards: document.querySelectorAll('.game-card').length,
      bodyOverflow: body.overflow,
      scrollable: document.documentElement.scrollHeight >= document.documentElement.clientHeight
    }
  })()`)
  check('从全幅模式离开后不残留外壳节点', immersiveLeft.console === false, JSON.stringify(immersiveLeft))
  check('从全幅模式离开后主页正常渲染', immersiveLeft.cards === EXPECTED_COUNT, JSON.stringify(immersiveLeft))
  check('从全幅模式离开后页面未被锁滚动', immersiveLeft.bodyOverflow !== 'hidden' && immersiveLeft.scrollable === true, JSON.stringify(immersiveLeft))
  await evaluate(`localStorage.removeItem('gs:shell.asteroids')`)
  const asThemeOff = await evaluate(`!document.body.classList.contains('theme-asteroids')`)
  check('返回主页后小行星主题已移除', asThemeOff === true)

  // ========== 18. 霓虹 3D 贪吃蛇 ==========
  await check3dScene({
    id: 'neon-snake', name: '霓虹贪吃蛇', theme: 'neon',
    evaluate, check, sleep, minColors: 15
  })

  // 方向键：手机上唯一能转向的入口
  const nsKeys = await evaluate(`[...document.querySelectorAll('.cn-key[data-dir]')].map(b => {
    const r = b.getBoundingClientRect()
    return { dir: b.dataset.dir || '', h: Math.round(r.height), w: Math.round(r.width) }
  })`)
  check('有四个方向键', nsKeys.length === 4, JSON.stringify(nsKeys))
  check('每个方向键都够大（≥44px 高）', nsKeys.every(k => k.h >= 44), `高度 ${nsKeys.map(k => k.h).join(',')}`)
  check('方向键依次对应上/左/下/右', nsKeys.map(k => k.dir).join(',') === 'up,left,down,right', nsKeys.map(k => k.dir).join(','))

  const nsBoost = await evaluate(`(() => {
    const b = document.querySelector('.cn-key[data-hold="boost"]')
    if (!b) return { exists: false }
    const r = b.getBoundingClientRect()
    return { exists: true, x: Math.round(r.left), y: Math.round(r.top), h: Math.round(r.height), vw: window.innerWidth }
  })()`)
  check('右侧有加速键', nsBoost.exists && nsBoost.x > nsBoost.vw / 2, JSON.stringify(nsBoost))
  check('加速键够大（≥44px 高）', nsBoost.h >= 44, String(nsBoost.h))

  await evaluate(`window.location.hash = '#/home'`)
  await sleep(300)
  await evaluate(`window.location.hash = '#/neon-snake'`)
  for (let i = 0; i < 40; i++) {
    await sleep(200)
    if (await evaluate(`!!document.querySelector('#gameContent canvas')`)) break
  }
  await sleep(300)
  const boostEnergy = () => evaluate(`Number(document.querySelector('#hudSlot .gs-hud-cell:nth-child(4) .gs-hud-value')?.textContent || 0)`)
  const energyBefore = await boostEnergy()
  await evaluate(`document.querySelector('.cn-key[data-hold="boost"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 4}))`)
  await sleep(400)
  const energyDuring = await boostEnergy()
  check('按住加速消耗能量', energyDuring < energyBefore, `${energyBefore} -> ${energyDuring}`)
  const boostDown = await evaluate(`document.querySelector('.cn-key[data-hold="boost"]').classList.contains('is-down')`)
  check('加速键进入按下态', boostDown === true)
  await evaluate(`document.querySelector('.cn-key[data-hold="boost"]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 4}))`)
  await sleep(400)
  const energyAfter = await boostEnergy()
  check('松开加速恢复能量', energyAfter > energyDuring, `${energyDuring} -> ${energyAfter}`)
  const boostUp = await evaluate(`!document.querySelector('.cn-key[data-hold="boost"]').classList.contains('is-down')`)
  check('松开加速键解除按下态', boostUp === true)

  await evaluate(`document.querySelector('.cn-key[data-dir][data-dir="down"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 3}))`)
  await sleep(700)
  const nsAlive = await evaluate(`!!document.querySelector('#gameContent canvas')`)
  check('按方向键后游戏仍在运行', nsAlive === true, '')
  const nsScore = await evaluate(`document.querySelector('#hudSlot .gs-hud-value')?.textContent || ''`)
  check('霓虹蛇分数信息条已渲染', /^\d+$/.test(nsScore), `score=${nsScore}`)
  await shot('12-neon-snake.png')

  await leave3dGame({ name: '霓虹贪吃蛇', theme: 'neon', evaluate, check, sleep })

  // ========== 19. 弹跳方块（3D） ==========
  await check3dScene({
    id: 'jump', name: '弹跳方块', theme: 'jump',
    evaluate, check, sleep, minColors: 15
  })
  const jumpShell = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('弹跳方块默认使用大屏掌机外壳', jumpShell === 'hybrid', String(jumpShell))
  const jumpKey = await evaluate(`(() => {
    const b = document.querySelector('.cn-key[data-hold="jump"]')
    if (!b) return { exists: false }
    const r = b.getBoundingClientRect()
    return { exists: true, x: Math.round(r.left), h: Math.round(r.height), vw: window.innerWidth }
  })()`)
  check('右侧有蓄力跳跃键', jumpKey.exists && jumpKey.x > jumpKey.vw / 2, JSON.stringify(jumpKey))
  check('蓄力键够大（≥44px 高）', jumpKey.h >= 44, String(jumpKey.h))

  const jumpPower = () => evaluate(`parseFloat(document.querySelector('.jump-power-fill')?.style.width || '0')`)
  const powerBefore = await jumpPower()
  await evaluate(`document.querySelector('.cn-key[data-hold="jump"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 5}))`)
  await sleep(600)
  const powerDuring = await jumpPower()
  check('按住蓄力增加能量', powerDuring > powerBefore, `${powerBefore} -> ${powerDuring}`)
  const jumpDown = await evaluate(`document.querySelector('.cn-key[data-hold="jump"]').classList.contains('is-down')`)
  check('蓄力键进入按下态', jumpDown === true)
  await evaluate(`document.querySelector('.cn-key[data-hold="jump"]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 5}))`)
  await sleep(1000)
  const jumpUp = await evaluate(`!document.querySelector('.cn-key[data-hold="jump"]').classList.contains('is-down')`)
  check('松开后解除按下态', jumpUp === true)
  const jumpScore = await evaluate(`document.querySelector('#hudSlot .gs-hud-value')?.textContent || ''`)
  check('弹跳方块分数信息条已渲染', /^\d+$/.test(jumpScore), `score=${jumpScore}`)
  const jumpAlive = await evaluate(`!!document.querySelector('#gameContent canvas')`)
  check('跳跃后场景仍在运行', jumpAlive === true)
  await shot('13-jump.png')
  await leave3dGame({ name: '弹跳方块', theme: 'jump', evaluate, check, sleep })

  // ========== 20. 立体魔方（3D） ==========
  await check3dScene({
    id: 'rubik', name: '立体魔方', theme: 'rubik',
    evaluate, check, sleep, minColors: 15
  })
  const rubikShell = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('立体魔方默认使用大屏掌机外壳', rubikShell === 'hybrid', String(rubikShell))
  const rubikKeys = await evaluate(`(() => {
    const cw = document.querySelector('.cn-key[data-hold="cw"]')
    const ccw = document.querySelector('.cn-key[data-hold="ccw"]')
    if (!cw || !ccw) return { exists: false }
    const a = cw.getBoundingClientRect()
    const b = ccw.getBoundingClientRect()
    return {
      exists: true,
      cwX: Math.round(a.left), ccwX: Math.round(b.left),
      cwH: Math.round(a.height), ccwH: Math.round(b.height),
      vw: window.innerWidth
    }
  })()`)
  check('右侧有顺/逆时针转层键', rubikKeys.exists && rubikKeys.cwX > rubikKeys.vw / 2 && rubikKeys.ccwX > rubikKeys.vw / 2, JSON.stringify(rubikKeys))
  check('转层键够大（≥44px 高）', rubikKeys.cwH >= 44 && rubikKeys.ccwH >= 44, JSON.stringify(rubikKeys))

  const rubikMoves = () => evaluate(`document.querySelector('#hudSlot .gs-hud-cell:nth-child(1) .gs-hud-value')?.textContent || ''`)
  const rubikTime = () => evaluate(`parseFloat(document.querySelector('#hudSlot .gs-hud-cell:nth-child(3) .gs-hud-value')?.textContent || '0')`)
  check('开局已打乱，步数为 0', await rubikMoves() === '0', await rubikMoves())
  const rubikTimeBefore = await rubikTime()
  await sleep(700)
  const rubikTimeAfter = await rubikTime()
  check('计时器在走', rubikTimeAfter > rubikTimeBefore, `${rubikTimeBefore} -> ${rubikTimeAfter}`)

  await evaluate(`(() => {
    const c = document.querySelector('#gameContent canvas')
    const r = c.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 6, clientX: x, clientY: y }))
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 6, clientX: x, clientY: y }))
  })()`)
  await sleep(400)
  check('点贴纸选面并转层（步数 +1）', await rubikMoves() === '1', await rubikMoves())
  await evaluate(`document.querySelector('.cn-key[data-action="select"]').click()`)
  await sleep(300)

  await evaluate(`document.querySelector('.cn-key[data-hold="cw"]').click()`)
  await sleep(400)
  check('A 键顺时针转层（步数 +1）', await rubikMoves() === '1', await rubikMoves())
  await evaluate(`document.querySelector('.cn-key[data-action="select"]').click()`)
  await sleep(300)
  check('SELECT 重新打乱（步数归零）', await rubikMoves() === '0', await rubikMoves())
  await shot('14-rubik.png')
  await leave3dGame({ name: '立体魔方', theme: 'rubik', evaluate, check, sleep })

  // ========== 21. 3D 俄罗斯方块 ==========
  await check3dScene({
    id: 'tetris3d', name: '3D 俄罗斯方块', theme: 'tetris3d',
    evaluate, check, sleep, minColors: 15
  })
  const tetrisShell = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('3D 俄罗斯方块默认使用大屏掌机外壳', tetrisShell === 'hybrid', String(tetrisShell))
  const tetrisPad = await evaluate(`[...document.querySelectorAll('.cn-key[data-dir]')].map(b => {
    const r = b.getBoundingClientRect()
    return { dir: b.dataset.dir || '', h: Math.round(r.height) }
  })`)
  check('有四个方向键', tetrisPad.length === 4, JSON.stringify(tetrisPad))
  check('方向键够大（≥44px 高）', tetrisPad.every(k => k.h >= 44), JSON.stringify(tetrisPad))
  const tetrisActions = await evaluate(`(() => {
    const hard = document.querySelector('.cn-key[data-hold="hard"]')
    const view = document.querySelector('.cn-key[data-hold="view"]')
    if (!hard || !view) return { exists: false }
    const a = hard.getBoundingClientRect()
    const b = view.getBoundingClientRect()
    return { exists: true, hardX: Math.round(a.left), viewX: Math.round(b.left), vw: window.innerWidth }
  })()`)
  check('右侧有硬降与视角键', tetrisActions.exists && tetrisActions.hardX > tetrisActions.vw / 2 && tetrisActions.viewX > tetrisActions.vw / 2, JSON.stringify(tetrisActions))

  const tetrisScore = () => evaluate(`document.querySelector('#hudSlot .gs-hud-cell:nth-child(1) .gs-hud-value')?.textContent || ''`)
  check('分数信息条已渲染', /^\d+$/.test(await tetrisScore()), await tetrisScore())
  await evaluate(`document.querySelector('.cn-key[data-hold="hard"]').click()`)
  await sleep(400)
  check('硬降后新方块继续下落', /^\d+$/.test(await tetrisScore()), await tetrisScore())
  await evaluate(`document.querySelector('.cn-key[data-hold="view"]').click()`)
  await sleep(200)
  await evaluate(`document.querySelector('.cn-key[data-dir="left"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 7}))`)
  await evaluate(`document.querySelector('.cn-key[data-dir="left"]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 7}))`)
  await evaluate(`document.querySelector('.cn-key[data-dir="up"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 8}))`)
  await evaluate(`document.querySelector('.cn-key[data-dir="up"]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 8}))`)
  await sleep(300)
  const tetrisAlive = await evaluate(`!!document.querySelector('#gameContent canvas')`)
  check('移动/旋转/切视角后场景仍在运行', tetrisAlive === true)
  await shot('15-tetris3d.png')
  await leave3dGame({ name: '3D 俄罗斯方块', theme: 'tetris3d', evaluate, check, sleep })

  // ========== 22. 3D 保龄球 ==========
  await check3dScene({
    id: 'bowling3d', name: '3D 保龄球', theme: 'bowling3d',
    evaluate, check, sleep, minColors: 15
  })
  const bowlingShell = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('3D 保龄球默认使用大屏掌机外壳', bowlingShell === 'hybrid', String(bowlingShell))
  const bowlingPad = await evaluate(`[...document.querySelectorAll('.cn-key[data-dir]')].map(b => {
    const r = b.getBoundingClientRect()
    return { dir: b.dataset.dir || '', h: Math.round(r.height) }
  })`)
  check('有左右瞄准键', bowlingPad.length === 2, JSON.stringify(bowlingPad))
  check('瞄准键够大（≥44px 高）', bowlingPad.every(k => k.h >= 44), JSON.stringify(bowlingPad))
  const bowlingActions = await evaluate(`(() => {
    const charge = document.querySelector('.cn-key[data-hold="charge"]')
    const throwKey = document.querySelector('.cn-key[data-hold="throw"]')
    if (!charge || !throwKey) return { exists: false }
    const a = charge.getBoundingClientRect()
    const b = throwKey.getBoundingClientRect()
    return { exists: true, chargeX: Math.round(a.left), throwX: Math.round(b.left), vw: window.innerWidth }
  })()`)
  check('右侧有蓄力与出手键', bowlingActions.exists && bowlingActions.chargeX > bowlingActions.vw / 2 && bowlingActions.throwX > bowlingActions.vw / 2, JSON.stringify(bowlingActions))

  const bowlingStatus = () => evaluate(`document.querySelector('.bowling-status')?.textContent || ''`)
  const bowlingPower = () => evaluate(`parseFloat(document.querySelector('.bowling-power-fill')?.style.width || '0')`)
  const bowlingScore = () => evaluate(`document.querySelector('#hudSlot .gs-hud-cell:nth-child(1) .gs-hud-value')?.textContent || ''`)
  const statusBefore = await bowlingStatus()
  await evaluate(`document.querySelector('.cn-key[data-dir="right"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 9}))`)
  await evaluate(`document.querySelector('.cn-key[data-dir="right"]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 9}))`)
  check('瞄准键改变瞄准值', (await bowlingStatus()) !== statusBefore, `${statusBefore} -> ${await bowlingStatus()}`)

  await evaluate(`document.querySelector('.cn-key[data-hold="charge"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 10}))`)
  await sleep(500)
  const bowlingPowerDuring = await bowlingPower()
  check('按住蓄力增加力量', bowlingPowerDuring > 0, String(bowlingPowerDuring))
  await evaluate(`document.querySelector('.cn-key[data-hold="charge"]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 10}))`)
  await sleep(3500)
  check('蓄力出手后比赛仍在运行', /^\d+$/.test(await bowlingScore()), await bowlingScore())
  await evaluate(`document.querySelector('.cn-key[data-hold="throw"]').click()`)
  await sleep(3500)
  const bowlingAlive = await evaluate(`!!document.querySelector('#gameContent canvas')`)
  check('B 键快速出手后场景仍在运行', bowlingAlive === true)
  await shot('16-bowling3d.png')
  await leave3dGame({ name: '3D 保龄球', theme: 'bowling3d', evaluate, check, sleep })

  // ========== 23. 立体井字棋 ==========
  await check3dScene({
    id: 'qubic', name: '立体井字棋', theme: 'qubic',
    evaluate, check, sleep, minColors: 15
  })
  const qubicShell = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('立体井字棋默认使用大屏掌机外壳', qubicShell === 'hybrid', String(qubicShell))
  const qubicPad = await evaluate(`[...document.querySelectorAll('.cn-key[data-dir]')].map(b => {
    const r = b.getBoundingClientRect()
    return { dir: b.dataset.dir || '', h: Math.round(r.height) }
  })`)
  check('有四个方向键（换层/转视角）', qubicPad.length === 4, JSON.stringify(qubicPad))
  const qubicActions = await evaluate(`(() => {
    const place = document.querySelector('.cn-key[data-hold="place"]')
    const undo = document.querySelector('.cn-key[data-hold="undo"]')
    const select = document.querySelector('.cn-key[data-action="select"]')
    if (!place || !undo || !select) return { exists: false }
    const a = place.getBoundingClientRect()
    const b = undo.getBoundingClientRect()
    return { exists: true, placeX: Math.round(a.left), undoX: Math.round(b.left), vw: window.innerWidth }
  })()`)
  check('右侧有落子/悔棋键，左侧有 SELECT', qubicActions.exists && qubicActions.placeX > qubicActions.vw / 2 && qubicActions.undoX > qubicActions.vw / 2, JSON.stringify(qubicActions))

  const qubicMoves = () => evaluate(`document.querySelector('#hudSlot .gs-hud-cell:nth-child(2) .gs-hud-value')?.textContent || ''`)
  const qubicTurn = () => evaluate(`document.querySelector('#hudSlot .gs-hud-cell:nth-child(1) .gs-hud-value')?.textContent || ''`)
  check('开局 0 步、轮到你', await qubicMoves() === '0' && await qubicTurn() === '你', `${await qubicMoves()},${await qubicTurn()}`)

  await evaluate(`(() => {
    const c = document.querySelector('#gameContent canvas')
    const r = c.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 11, clientX: x, clientY: y }))
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 11, clientX: x, clientY: y }))
  })()`)
  await sleep(500)
  const qubicAfterMove = Number(await qubicMoves())
  check('点空格落子后 AI 应手（至少 2 步）', qubicAfterMove >= 2, String(qubicAfterMove))
  const qubicAfterTurn = await qubicTurn()
  check('AI 应手后回到你的回合', qubicAfterTurn === '你', qubicAfterTurn)
  await shot('17-qubic.png')

  await evaluate(`document.querySelector('.cn-key[data-hold="undo"]').click()`)
  await sleep(200)
  check('悔棋回到 0 步', await qubicMoves() === '0', await qubicMoves())
  await evaluate(`document.querySelector('.cn-key[data-action="select"]').click()`)
  await sleep(200)
  check('SELECT 新局后步数归零', await qubicMoves() === '0', await qubicMoves())
  await leave3dGame({ name: '立体井字棋', theme: 'qubic', evaluate, check, sleep })

  // ========== 24. 3D 堆堆塔 ==========
  await check3dScene({
    id: 'tower3d', name: '3D 堆堆塔', theme: 'tower3d',
    evaluate, check, sleep, minColors: 15
  })
  const towerShell = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('3D 堆堆塔默认使用大屏掌机外壳', towerShell === 'hybrid', String(towerShell))
  const towerActions = await evaluate(`(() => {
    const drop = document.querySelector('.cn-key[data-hold="drop"]')
    const view = document.querySelector('.cn-key[data-hold="view"]')
    if (!drop || !view) return { exists: false }
    const a = drop.getBoundingClientRect()
    const b = view.getBoundingClientRect()
    return { exists: true, dropX: Math.round(a.left), viewX: Math.round(b.left), vw: window.innerWidth }
  })()`)
  check('右侧有落块与视角键', towerActions.exists && towerActions.dropX > towerActions.vw / 2 && towerActions.viewX > towerActions.vw / 2, JSON.stringify(towerActions))

  const towerHeight = () => evaluate(`document.querySelector('#hudSlot .gs-hud-cell:nth-child(2) .gs-hud-value')?.textContent || ''`)
  check('开局 1 层', await towerHeight() === '1', await towerHeight())
  await evaluate(`document.querySelector('.cn-key[data-hold="drop"]').click()`)
  await sleep(400)
  const towerAfterDrop = Number(await towerHeight())
  check('落块后塔高增加', towerAfterDrop >= 2, String(towerAfterDrop))
  await evaluate(`document.querySelector('.cn-key[data-hold="view"]').click()`)
  await sleep(300)
  const towerAlive = await evaluate(`!!document.querySelector('#gameContent canvas')`)
  check('切视角后场景仍在运行', towerAlive === true)
  await shot('18-tower3d.png')
  await leave3dGame({ name: '3D 堆堆塔', theme: 'tower3d', evaluate, check, sleep })

  // ========== 25. 隧道跑酷 ==========
  await check3dScene({
    id: 'tunnel', name: '隧道跑酷', theme: 'tunnel',
    evaluate, check, sleep, minColors: 15
  })
  const tunnelShell = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('隧道跑酷默认使用大屏掌机外壳', tunnelShell === 'hybrid', String(tunnelShell))
  const tunnelPad = await evaluate(`[...document.querySelectorAll('.cn-key[data-dir]')].map(b => {
    const r = b.getBoundingClientRect()
    return { dir: b.dataset.dir || '', h: Math.round(r.height) }
  })`)
  check('有四个方向键', tunnelPad.length === 4, JSON.stringify(tunnelPad))
  const tunnelActions = await evaluate(`(() => {
    const dash = document.querySelector('.cn-key[data-hold="dash"]')
    const boost = document.querySelector('.cn-key[data-hold="boost"]')
    if (!dash || !boost) return { exists: false }
    const a = dash.getBoundingClientRect()
    const b = boost.getBoundingClientRect()
    return { exists: true, dashX: Math.round(a.left), boostX: Math.round(b.left), vw: window.innerWidth }
  })()`)
  check('右侧有冲刺与加速键', tunnelActions.exists && tunnelActions.dashX > tunnelActions.vw / 2 && tunnelActions.boostX > tunnelActions.vw / 2, JSON.stringify(tunnelActions))

  const tunnelDistance = () => evaluate(`Number(document.querySelector('#hudSlot .gs-hud-cell:nth-child(1) .gs-hud-value')?.textContent || 0)`)
  const distBefore = await tunnelDistance()
  await sleep(700)
  const distAfter = await tunnelDistance()
  check('自动前进使距离增加', distAfter > distBefore, `${distBefore} -> ${distAfter}`)
  await shot('19-tunnel.png')
  await evaluate(`document.querySelector('.cn-key[data-hold="dash"]').click()`)
  await sleep(300)
  await evaluate(`document.querySelector('.cn-key[data-hold="boost"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 12}))`)
  await sleep(500)
  await evaluate(`document.querySelector('.cn-key[data-hold="boost"]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 12}))`)
  await sleep(200)
  const tunnelAlive = await evaluate(`!!document.querySelector('#gameContent canvas')`)
  check('冲刺/加速后场景仍在运行', tunnelAlive === true)
  await leave3dGame({ name: '隧道跑酷', theme: 'tunnel', evaluate, check, sleep })

  // ========== 26. 3D 空气曲棍球 ==========
  await check3dScene({
    id: 'airhockey3d', name: '3D 空气曲棍球', theme: 'airhockey3d',
    evaluate, check, sleep, minColors: 15
  })
  const hockeyShell = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('3D 空气曲棍球默认使用大屏掌机外壳', hockeyShell === 'hybrid', String(hockeyShell))
  const hockeyPad = await evaluate(`[...document.querySelectorAll('.cn-key[data-dir]')].map(b => {
    const r = b.getBoundingClientRect()
    return { dir: b.dataset.dir || '', h: Math.round(r.height) }
  })`)
  check('有四个方向键（P1 备用）', hockeyPad.length === 4, JSON.stringify(hockeyPad))
  const hockeyView = await evaluate(`!!document.querySelector('.cn-key[data-hold="view"]')`)
  check('右侧有视角键', hockeyView === true)
  const hockeyScore = await evaluate(`[...document.querySelectorAll('#hudSlot .gs-hud-value')].slice(0, 2).map(e => e.textContent).join(':')`)
  check('开局比分 0:0', hockeyScore === '0:0', hockeyScore)

  await evaluate(`(() => {
    const c = document.querySelector('#gameContent canvas')
    const r = c.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height * 0.72
    c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 13, clientX: x, clientY: y }))
    c.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 13, clientX: x - 40, clientY: y - 20 }))
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 13, clientX: x - 40, clientY: y - 20 }))
  })()`)
  await sleep(300)
  const hockeyAlive = await evaluate(`!!document.querySelector('#gameContent canvas')`)
  check('拖拽挡板后场景仍在运行', hockeyAlive === true)
  await evaluate(`document.querySelector('.cn-key[data-hold="view"]').click()`)
  await sleep(400)
  await shot('20-airhockey3d.png')
  await leave3dGame({ name: '3D 空气曲棍球', theme: 'airhockey3d', evaluate, check, sleep })

  // ========== 27. 重力迷宫 ==========
  await check3dScene({
    id: 'mazeball', name: '重力迷宫', theme: 'mazeball',
    evaluate, check, sleep, minColors: 15
  })
  const mazeShell = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('重力迷宫默认使用大屏掌机外壳', mazeShell === 'hybrid', String(mazeShell))
  const mazePad = await evaluate(`[...document.querySelectorAll('.cn-key[data-dir]')].map(b => {
    const r = b.getBoundingClientRect()
    return { dir: b.dataset.dir || '', h: Math.round(r.height) }
  })`)
  check('有四个方向键', mazePad.length === 4, JSON.stringify(mazePad))
  const mazeActions = await evaluate(`(() => {
    const reset = document.querySelector('.cn-key[data-hold="reset"]')
    const view = document.querySelector('.cn-key[data-hold="view"]')
    if (!reset || !view) return { exists: false }
    const a = reset.getBoundingClientRect()
    const b = view.getBoundingClientRect()
    return { exists: true, resetX: Math.round(a.left), viewX: Math.round(b.left), vw: window.innerWidth }
  })()`)
  check('右侧有重开与视角键', mazeActions.exists && mazeActions.resetX > mazeActions.vw / 2 && mazeActions.viewX > mazeActions.vw / 2, JSON.stringify(mazeActions))

  const mazeLevel = await evaluate(`document.querySelector('#hudSlot .gs-hud-cell:nth-child(1) .gs-hud-value')?.textContent || ''`)
  check('开局第 1/3 关', mazeLevel === '1/3', mazeLevel)
  const mazeTime = () => evaluate(`parseFloat(document.querySelector('#hudSlot .gs-hud-cell:nth-child(2) .gs-hud-value')?.textContent || '0')`)
  const timeBefore = await mazeTime()
  await sleep(700)
  const timeAfter = await mazeTime()
  check('计时器在走', timeAfter > timeBefore, `${timeBefore} -> ${timeAfter}`)

  await evaluate(`document.querySelector('.cn-key[data-dir="right"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 14}))`)
  await sleep(500)
  await evaluate(`document.querySelector('.cn-key[data-dir="right"]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 14}))`)
  await sleep(200)
  const mazeAlive = await evaluate(`!!document.querySelector('#gameContent canvas')`)
  check('倾斜迷宫后场景仍在运行', mazeAlive === true)
  await evaluate(`document.querySelector('.cn-key[data-hold="reset"]').click()`)
  await evaluate(`document.querySelector('.cn-key[data-hold="view"]').click()`)
  await sleep(300)
  await shot('21-mazeball.png')
  await leave3dGame({ name: '重力迷宫', theme: 'mazeball', evaluate, check, sleep })

  // ========== 28. 3D 太空侵略者 ==========
  await check3dScene({
    id: 'invaders3d', name: '3D 太空侵略者', theme: 'invaders3d',
    evaluate, check, sleep, minColors: 15
  })
  const ivShell = await evaluate(`document.querySelector('#gameContent .console')?.dataset.shell`)
  check('3D 太空侵略者默认使用大屏掌机外壳', ivShell === 'hybrid', String(ivShell))
  const ivPad = await evaluate(`[...document.querySelectorAll('.cn-key[data-dir]')].map(b => b.dataset.dir || '')`)
  check('只有左右两个方向键', ivPad.length === 2 && ivPad.includes('left') && ivPad.includes('right'), JSON.stringify(ivPad))
  const ivActions = await evaluate(`(() => {
    const fire = document.querySelector('.cn-key[data-hold="fire"]')
    const shield = document.querySelector('.cn-key[data-hold="shield"]')
    if (!fire || !shield) return { exists: false }
    const a = fire.getBoundingClientRect()
    const b = shield.getBoundingClientRect()
    return { exists: true, fireX: Math.round(a.left), shieldX: Math.round(b.left), vw: window.innerWidth }
  })()`)
  check('右侧有开火与护盾键', ivActions.exists && ivActions.fireX > ivActions.vw / 2 && ivActions.shieldX > ivActions.vw / 2, JSON.stringify(ivActions))
  const ivHud = await evaluate(`[...document.querySelectorAll('#hudSlot .gs-hud-value')].slice(0, 3).map(e => e.textContent).join(':')`)
  check('开局 0 分 / 第 1 波 / 3 条命', ivHud === '0:1:3', ivHud)

  const shieldWidth = () => evaluate(`parseFloat(document.querySelector('.iv-shield-fill')?.style.width || '100')`)
  const shieldBefore = await shieldWidth()
  await evaluate(`document.querySelector('.cn-key[data-hold="fire"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 20}))`)
  await sleep(700)
  await evaluate(`document.querySelector('.cn-key[data-hold="fire"]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 20}))`)
  await evaluate(`document.querySelector('.cn-key[data-hold="shield"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 21}))`)
  await sleep(500)
  const shieldAfter = await shieldWidth()
  check('按住护盾会消耗能量', shieldAfter < shieldBefore, `${shieldBefore}% -> ${shieldAfter}%`)
  await shot('22-invaders3d.png')
  await evaluate(`document.querySelector('.cn-key[data-hold="shield"]').dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 21}))`)
  await sleep(300)
  const ivAlive = await evaluate(`!!document.querySelector('#gameContent canvas')`)
  check('开火与护盾后场景仍在运行', ivAlive === true)
  await leave3dGame({ name: '3D 太空侵略者', theme: 'invaders3d', evaluate, check, sleep })

  // ========== 29. 移动端不横向溢出 ==========
  // 面板是固定宽度的，而 .game-content 必须拉伸到外壳宽度，否则面板的
  // max-width:100% 会参照一个被自己撑宽的容器 —— 循环引用，等于失效
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true })
  await sleep(700)
  const homeOverflow = await evaluate(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)
  check('主页在 390px 视口下不横向溢出', homeOverflow <= 0, `超出 ${homeOverflow}px`)

  const widestPanels = [['conway', '生命游戏'], ['asteroids', '小行星'], ['neon-snake', '霓虹贪吃蛇'], ['jump', '弹跳方块'], ['rubik', '立体魔方'], ['tetris3d', '3D 俄罗斯方块'], ['bowling3d', '3D 保龄球'], ['qubic', '立体井字棋'], ['tower3d', '3D 堆堆塔'], ['tunnel', '隧道跑酷'], ['airhockey3d', '3D 空气曲棍球'], ['mazeball', '重力迷宫'], ['invaders3d', '3D 太空侵略者']]
  for (const [gameId, gameName] of widestPanels) {
    await evaluate(`document.querySelector('[data-game-id="${gameId}"]').click()`)
    // 小行星还要等 three.js 的 chunk
    for (let i = 0; i < 40; i++) {
      await sleep(200)
      if (await evaluate(`!!document.getElementById('gameContent').firstElementChild && !document.querySelector('.gs-loading')`)) break
    }
    await sleep(600)
    const overflow = await evaluate(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)
    check(`${gameName}在 390px 视口下不横向溢出`, overflow <= 0, `超出 ${overflow}px`)
    await shot(`mobile-${gameId}.png`)
    await evaluate(`document.getElementById('backBtn').click()`)
    await sleep(400)
  }

  // 街机柜与全幅外壳在手机上同样不能溢出
  await evaluate(`document.querySelector('[data-game-id="invaders3d"]').click()`)
  for (let i = 0; i < 40; i++) {
    await sleep(200)
    if (await evaluate(`!!document.querySelector('#gameContent canvas')`)) break
  }
  await sleep(800)
  await evaluate(`document.querySelector('.cn-appearance-btn').click()`)
  await sleep(200)
  await evaluate(`document.querySelector('[data-shell-choice="arcade"]').click()`)
  await evaluate(`document.querySelector('[data-close-picker]').click()`)
  await sleep(500)
  const mobileArcade = await evaluate(`(() => {
    const stage = document.querySelector('#gameContent .cn-stage').getBoundingClientRect()
    return {
      shell: document.querySelector('#gameContent .console')?.dataset.shell,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      stage: Math.round(stage.width) + 'x' + Math.round(stage.height),
      ratio: +(stage.width / stage.height).toFixed(2)
    }
  })()`)
  check('手机竖屏街机柜不横向溢出', mobileArcade.overflow <= 0, JSON.stringify(mobileArcade))
  check('手机竖屏街机柜仍是 4:3 屏幕', Math.abs(mobileArcade.ratio - 4 / 3) < 0.12, JSON.stringify(mobileArcade))
  await shot('mobile-arcade-invaders3d.png')

  await evaluate(`document.querySelector('.cn-appearance-btn').click()`)
  await sleep(200)
  await evaluate(`document.querySelector('[data-shell-choice="immersive"]').click()`)
  await evaluate(`document.querySelector('[data-close-picker]').click()`)
  await sleep(500)
  const mobileImmersive = await evaluate(`(() => {
    const stage = document.querySelector('#gameContent .cn-stage').getBoundingClientRect()
    const key = document.querySelector('#gameContent .cn-key[data-hold="fire"]').getBoundingClientRect()
    return {
      shell: document.querySelector('#gameContent .console')?.dataset.shell,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ratio: +((stage.width * stage.height) / (innerWidth * innerHeight)).toFixed(2),
      stageAspect: +(stage.width / stage.height).toFixed(2),
      keyInside: key.right <= innerWidth + 0.5 && key.bottom <= innerHeight + 0.5
    }
  })()`)
  check('手机竖屏全幅外壳不横向溢出', mobileImmersive.overflow <= 0, JSON.stringify(mobileImmersive))
  check('手机竖屏全幅画面占视口 ≥ 85%', mobileImmersive.ratio >= 0.85, JSON.stringify(mobileImmersive))
  check('手机竖屏全幅按键仍在视口内', mobileImmersive.keyInside === true, JSON.stringify(mobileImmersive))
  await shot('mobile-immersive-invaders3d.png')

  await evaluate(`document.querySelector('.cn-appearance-btn').click()`)
  await sleep(200)
  await evaluate(`document.querySelector('[data-shell-choice="hybrid"]').click()`)
  await evaluate(`document.querySelector('[data-close-picker]').click()`)
  await sleep(300)
  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(400)
  await evaluate(`localStorage.removeItem('gs:shell.invaders3d')`)

  await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true })
  await sleep(500)
  await evaluate(`localStorage.removeItem('gs:shell.asteroids'); localStorage.removeItem('gs:shell.neon-snake')`)
  for (const [gameId, gameName] of [['asteroids', '小行星'], ['neon-snake', '霓虹贪吃蛇'], ['jump', '弹跳方块'], ['rubik', '立体魔方'], ['tetris3d', '3D 俄罗斯方块'], ['bowling3d', '3D 保龄球'], ['qubic', '立体井字棋'], ['tower3d', '3D 堆堆塔'], ['tunnel', '隧道跑酷'], ['airhockey3d', '3D 空气曲棍球'], ['mazeball', '重力迷宫'], ['invaders3d', '3D 太空侵略者']]) {
    await evaluate(`window.location.hash = '#/${gameId}'`)
    for (let i = 0; i < 40; i++) {
      await sleep(200)
      if (await evaluate(`!!document.querySelector('#gameContent canvas')`)) break
    }
    await sleep(600)
    const layout = await evaluate(`(() => {
      const rect = selector => {
        const el = document.querySelector(selector)
        if (!el) return null
        const r = el.getBoundingClientRect()
        return { left: r.left, right: r.right, width: r.width, height: r.height }
      }
      return { pad: rect('.cn-pad'), screen: rect('.cn-stage'), actions: rect('.cn-actions') }
    })()`)
    check(`${gameName}横屏屏宽 ≥ 500px`, layout.screen.width >= 500, JSON.stringify(layout.screen))
    check(`${gameName}横屏按键分居屏幕两侧`, (!layout.pad || layout.pad.right <= layout.screen.left) && (!layout.actions || layout.actions.left >= layout.screen.right), JSON.stringify(layout))
    await shot(`landscape-${gameId}.png`)
    await evaluate(`document.getElementById('backBtn').click()`)
    await sleep(400)
  }

  // 街机柜横屏：4:3 屏在 390px 高的视口里不能撑出滚动
  await evaluate(`localStorage.setItem('gs:shell.invaders3d', '"arcade"')`)
  await evaluate(`window.location.hash = '#/invaders3d'`)
  for (let i = 0; i < 40; i++) {
    await sleep(200)
    if (await evaluate(`!!document.querySelector('#gameContent canvas')`)) break
  }
  await sleep(800)
  const arcadeLandscape = await evaluate(`(() => {
    const stage = document.querySelector('#gameContent .cn-stage').getBoundingClientRect()
    return {
      shell: document.querySelector('#gameContent .console')?.dataset.shell,
      stage: Math.round(stage.width) + 'x' + Math.round(stage.height),
      ratio: +(stage.width / stage.height).toFixed(2),
      overflowY: document.documentElement.scrollHeight - document.documentElement.clientHeight
    }
  })()`)
  check('横屏街机柜不产生纵向滚动', arcadeLandscape.overflowY <= 2, JSON.stringify(arcadeLandscape))
  check('横屏街机柜屏幕有足够面积', arcadeLandscape.ratio >= 1.2, JSON.stringify(arcadeLandscape))
  await shot('landscape-arcade-invaders3d.png')
  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(400)
  await evaluate(`localStorage.removeItem('gs:shell.invaders3d')`)

  await send('Emulation.clearDeviceMetricsOverride')
  await sleep(400)

  // ========== 19. 全程无异常 ==========
  check('全程无未捕获异常', exceptions.length === 0, exceptions.join(' || '))
  check('全程无 console.error', consoleErrors.length === 0, consoleErrors.join(' || '))
} catch (err) {
  check('脚本执行完成', false, err.message)
} finally {
  try { ws?.close() } catch { /* ignore */ }
  chrome.kill()
}

const failed = results.filter(r => !r.ok)
console.log(`\n结果: ${results.length - failed.length}/${results.length} 通过`)
process.exit(failed.length === 0 ? 0 : 1)
