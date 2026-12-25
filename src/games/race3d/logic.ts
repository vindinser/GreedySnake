
// 3D 赛车：直道三车道竞速躲避。车道 / 速度 / 障碍推进 / 碰撞 / 生成可解性纯逻辑，不碰 DOM / WebGL
// 坐标约定：车固定在 z=0 向前，世界（障碍）沿 +z 向车移动；distance 为累计行驶距离

export const LANE_COUNT = 3
export const LANE_X = [-1, 0, 1]
export const CAR_HALF = 0.32
export const OBSTACLE_HALF = 0.45
export const MIN_SPEED = 6
export const MAX_SPEED = 16
export const BASE_SPEED = 9
export const ACCEL_RATE = 8
export const BRAKE_RATE = 12
export const COAST_RATE = 3
export const LANE_LERP = 10
export const SPAWN_Z = -60
export const MIN_GAP = 3.8
export const MAX_GAP = 6
export const BLOCK_CHANCE = 0.2

export interface Obstacle {
  lane: number
  z: number
  active: boolean
}

export interface RaceState {
  lane: number
  targetLane: number
  x: number
  speed: number
  distance: number
  obstacles: Obstacle[]
  frontier: number
  over: boolean
}

export type Rng = () => number
export type SpeedMode = "accel" | "brake" | "coast"

export function createRace(): RaceState {
  return {
    lane: 1,
    targetLane: 1,
    x: 0,
    speed: BASE_SPEED,
    distance: 0,
    obstacles: [],
    frontier: SPAWN_Z - MIN_GAP,
    over: false
  }
}

// 基准速度随距离缓慢提升
export function baseSpeed(distance: number): number {
  return Math.min(MAX_SPEED - 1, BASE_SPEED + distance * 0.02)
}

function approach(v: number, target: number, maxStep: number): number {
  if (v < target) return Math.min(v + maxStep, target)
  return Math.max(v - maxStep, target)
}

// 左右换道（目标车道），越界不动
export function switchLane(state: RaceState, dir: -1 | 1): RaceState {
  const next = Math.min(LANE_COUNT - 1, Math.max(0, state.targetLane + dir))
  if (next === state.targetLane) return state
  return { ...state, targetLane: next }
}

// 加速 / 减速 / 滑行：速度向目标值逼近
export function adjustSpeed(state: RaceState, dt: number, mode: SpeedMode): RaceState {
  const target = mode === "accel" ? MAX_SPEED : mode === "brake" ? MIN_SPEED : baseSpeed(state.distance)
  const rate = mode === "accel" ? ACCEL_RATE : mode === "brake" ? BRAKE_RATE : COAST_RATE
  return { ...state, speed: approach(state.speed, target, rate * dt) }
}

// 生成间距：随距离缩短，带随机抖动
export function spawnGap(distance: number, rng: Rng): number {
  const t = Math.min(1, distance / 400)
  return MIN_GAP + (MAX_GAP - MIN_GAP) * (1 - t) * (0.7 + rng() * 0.6)
}

// 每帧推进：速度、换道插值、障碍移动、碰撞（平面跨越判定）、生成与回收
export function stepRace(state: RaceState, dt: number, rng: Rng, accel: boolean, brake: boolean): RaceState {
  if (state.over) return state
  let s = adjustSpeed(state, dt, accel ? "accel" : brake ? "brake" : "coast")
  s = { ...s, x: approach(s.x, LANE_X[s.targetLane], LANE_LERP * dt), lane: s.targetLane }
  const move = s.speed * dt
  s = { ...s, distance: s.distance + move, frontier: s.frontier + move }

  let hit = false
  const obstacles = s.obstacles.map((o) => {
    if (!o.active) return o
    const prevZ = o.z
    const z = o.z + move
    let active = true
    if (prevZ < 0 && z >= 0) {
      if (Math.abs(LANE_X[o.lane] - s.x) < CAR_HALF + OBSTACLE_HALF) {
        hit = true
        active = false
      }
    }
    if (z > 2) active = false
    return { lane: o.lane, z, active }
  })
  if (hit) return { ...s, obstacles, over: true }

  // 生成：前沿越过间距点即在 SPAWN_Z 放障碍；双车道阻挡只堵两侧、留中道，保证一步内可解
  let frontier = s.frontier
  const obs = obstacles.slice()
  while (frontier >= SPAWN_Z + spawnGap(s.distance, rng)) {
    frontier = SPAWN_Z
    const lane = Math.floor(rng() * LANE_COUNT)
    obs.push({ lane, z: SPAWN_Z, active: true })
    if (rng() < BLOCK_CHANCE) {
      const other = lane === 0 ? 2 : 0
      obs.push({ lane: other, z: SPAWN_Z, active: true })
    }
  }

  return { ...s, obstacles: obs, frontier }
}
