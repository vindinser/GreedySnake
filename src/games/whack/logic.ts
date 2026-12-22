
// 打地鼠：出地鼠 / 命中计分 / 连击计时纯逻辑，不碰 DOM

export const HOLE_COUNT = 9
export const GAME_SECONDS = 60
export const BASE_SPAWN_SECONDS = 1.1
export const MIN_SPAWN_SECONDS = 0.45
export const MOLE_LIFE_SECONDS = 1.1
export const COMBO_WINDOW = 1.4

export interface Hole {
  id: number
  mole: boolean // 有地鼠在洞里
  remaining: number // 剩余停留秒数
}

export interface WhackState {
  holes: Hole[]
  score: number
  combo: number
  comboTimer: number
  timeLeft: number
  over: boolean
}

export type Rng = () => number

export function createState(rng: Rng): WhackState {
  return {
    holes: makeHoles(),
    score: 0,
    combo: 0,
    comboTimer: 0,
    timeLeft: GAME_SECONDS,
    over: false
  }
}

function makeHoles(): Hole[] {
  const holes: Hole[] = []
  for (let i = 0; i < HOLE_COUNT; i++) holes.push({ id: i, mole: false, remaining: 0 })
  return holes
}

// 下一个出地鼠的洞位（选当前没有地鼠的洞）
export function pickHole(holes: Hole[], rng: Rng): number {
  const free: number[] = []
  holes.forEach((h, i) => { if (!h.mole) free.push(i) })
  if (free.length === 0) return -1
  return free[Math.floor(rng() * free.length)]
}

// 在洞里放一只地鼠
export function spawnMole(state: WhackState, rng: Rng): WhackState {
  if (state.over) return state
  const idx = pickHole(state.holes, rng)
  if (idx < 0) return state
  const holes = state.holes.map((h, i) =>
    i === idx ? { id: idx, mole: true, remaining: MOLE_LIFE_SECONDS } : { ...h }
  )
  return { ...state, holes }
}

// 推进一秒：地鼠停留计时、连击计时、总倒计时
export function step(state: WhackState, dt: number): WhackState {
  if (state.over) return state
  let holes = state.holes.map((h) => ({ ...h }))
  holes.forEach((h) => {
    if (h.mole) {
      h.remaining -= dt
      if (h.remaining <= 0) h.mole = false
    }
  })
  let comboTimer = state.comboTimer > 0 ? state.comboTimer - dt : 0
  if (comboTimer <= 0) comboTimer = 0
  let timeLeft = state.timeLeft - dt
  if (timeLeft <= 0) {
    timeLeft = 0
    return { ...state, holes, timeLeft, over: true }
  }
  return { ...state, holes, comboTimer, timeLeft }
}

// 命中地鼠：得分 = 基础 10 × 连击数
export function hitMole(state: WhackState, holeId: number): WhackState {
  if (state.over) return state
  const hole = state.holes[holeId]
  if (!hole || !hole.mole) return state
  const holes = state.holes.map((h, i) => (i === holeId ? { id: holeId, mole: false, remaining: 0 } : { ...h }))
  const combo = state.comboTimer > 0 ? state.combo + 1 : 1
  return {
    ...state,
    holes,
    score: state.score + 10 * combo,
    combo,
    comboTimer: COMBO_WINDOW
  }
}

// 下一次出地鼠的间隔（随剩余时间收紧）
export function nextSpawnInterval(state: WhackState): number {
  const ratio = state.timeLeft / GAME_SECONDS
  return BASE_SPAWN_SECONDS + (1 - ratio) * (MIN_SPAWN_SECONDS - BASE_SPAWN_SECONDS)
}

export function isOver(state: WhackState): boolean {
  return state.over || state.timeLeft <= 0
}
