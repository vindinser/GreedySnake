
// 切水果：抛物线生成 / 切片平面与球求交 / 连击计时纯逻辑，不碰 DOM

export const GRAVITY = -9.8
export const SPAWN_Y = -1.1
export const DESPAWN_Y = -2.2
export const FRUIT_R = 0.34
export const SLICE_EPS = 0.06 // 切片容差（球心到平面距离）
export const COMBO_WINDOW = 1.1 // 连击窗口（秒）
export const MISS_LIMIT = 3 // 漏切上限

export interface Fruit {
  id: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  spin: number
  scale: number
  kind: number
  color: string
  sliced: boolean
}

export type Rng = () => number

const COLORS = ["#ff4d5a", "#ff9433", "#ffd93d", "#7ed957", "#4dabf7", "#c266f5"]

// 生成一颗水果：从桌面向上抛，水平随机
export function spawnFruit(rng: Rng, id: number, baseX: number): Fruit {
  const x = baseX + (rng() - 0.5) * 1.0
  const z = (rng() - 0.5) * 0.6
  const vy = 5.6 + rng() * 1.8
  const vx = (rng() - 0.5) * 1.2
  return {
    id,
    x,
    y: SPAWN_Y,
    z,
    vx,
    vy,
    vz: 0,
    spin: (rng() - 0.5) * 6,
    scale: 0.9 + rng() * 0.28,
    kind: Math.floor(rng() * 6),
    color: COLORS[Math.floor(rng() * COLORS.length)],
    sliced: false
  }
}

// 生成一波（1~3 颗同时）
export function spawnWave(rng: Rng, startId: number, baseX: number): Fruit[] {
  const count = 1 + Math.floor(rng() * 3)
  const fruits: Fruit[] = []
  for (let i = 0; i < count; i++) {
    fruits.push(spawnFruit(rng, startId + i, baseX + (rng() - 0.5) * 0.5))
  }
  return fruits
}

// 推进一颗水果（重力 + 位移；原地更新）
export function stepFruit(fruit: Fruit, dt: number): void {
  if (fruit.sliced) return
  fruit.vy += GRAVITY * dt
  fruit.x += fruit.vx * dt
  fruit.y += fruit.vy * dt
  fruit.z += fruit.vz * dt
  fruit.spin += dt * 2
}

export function isGone(fruit: Fruit): boolean {
  return fruit.sliced || fruit.y < DESPAWN_Y
}

export function removeGone(fruits: Fruit[]): Fruit[] {
  return fruits.filter((f) => !isGone(f))
}

// ===== 切片判定 =====
// 切片平面：过相机位置 + 轨迹两点；返回球心到平面的距离
export interface Vec3 {
  x: number
  y: number
  z: number
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  }
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

function norm(a: Vec3): number {
  return Math.sqrt(dot(a, a))
}

// 球心到切片平面的距离；小于 FRUIT_R + SLICE_EPS 即命中
export function sliceDistance(fruit: Fruit, cam: Vec3, p1: Vec3, p2: Vec3): number {
  const e1 = sub(p1, cam)
  const e2 = sub(p2, cam)
  const n = cross(e1, e2)
  const len = norm(n)
  if (len < 1e-6) return Infinity
  const center = { x: fruit.x, y: fruit.y, z: fruit.z }
  return Math.abs(dot(sub(center, cam), n)) / len
}

export function isSliced(fruit: Fruit, cam: Vec3, p1: Vec3, p2: Vec3): boolean {
  if (fruit.sliced) return false
  return sliceDistance(fruit, cam, p1, p2) < FRUIT_R + SLICE_EPS
}

// ===== 连击与计分 =====
export interface ComboState {
  count: number
  lastSliceAt: number // 游戏时钟（秒）
}

export function registerSlice(combo: ComboState, now: number): number {
  if (now - combo.lastSliceAt <= COMBO_WINDOW) {
    combo.count++
  } else {
    combo.count = 1
  }
  combo.lastSliceAt = now
  // 连击分：基础 10 × 连击数
  return 10 * combo.count
}

export function isComboExpired(combo: ComboState, now: number): boolean {
  return now - combo.lastSliceAt > COMBO_WINDOW
}

// 漏切计数：水果落出桌面未被切到
export function registerMiss(misses: number): number {
  return misses + 1
}

export function isGameOver(misses: number): boolean {
  return misses >= MISS_LIMIT
}
