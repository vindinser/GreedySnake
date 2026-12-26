
// 迷宫跑：可解迷宫生成 / 寻路 / 球移动碰撞纯逻辑，不碰 DOM / WebGL
// 棋盘带一圈墙边框；0 = 空地，1 = 墙；入口固定左上角，出口固定右下角

export const ROWS = 10
export const COLS = 10

export type Rng = () => number

export interface Pt {
  x: number
  y: number
}

export interface MazeState {
  grid: number[][]
  ball: Pt
  entrance: Pt
  goal: Pt
  moves: number
  solved: boolean
}

// 确定性伪随机：同一 seed 生成同一迷宫
function makeRng(seed: number): Rng {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// 递归回溯法生成迷宫（单条走廊连通，天然可解）
export function generateMaze(rows: number, cols: number, seed: number): number[][] {
  const rng = makeRng(seed)
  const grid: number[][] = []
  for (let y = 0; y < rows + 2; y++) {
    const row: number[] = []
    for (let x = 0; x < cols + 2; x++) row.push(1)
    grid.push(row)
  }
  const visited = new Set<string>()
  const stack: Pt[] = [{ x: 1, y: 1 }]
  visited.add(`${1},${1}`)
  while (stack.length > 0) {
    const cur = stack.pop()!
    // 邻居顺序由 rng 决定，保证同一 seed 可复现
    const dirs: [number, number][] = rng() < 0.5 ? [[0, 1], [1, 0]] : [[1, 0], [0, 1]]
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx
      const ny = cur.y + dy
      if (nx < 1 || nx > cols || ny < 1 || ny > rows) continue
      const key = `${nx},${ny}`
      if (visited.has(key) || grid[ny][nx] !== 1) continue
      grid[cur.y][cur.x] = 0
      grid[ny][nx] = 0
      visited.add(key)
      stack.push({ x: nx, y: ny })
    }
  }
  return carveExit(grid, rows, cols)
}

// 保证出口（右下角）可达：BFS 找不到路径时打通一条走廊
function carveExit(grid: number[][], rows: number, cols: number): number[][] {
  const start = { x: 1, y: 1 }
  const goal: Pt = { x: cols, y: rows }
  const reachable = new Set<string>()
  const queue: Pt[] = [start]
  reachable.add(`${start.x},${start.y}`)
  while (queue.length > 0) {
    const cur = queue.pop()!
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const nx = cur.x + dx
      const ny = cur.y + dy
      if (nx < 1 || nx > cols || ny < 1 || ny > rows) continue
      const key = `${nx},${ny}`
      if (reachable.has(key) || grid[ny][nx] !== 0) continue
      reachable.add(key)
      queue.push({ x: nx, y: ny })
    }
  }
  if (reachable.has(`${goal.x},${goal.y}`)) return grid
  // 兜底：打通出口及其一个可达邻居（优先上方，避免贴角）
  const nbX = reachable.has(`${goal.x - 1},${goal.y}`) ? goal.x - 1 : goal.x
  const nbY = reachable.has(`${goal.x},${goal.y - 1}`) ? goal.y - 1 : goal.y
  grid[goal.y][goal.x] = 0
  grid[nbY][nbX] = 0
  return grid
}

export function isWall(grid: number[][], x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= grid[0].length || y >= grid.length) return true
  return grid[y][x] === 1
}

// BFS 求解：返回入口到出口的空地区域路径（列表，含起点与终点）
export function solveMaze(grid: number[][], entrance: Pt, goal: Pt): Pt[] | null {
  const queue: Pt[] = [entrance]
  const visited = new Set<string>([`${entrance.x},${entrance.y}`])
  const parent = new Map<string, { x: number; y: number } | null>()
  const startKey = `${entrance.x},${entrance.y}`
  parent.set(startKey, null)
  while (queue.length > 0) {
    const cur = queue.pop()!
    if (cur.x === goal.x && cur.y === goal.y) break
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const nx = cur.x + dx
      const ny = cur.y + dy
      if (nx < 0 || ny < 0 || nx >= grid[0].length || ny >= grid.length) continue
      const key = `${nx},${ny}`
      if (visited.has(key) || grid[ny][nx] === 1) continue
      visited.add(key)
      parent.set(key, { x: cur.x, y: cur.y })
      queue.push({ x: nx, y: ny })
    }
  }
  if (!visited.has(`${goal.x},${goal.y}`)) return null
  const path: Pt[] = []
  let cur: Pt | null = goal
  while (cur !== null) {
    path.push(cur)
    const p = parent.get(`${cur.x},${cur.y}`)
    cur = p ? { x: p.x, y: p.y } : null
  }
  path.reverse()
  return path
}

// 球按方向移动一格：撞墙则沿垂直方向推挤，始终保持在棋盘内
export function moveBall(state: MazeState, dx: number, dy: number): MazeState {
  let b = { ...state.ball }
  let next: Pt = { x: b.x + dx, y: b.y + dy }
  if (isWall(state.grid, next.x, next.y)) {
    if (dx !== 0) {
      for (const dy2 of [-1, 1]) {
        const t: Pt = { x: next.x, y: b.y + dy2 }
        if (!isWall(state.grid, t.x, t.y)) {
          b = t
          break
        }
      }
    }
    if (dy !== 0) {
      for (const dx2 of [-1, 1]) {
        const t: Pt = { x: b.x + dx2, y: next.y }
        if (!isWall(state.grid, t.x, t.y)) {
          b = t
          break
        }
      }
    }
  } else {
    b = next
  }
  return { ...state, ball: b, moves: state.moves + 1 }
}

export function hasFreeMove(state: MazeState): boolean {
  const { x, y } = state.ball
  const dirs: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]]
  return dirs.some(([dx, dy]) => !isWall(state.grid, x + dx, y + dy))
}

export function isGoalReached(state: MazeState): boolean {
  return state.ball.x === state.goal.x && state.ball.y === state.goal.y
}

export function resetBall(state: MazeState): MazeState {
  return { ...state, ball: { ...state.entrance }, moves: 0 }
}

export function createGame(seed: number = 42): MazeState {
  const grid = generateMaze(ROWS, COLS, seed)
  const entrance: Pt = { x: 1, y: 1 }
  const goal: Pt = { x: COLS, y: ROWS }
  return { grid, ball: { ...entrance }, entrance, goal, moves: 0, solved: false }
}
