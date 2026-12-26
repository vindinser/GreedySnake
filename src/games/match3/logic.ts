
// 消消乐（Match-3）：三连检测、交换、重力补块、连锁连击与死局重排纯逻辑，不碰 DOM
// 8×8 棋盘，宝石类型 1..5，0 表示消除后的空位（补块后棋盘始终填满）

export const GR = 8
export const GC = 8
export const GEM_TYPES = 5

export type Rng = () => number

export interface Pt {
  x: number
  y: number
}

export interface Match3State {
  grid: number[][]
  score: number
  moves: number
  level: number
  target: number
}

// 每关目标分数
export function targetFor(level: number): number {
  return 200 + (level - 1) * 150
}

export function createGame(rng: Rng, level = 1): Match3State {
  return { grid: createBoard(rng), score: 0, moves: 0, level, target: targetFor(level) }
}

export function nextLevel(state: Match3State, rng: Rng): Match3State {
  return createGame(rng, state.level + 1)
}

export function isTargetReached(state: Match3State): boolean {
  return state.score >= state.target
}

export function cloneGrid(grid: number[][]): number[][] {
  return grid.map((row) => [...row])
}

// 随机棋盘并消除初始三连（重掷命中格，最多 100 轮）
export function createBoard(rng: Rng): number[][] {
  const grid: number[][] = []
  for (let y = 0; y < GR; y++) {
    const row: number[] = []
    for (let x = 0; x < GC; x++) row.push(1 + Math.floor(rng() * GEM_TYPES))
    grid.push(row)
  }
  for (let guard = 0; guard < 100; guard++) {
    const matched = findMatches(grid)
    if (matched.size === 0) break
    for (const key of matched) {
      const parts = key.split(",")
      grid[Number(parts[1])][Number(parts[0])] = 1 + Math.floor(rng() * GEM_TYPES)
    }
  }
  return grid
}

// 找出所有横竖 ≥3 连的格子集合（键为 "x,y"）
export function findMatches(grid: number[][]): Set<string> {
  const matched = new Set<string>()
  for (let y = 0; y < GR; y++) {
    let start = 0
    for (let x = 1; x <= GC; x++) {
      const same = x < GC && grid[y][x] !== 0 && grid[y][x] === grid[y][x - 1]
      if (!same) {
        if (x - start >= 3) for (let k = start; k < x; k++) matched.add(k + "," + y)
        start = x
      }
    }
  }
  for (let x = 0; x < GC; x++) {
    let start = 0
    for (let y = 1; y <= GR; y++) {
      const same = y < GR && grid[y][x] !== 0 && grid[y][x] === grid[y - 1][x]
      if (!same) {
        if (y - start >= 3) for (let k = start; k < y; k++) matched.add(x + "," + k)
        start = y
      }
    }
  }
  return matched
}

export function isAdjacent(a: Pt, b: Pt): boolean {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1
}

export function swapCells(grid: number[][], a: Pt, b: Pt): number[][] {
  const g = cloneGrid(grid)
  ;[g[a.y][a.x], g[b.y][b.x]] = [g[b.y][b.x], g[a.y][a.x]]
  return g
}

// 单步结算：清匹配 → 列内重力 → 顶部补块；无匹配则原样返回
export function resolveBoard(grid: number[][], rng: Rng): { grid: number[][]; cleared: number } {
  const matches = findMatches(grid)
  if (matches.size === 0) return { grid, cleared: 0 }
  const g = cloneGrid(grid)
  for (const key of matches) {
    const parts = key.split(",")
    g[Number(parts[1])][Number(parts[0])] = 0
  }
  for (let x = 0; x < GC; x++) {
    const col: number[] = []
    for (let y = GR - 1; y >= 0; y--) if (g[y][x] !== 0) col.push(g[y][x])
    for (let y = GR - 1; y >= 0; y--) g[y][x] = col.shift() ?? 0
  }
  for (let x = 0; x < GC; x++) {
    let y = 0
    while (y < GR && g[y][x] === 0) {
      g[y][x] = 1 + Math.floor(rng() * GEM_TYPES)
      y++
    }
  }
  return { grid: g, cleared: matches.size }
}

// 连锁得分：消除数 × 10 × 连锁层数
export function scoreFor(cleared: number, cascade: number): number {
  return cleared * 10 * cascade
}

// 尝试交换：相邻且能成三连才结算（含连锁），否则返回 null
export function applySwap(state: Match3State, a: Pt, b: Pt, rng: Rng): { state: Match3State; cleared: number; cascade: number; cells: Pt[] } | null {
  if (!isAdjacent(a, b)) return null
  const swapped = swapCells(state.grid, a, b)
  if (findMatches(swapped).size === 0) return null
  let grid = swapped
  let total = 0
  let cascade = 0
  const cells: Pt[] = []
  for (let guard = 0; guard < 50; guard++) {
    const r = resolveBoard(grid, rng)
    if (r.cleared === 0) break
    cascade++
    total += r.cleared
    for (const key of findMatches(grid)) {
      const parts = key.split(",")
      cells.push({ x: Number(parts[0]), y: Number(parts[1]) })
    }
    grid = r.grid
  }
  return {
    state: { ...state, grid, score: state.score + scoreFor(total, cascade), moves: state.moves + 1 },
    cleared: total,
    cascade,
    cells
  }
}

// 是否存在任何能成三连的相邻交换
export function hasMoves(state: Match3State): boolean {
  const grid = state.grid
  for (let y = 0; y < GR; y++) {
    for (let x = 0; x < GC; x++) {
      if (x + 1 < GC) {
        if (findMatches(swapCells(grid, { x, y }, { x: x + 1, y })).size > 0) return true
      }
      if (y + 1 < GR) {
        if (findMatches(swapCells(grid, { x, y }, { x, y: y + 1 })).size > 0) return true
      }
    }
  }
  return false
}

// 死局自救：重排宝石直到无初始三连且存在可消交换
export function shuffleBoard(state: Match3State, rng: Rng, tries = 20): Match3State {
  const values = state.grid.flat()
  for (let t = 0; t < tries; t++) {
    const shuffled = values.slice()
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    const grid: number[][] = []
    for (let y = 0; y < GR; y++) grid.push(shuffled.slice(y * GC, y * GC + GC))
    const probe = { ...state, grid }
    if (findMatches(grid).size === 0 && hasMoves(probe)) {
      return { ...state, grid }
    }
  }
  return state
}
