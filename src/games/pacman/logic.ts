
// 吃豆人：地图解析 / 移动 / 吃豆 / 幽灵 BFS AI / 胜负纯逻辑，不碰 DOM
// 地图字符：# 墙 | . 豆 | o 大豆 | @ 玩家起点 | G 幽灵起点 | 空格 空地

export const WALL = "#"
export const DOT = "."
export const BIG = "o"
export const PLAYER_START = "@"
export const GHOST_START = "G"
export const EMPTY = " "

export type Cell = "#" | "." | "o" | " "

export interface PacmanState {
  cols: number
  rows: number
  grid: Cell[][]
  player: { x: number; y: number }
  ghosts: { x: number; y: number }[]
  score: number
  vulnerable: number // 大豆后的无敌秒数（0 = 无）
  over: boolean
  won: boolean
}

export type Rng = () => number
export type Direction = "up" | "down" | "left" | "right"

export function parseMap(map: string[]): PacmanState {
  const rows = map.length
  const cols = Math.max(...map.map((r) => r.length))
  const grid: Cell[][] = []
  const ghosts: { x: number; y: number }[] = []
  let player = { x: 0, y: 0 }

  for (let y = 0; y < rows; y++) {
    const row: Cell[] = []
    const line = map[y] || ""
    for (let x = 0; x < cols; x++) {
      const ch = line[x] || " "
      if (ch === WALL || ch === DOT || ch === BIG) row.push(ch as Cell)
      else if (ch === PLAYER_START) { row.push(EMPTY); player = { x, y } }
      else if (ch === GHOST_START) { row.push(EMPTY); ghosts.push({ x, y }) }
      else row.push(EMPTY)
    }
    grid.push(row)
  }

  return { cols, rows, grid, player, ghosts, score: 0, vulnerable: 0, over: false, won: false }
}

export function isWall(state: PacmanState, x: number, y: number): boolean {
  if (y < 0 || y >= state.rows || x < 0 || x >= state.cols) return true
  return state.grid[y][x] === WALL
}

export function inBounds(state: PacmanState, x: number, y: number): boolean {
  return x >= 0 && x < state.cols && y >= 0 && y < state.rows
}

// 玩家移动：撞墙返回 null
export function movePlayer(state: PacmanState, dir: Direction): PacmanState | null {
  const delta: Record<Direction, [number, number]> = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0]
  }
  const [dx, dy] = delta[dir]
  const nx = state.player.x + dx
  const ny = state.player.y + dy
  if (isWall(state, nx, ny)) return null
  const grid = state.grid.map((row) => [...row])
  return { ...state, player: { x: nx, y: ny }, grid }
}

// 吃豆：返回新盘面与本次得分
export function eatAt(state: PacmanState, x: number, y: number): { state: PacmanState; gained: number } {
  if (!inBounds(state, x, y)) return { state, gained: 0 }
  const cell = state.grid[y][x]
  if (cell !== DOT && cell !== BIG) return { state, gained: 0 }
  const grid = state.grid.map((row) => [...row])
  grid[y][x] = EMPTY
  const gained = cell === BIG ? 50 : 10
  // 吃大豆进入无敌
  const vulnerable = cell === BIG ? 7 : state.vulnerable
  return { state: { ...state, grid, score: state.score + gained, vulnerable }, gained }
}

// 统计剩余豆数
export function dotCount(state: PacmanState): number {
  let count = 0
  for (const row of state.grid) {
    for (const cell of row) {
      if (cell === DOT || cell === BIG) count++
    }
  }
  return count
}

export function isWin(state: PacmanState): boolean {
  return dotCount(state) === 0
}

// 幽灵是否抓到玩家（非无敌时）
export function isLose(state: PacmanState): boolean {
  if (state.vulnerable > 0) return false
  for (const ghost of state.ghosts) {
    if (ghost.x === state.player.x && ghost.y === state.player.y) return true
  }
  return false
}

// ===== 幽灵 AI：BFS 朝玩家，远时随机 =====

const DIRECTIONS: [Direction, number, number][] = [
  ["up", 0, -1],
  ["down", 0, 1],
  ["left", -1, 0],
  ["right", 1, 0]
]

function neighbors(state: PacmanState, x: number, y: number): { dir: Direction; x: number; y: number }[] {
  const result: { dir: Direction; x: number; y: number }[] = []
  for (const [dir, dx, dy] of DIRECTIONS) {
    const nx = x + dx
    const ny = y + dy
    if (!isWall(state, nx, ny)) result.push({ dir, x: nx, y: ny })
  }
  return result
}

// BFS 从 from 到 to，返回第一步方向；不可达返回 null
export function bfsFirstStep(
  state: PacmanState,
  from: { x: number; y: number },
  to: { x: number; y: number }
): Direction | null {
  if (isWall(state, to.x, to.y)) return null
  const visited: boolean[][] = state.grid.map((row) => row.map(() => false))
  const prev: Record<string, { dir: Direction; x: number; y: number } | null> = {}
  const queue: { x: number; y: number }[] = [from]
  visited[from.y][from.x] = true
  while (queue.length > 0) {
    const cur = queue.shift()!
    if (cur.x === to.x && cur.y === to.y) {
      // 从终点回溯到起点，取第一步方向
      let dir: Direction | null = null
      let node: { x: number; y: number } | null = { x: to.x, y: to.y }
      while (node && !(node.x === from.x && node.y === from.y)) {
        const key: string = node.x + "," + node.y
        const p: { dir: Direction; x: number; y: number } | null = prev[key]
        if (!p) break
        dir = p.dir
        node = { x: p.x, y: p.y }
      }
      return dir
    }
    for (const n of neighbors(state, cur.x, cur.y)) {
      const key = n.x + "," + n.y
      if (visited[n.y][n.x]) continue
      visited[n.y][n.x] = true
      prev[key] = { dir: n.dir, x: cur.x, y: cur.y }
      queue.push({ x: n.x, y: n.y })
    }
  }
  return null
}

// 幽灵下一步：距玩家近则沿 BFS 路径，远则随机合法方向
export function ghostNext(
  state: PacmanState,
  ghost: { x: number; y: number },
  rng: Rng
): { x: number; y: number } {
  const dist = Math.abs(ghost.x - state.player.x) + Math.abs(ghost.y - state.player.y)
  if (dist <= 8) {
    const dir = bfsFirstStep(state, ghost, state.player)
    if (dir) {
      const delta: Record<Direction, [number, number]> = {
        up: [0, -1],
        down: [0, 1],
        left: [-1, 0],
        right: [1, 0]
      }
      const [dx, dy] = delta[dir]
      return { x: ghost.x + dx, y: ghost.y + dy }
    }
  }
  const options = neighbors(state, ghost.x, ghost.y)
  if (options.length === 0) return { x: ghost.x, y: ghost.y }
  return options[Math.floor(rng() * options.length)]
}

// 幽灵被吃（无敌时）：回到起点
export function ghostToStart(state: PacmanState, index: number, start: { x: number; y: number }): PacmanState {
  const ghosts = state.ghosts.map((g, i) => (i === index ? { ...start } : { ...g }))
  return { ...state, ghosts }
}

// 推进一个幽灵
export function stepGhost(state: PacmanState, index: number, rng: Rng): PacmanState {
  const ghost = state.ghosts[index]
  const next = ghostNext(state, ghost, rng)
  const ghosts = state.ghosts.map((g, i) => (i === index ? next : { ...g }))
  return { ...state, ghosts }
}

// 无敌时间推进
export function tickVulnerable(state: PacmanState, dt: number): PacmanState {
  if (state.vulnerable <= 0) return state
  const remaining = state.vulnerable - dt
  return { ...state, vulnerable: remaining <= 0 ? 0 : remaining }
}
