
// 滑动拼图（15-puzzle）：状态 / 打乱（保证可解）/ 滑动移动 / 胜利判定纯逻辑，不碰 DOM
// 4×4 棋盘，0 表示空位，1..15 为数字块

export const SIZE = 4

export interface PuzzleState {
  grid: number[][]
  moves: number
}

export type Rng = () => number
export type Direction = "up" | "down" | "left" | "right"

export function createSolved(): PuzzleState {
  const grid: number[][] = []
  let n = 1
  for (let y = 0; y < SIZE; y++) {
    const row: number[] = []
    for (let x = 0; x < SIZE; x++) row.push(n++)
    // 右下角留空
    if (y === SIZE - 1) row[SIZE - 1] = 0
    grid.push(row)
  }
  return { grid, moves: 0 }
}

export function cloneGrid(grid: number[][]): number[][] {
  return grid.map((row) => [...row])
}

export function emptyPos(state: PuzzleState): { x: number; y: number } {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (state.grid[y][x] === 0) return { x, y }
    }
  }
  return { x: SIZE - 1, y: SIZE - 1 }
}

export function isSolved(state: PuzzleState): boolean {
  const solved = createSolved().grid
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (state.grid[y][x] !== solved[y][x]) return false
    }
  }
  return true
}

// 滑动：把 (x,y) 的块移入空位（要求与空位相邻）；非法返回原状态
export function slide(state: PuzzleState, x: number, y: number): PuzzleState {
  const empty = emptyPos(state)
  const dx = Math.abs(x - empty.x)
  const dy = Math.abs(y - empty.y)
  if (dx + dy !== 1) return state
  const grid = cloneGrid(state.grid)
  grid[empty.y][empty.x] = state.grid[y][x]
  grid[y][x] = 0
  return { grid, moves: state.moves + 1 }
}

// 方向移动：方向代表空位移动方向，等价于把空位同侧的块滑入
export function moveByDir(state: PuzzleState, dir: Direction): PuzzleState {
  const empty = emptyPos(state)
  const delta: Record<Direction, [number, number]> = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0]
  }
  const [dx, dy] = delta[dir]
  const nx = empty.x + dx
  const ny = empty.y + dy
  if (nx < 0 || nx >= SIZE || ny < 0 || ny >= SIZE) return state
  return slide(state, nx, ny)
}

// 打乱：从已解状态做 n 次合法随机移动（保证可解），且不立即回退
export function shuffle(state: PuzzleState, rng: Rng, steps: number): PuzzleState {
  const delta: Record<Direction, [number, number]> = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0]
  }
  const reverse: Record<Direction, Direction> = {
    up: "down",
    down: "up",
    left: "right",
    right: "left"
  }
  let next = { grid: cloneGrid(state.grid), moves: 0 }
  let lastDir: Direction | null = null
  for (let i = 0; i < steps; i++) {
    const empty = emptyPos(next)
    const options: Direction[] = []
    for (const d of ["up", "down", "left", "right"] as Direction[]) {
      const [dx, dy] = delta[d]
      const nx = empty.x + dx
      const ny = empty.y + dy
      if (nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE) options.push(d)
    }
    const ld: Direction | null = lastDir
    const filtered: Direction[] = ld
      ? options.filter((d) => d !== reverse[ld])
      : options
    const pool: Direction[] = filtered.length > 0 ? filtered : options
    const dir = pool[Math.floor(rng() * pool.length)]
    lastDir = dir
    next = moveByDir(next, dir)
  }
  return next
}
