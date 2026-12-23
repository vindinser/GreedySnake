
// 3D 打地鼠：地鼠冒头 / 停留 / 命中 / 连击纯逻辑，不碰 DOM

export const HOLE_COUNT = 9
export const GAME_SECONDS = 60
export const BASE_SPAWN_SECONDS = 1.0
export const MIN_SPAWN_SECONDS = 0.4
export const MOLE_LIFE_SECONDS = 1.0
export const MOLE_RISE_SECONDS = 0.18
export const COMBO_WINDOW = 1.4

export interface HoleState {
  id: number
  mole: boolean
  remaining: number // 停留剩余秒数
  rise: number // 冒头动画进度 0..1
}

export interface Whack3DState {
  holes: HoleState[]
  score: number
  combo: number
  comboTimer: number
  timeLeft: number
  over: boolean
}

export type Rng = () => number

export function createState(): Whack3DState {
  const holes: HoleState[] = []
  for (let i = 0; i < HOLE_COUNT; i++) holes.push({ id: i, mole: false, remaining: 0, rise: 0 })
  return { holes, score: 0, combo: 0, comboTimer: 0, timeLeft: GAME_SECONDS, over: false }
}

export function pickHole(holes: HoleState[], rng: Rng): number {
  const free: number[] = []
  holes.forEach((h, i) => { if (!h.mole) free.push(i) })
  if (free.length === 0) return -1
  return free[Math.floor(rng() * free.length)]
}

export function spawnMole(state: Whack3DState, rng: Rng): Whack3DState {
  if (state.over) return state
  const idx = pickHole(state.holes, rng)
  if (idx < 0) return state
  const holes = state.holes.map((h, i) =>
    i === idx ? { id: idx, mole: true, remaining: MOLE_LIFE_SECONDS, rise: 0 } : { ...h }
  )
  return { ...state, holes }
}

export function step(state: Whack3DState, dt: number): Whack3DState {
  if (state.over) return state
  const holes = state.holes.map((h) => {
    if (h.mole) {
      // 冒头动画推进
      const rise = h.rise < 1 ? Math.min(1, h.rise + dt / MOLE_RISE_SECONDS) : 1
      const remaining = h.remaining - dt
      return { ...h, rise, remaining, mole: remaining > 0 }
    }
    return { ...h }
  })
  let comboTimer = state.comboTimer > 0 ? state.comboTimer - dt : 0
  if (comboTimer <= 0) comboTimer = 0
  const timeLeft = state.timeLeft - dt
  if (timeLeft <= 0) return { ...state, holes, timeLeft: 0, over: true }
  return { ...state, holes, comboTimer, timeLeft }
}

export function hitMole(state: Whack3DState, holeId: number): Whack3DState {
  if (state.over) return state
  const hole = state.holes[holeId]
  if (!hole || !hole.mole) return state
  const holes = state.holes.map((h, i) => (i === holeId ? { id: holeId, mole: false, remaining: 0, rise: 0 } : { ...h }))
  const combo = state.comboTimer > 0 ? state.combo + 1 : 1
  return { ...state, holes, score: state.score + 10 * combo, combo, comboTimer: COMBO_WINDOW }
}

export function nextSpawnInterval(state: Whack3DState): number {
  const ratio = state.timeLeft / GAME_SECONDS
  return BASE_SPAWN_SECONDS + (1 - ratio) * (MIN_SPAWN_SECONDS - BASE_SPAWN_SECONDS)
}

export function isOver(state: Whack3DState): boolean {
  return state.over || state.timeLeft <= 0
}
