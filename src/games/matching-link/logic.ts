
// 连连看（Onet）：瓷砖配对、≤2 拐连接判定、清场胜利纯逻辑，不碰 DOM
// 棋盘带一圈空边框（路径可绕外圈），0 = 空位，>0 = 符号编号

export const ML_ROWS = 6
export const ML_COLS = 6

export const SYMBOLS = ['🍎', '🍌', '🍇', '🍉', '🍓', '🍒', '🍑', '🥝', '🍍', '🥥', '🍈', '🫐']

export interface Pt {
  x: number
  y: number
}

export interface LinkState {
  grid: number[][]
  rows: number
  cols: number
  left: number
  moves: number
}

export type Rng = () => number

export function createBoard(rows: number, cols: number, rng: Rng): number[][] {
  const grid: number[][] = []
  for (let y = 0; y < rows + 2; y++) grid.push(new Array(cols + 2).fill(0))
  const pairs = (rows * cols) / 2
  const values: number[] = []
  for (let i = 0; i < pairs; i++) {
    const sym = (i % SYMBOLS.length) + 1
    values.push(sym, sym)
  }
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[values[i], values[j]] = [values[j], values[i]]
  }
  let k = 0
  for (let y = 1; y <= rows; y++) {
    for (let x = 1; x <= cols; x++) grid[y][x] = values[k++]
  }
  return grid
}

export function createGame(rng: Rng): LinkState {
  const grid = createBoard(ML_ROWS, ML_COLS, rng)
  return { grid, rows: ML_ROWS, cols: ML_COLS, left: (ML_ROWS * ML_COLS) / 2, moves: 0 }
}

export function cloneGrid(grid: number[][]): number[][] {
  return grid.map((row) => [...row])
}

function isFree(grid: number[][], p: Pt): boolean {
  return grid[p.y][p.x] === 0
}

// 同行或同列时，两点之间（不含端点）全部为空
function clearBetween(grid: number[][], a: Pt, b: Pt): boolean {
  if (a.x !== b.x && a.y !== b.y) return false
  if (a.x === b.x) {
    const lo = Math.min(a.y, b.y), hi = Math.max(a.y, b.y)
    for (let y = lo + 1; y < hi; y++) if (grid[y][a.x] !== 0) return false
  } else {
    const lo = Math.min(a.x, b.x), hi = Math.max(a.x, b.x)
    for (let x = lo + 1; x < hi; x++) if (grid[a.y][x] !== 0) return false
  }
  return true
}

// 一个拐点连接：s 可以是空位或瓷砖，e 是瓷砖；两个候选拐角任一可行即通
function cornerPath(grid: number[][], s: Pt, e: Pt): boolean {
  const corners: Pt[] = [{ x: s.x, y: e.y }, { x: e.x, y: s.y }]
  for (const c of corners) {
    if (isFree(grid, c) && clearBetween(grid, s, c) && clearBetween(grid, c, e)) return true
  }
  return false
}

// ≤2 拐连接判定：0 拐（直线）/ 1 拐（一个拐角）/ 2 拐（沿 a 的行或列找空枢轴再一拐）
export function canLink(grid: number[][], a: Pt, b: Pt): boolean {
  if (a.x === b.x && a.y === b.y) return false
  const va = grid[a.y][a.x]
  if (va === 0 || va !== grid[b.y][b.x]) return false
  if (a.y === b.y && clearBetween(grid, a, b)) return true
  if (a.x === b.x && clearBetween(grid, a, b)) return true
  if (cornerPath(grid, a, b)) return true
  for (let x = 0; x < grid[0].length; x++) {
    const p: Pt = { x, y: a.y }
    if (p.x === a.x || !isFree(grid, p) || !clearBetween(grid, a, p)) continue
    if (cornerPath(grid, p, b)) return true
  }
  for (let y = 0; y < grid.length; y++) {
    const p: Pt = { x: a.x, y }
    if (p.y === a.y || !isFree(grid, p) || !clearBetween(grid, a, p)) continue
    if (cornerPath(grid, p, b)) return true
  }
  return false
}

// 尝试连接：可连则移除两块返回新状态，否则返回 null
export function link(state: LinkState, a: Pt, b: Pt): LinkState | null {
  if (!canLink(state.grid, a, b)) return null
  const grid = cloneGrid(state.grid)
  grid[a.y][a.x] = 0
  grid[b.y][b.x] = 0
  return { grid, rows: state.rows, cols: state.cols, left: state.left - 1, moves: state.moves + 1 }
}

export function isCleared(state: LinkState): boolean {
  return state.left === 0
}

// 找一对可连接的同符号瓷砖（提示用），找不到返回 null
export function findHint(state: LinkState): [Pt, Pt] | null {
  const bySymbol = new Map<number, Pt[]>()
  for (let y = 1; y <= state.rows; y++) {
    for (let x = 1; x <= state.cols; x++) {
      const v = state.grid[y][x]
      if (v === 0) continue
      const list = bySymbol.get(v)
      if (list) list.push({ x, y })
      else bySymbol.set(v, [{ x, y }])
    }
  }
  for (const list of bySymbol.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (canLink(state.grid, list[i], list[j])) return [list[i], list[j]]
      }
    }
  }
  return null
}

export function hasMoves(state: LinkState): boolean {
  return findHint(state) !== null
}

// 重排剩余瓷砖（死局自救）：位置不变、符号打乱，最多尝试 tries 次直到有解
export function shuffle(state: LinkState, rng: Rng, tries = 10): LinkState {
  const positions: Pt[] = []
  const values: number[] = []
  for (let y = 1; y <= state.rows; y++) {
    for (let x = 1; x <= state.cols; x++) {
      if (state.grid[y][x] !== 0) {
        positions.push({ x, y })
        values.push(state.grid[y][x])
      }
    }
  }
  for (let t = 0; t < tries; t++) {
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[values[i], values[j]] = [values[j], values[i]]
    }
    const grid = cloneGrid(state.grid)
    positions.forEach((p, i) => { grid[p.y][p.x] = values[i] })
    const next = { grid, rows: state.rows, cols: state.cols, left: state.left, moves: state.moves }
    if (hasMoves(next) || positions.length === 0) return next
  }
  return state
}
