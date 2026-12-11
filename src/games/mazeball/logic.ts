// 重力迷宫：确定性迷宫生成、寻路、重力滚球与圆-墙碰撞纯逻辑
export const CELL = 1
export const BALL_RADIUS = 0.3
export const HOLE_RADIUS = 0.27
export const EXIT_RADIUS = 0.38
export const ACCEL = 9
export const DAMPING = 1.4
export const MAX_SPEED = 6.5
export const WALL_RESTITUTION = 0.35

export type Cell = [number, number]

export interface Maze {
  width: number
  height: number
  walls: boolean[][]
  start: Cell
  exit: Cell
  holes: Cell[]
  path: Cell[]
}

export interface Ball {
  x: number
  z: number
  vx: number
  vz: number
}

export interface StepResult {
  ball: Ball
  fell: boolean
  reached: boolean
}

function createRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

export function cellCenter(maze: Maze, cell: Cell): { x: number; z: number } {
  return {
    x: cell[0] - (maze.width - 1) / 2,
    z: cell[1] - (maze.height - 1) / 2
  }
}

export function solvePath(maze: Maze): Cell[] {
  const startKey = maze.start.join(',')
  const exitKey = maze.exit.join(',')
  const queue: Cell[] = [maze.start]
  const previous = new Map<string, Cell | null>([[startKey, null]])
  const directions: Cell[] = [[0, -1], [1, 0], [0, 1], [-1, 0]]

  while (queue.length > 0) {
    const current = queue.shift()!
    if (current.join(',') === exitKey) break
    for (const [dx, dz] of directions) {
      const next: Cell = [current[0] + dx, current[1] + dz]
      const [col, row] = next
      if (col < 0 || col >= maze.width || row < 0 || row >= maze.height) continue
      if (maze.walls[row][col]) continue
      const key = next.join(',')
      if (previous.has(key)) continue
      previous.set(key, current)
      queue.push(next)
    }
  }

  if (!previous.has(exitKey)) return []
  const path: Cell[] = []
  let cursor: Cell | null = maze.exit
  while (cursor) {
    path.push(cursor)
    cursor = previous.get(cursor.join(',')) ?? null
  }
  return path.reverse()
}

export function generateMaze(size: number, seed: number): Maze {
  const width = size % 2 === 0 ? size + 1 : size
  const height = width
  const walls = Array.from({ length: height }, () => Array(width).fill(true))
  const random = createRng(seed)
  const stack: Cell[] = [[1, 1]]
  walls[1][1] = false

  const directions: Cell[] = [[0, -2], [2, 0], [0, 2], [-2, 0]]
  while (stack.length > 0) {
    const current = stack[stack.length - 1]
    const options: { next: Cell; wall: Cell }[] = []
    for (const [dx, dz] of directions) {
      const next: Cell = [current[0] + dx, current[1] + dz]
      if (next[0] <= 0 || next[0] >= width - 1 || next[1] <= 0 || next[1] >= height - 1) continue
      if (!walls[next[1]][next[0]]) continue
      options.push({ next, wall: [current[0] + dx / 2, current[1] + dz / 2] })
    }
    if (options.length === 0) {
      stack.pop()
      continue
    }
    const pick = options[Math.floor(random() * options.length)]
    walls[pick.wall[1]][pick.wall[0]] = false
    walls[pick.next[1]][pick.next[0]] = false
    stack.push(pick.next)
  }

  const start: Cell = [1, 1]
  const exit: Cell = [width - 2, height - 2]
  const partial: Maze = { width, height, walls, start, exit, holes: [], path: [] }
  const path = solvePath(partial)
  const onPath = new Set(path.map(([col, row]) => col + ':' + row))

  const candidates: Cell[] = []
  for (let row = 1; row < height - 1; row++) {
    for (let col = 1; col < width - 1; col++) {
      if (walls[row][col]) continue
      const key = col + ':' + row
      if (key === start.join(':') || key === exit.join(':') || onPath.has(key)) continue
      candidates.push([col, row])
    }
  }

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const temp = candidates[i]
    candidates[i] = candidates[j]
    candidates[j] = temp
  }

  const holeCount = Math.min(candidates.length, Math.floor(width / 2))
  const holes = candidates.slice(0, holeCount)
  return { width, height, walls, start, exit, holes, path }
}

function isWallAt(maze: Maze, col: number, row: number): boolean {
  if (col < 0 || col >= maze.width || row < 0 || row >= maze.height) return true
  return maze.walls[row][col]
}

function resolveWall(ball: Ball, centerX: number, centerZ: number) {
  const half = CELL / 2
  const closestX = Math.max(centerX - half, Math.min(ball.x, centerX + half))
  const closestZ = Math.max(centerZ - half, Math.min(ball.z, centerZ + half))
  let dx = ball.x - closestX
  let dz = ball.z - closestZ
  let distance = Math.hypot(dx, dz)
  if (distance >= BALL_RADIUS) return

  if (distance === 0) {
    const overlapX = half + BALL_RADIUS - Math.abs(ball.x - centerX)
    const overlapZ = half + BALL_RADIUS - Math.abs(ball.z - centerZ)
    if (overlapX < overlapZ) {
      const sign = ball.x < centerX ? -1 : 1
      ball.x = centerX + sign * (half + BALL_RADIUS)
      ball.vx = -ball.vx * WALL_RESTITUTION
    } else {
      const sign = ball.z < centerZ ? -1 : 1
      ball.z = centerZ + sign * (half + BALL_RADIUS)
      ball.vz = -ball.vz * WALL_RESTITUTION
    }
    return
  }

  const nx = dx / distance
  const nz = dz / distance
  ball.x = closestX + nx * BALL_RADIUS
  ball.z = closestZ + nz * BALL_RADIUS
  const dot = ball.vx * nx + ball.vz * nz
  if (dot < 0) {
    ball.vx -= (1 + WALL_RESTITUTION) * dot * nx
    ball.vz -= (1 + WALL_RESTITUTION) * dot * nz
  }
}

export function stepBall(ball: Ball, tiltX: number, tiltZ: number, dt: number, maze: Maze): StepResult {
  const next: Ball = { ...ball }
  next.vx += tiltX * ACCEL * Math.max(0, dt)
  next.vz += tiltZ * ACCEL * Math.max(0, dt)
  const damping = Math.exp(-DAMPING * Math.max(0, dt))
  next.vx *= damping
  next.vz *= damping
  const speed = Math.hypot(next.vx, next.vz)
  if (speed > MAX_SPEED) {
    const scale = MAX_SPEED / speed
    next.vx *= scale
    next.vz *= scale
  }
  next.x += next.vx * Math.max(0, dt)
  next.z += next.vz * Math.max(0, dt)

  for (let pass = 0; pass < 2; pass++) {
    const col = Math.round(next.x + (maze.width - 1) / 2)
    const row = Math.round(next.z + (maze.height - 1) / 2)
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = col + dc
        const r = row + dr
        if (!isWallAt(maze, c, r)) continue
        const center = cellCenter(maze, [c, r])
        resolveWall(next, center.x, center.z)
      }
    }
  }

  for (const hole of maze.holes) {
    const center = cellCenter(maze, hole)
    if (Math.hypot(next.x - center.x, next.z - center.z) < HOLE_RADIUS) {
      return { ball: next, fell: true, reached: false }
    }
  }

  const exitCenter = cellCenter(maze, maze.exit)
  if (Math.hypot(next.x - exitCenter.x, next.z - exitCenter.z) < EXIT_RADIUS) {
    return { ball: next, fell: false, reached: true }
  }

  return { ball: next, fell: false, reached: false }
}