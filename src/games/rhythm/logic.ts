
// 节奏打拍：节拍序列、节奏匹配判定与失败惩罚纯逻辑，不碰 DOM / 音频
// 两阶段玩法：先听一遍节拍序列，再凭记忆跟拍，按落点时间偏差判定

export const BEAT_INTERVAL = 0.6
export const PERFECT_WINDOW = 0.08
export const GOOD_WINDOW = 0.18
export const MAX_MISS = 2
export const MAX_LEVEL = 5

export type Phase = "listen" | "perform" | "done"
export type Judgment = "perfect" | "good" | "miss"

export interface RhythmState {
  beats: number[]
  cursor: number
  perfect: number
  good: number
  miss: number
  phase: Phase
  level: number
}

export type Rng = () => number

// 生成节拍序列：第 i 拍时间单调递增，间隔带轻微随机抖动，听感更自然
export function createSequence(rng: Rng, count: number, interval: number = BEAT_INTERVAL): number[] {
  const beats: number[] = []
  let t = 0
  for (let i = 0; i < count; i++) {
    beats.push(t)
    t += interval * (0.85 + rng() * 0.3)
  }
  return beats
}

export function createGame(rng: Rng, level = 1): RhythmState {
  const count = 3 + level
  const interval = Math.max(0.42, BEAT_INTERVAL - (level - 1) * 0.04)
  return {
    beats: createSequence(rng, count, interval),
    cursor: 0,
    perfect: 0,
    good: 0,
    miss: 0,
    phase: "listen",
    level
  }
}

// 落点偏差 → 判定档位
export function judgeOffset(diff: number): Judgment {
  if (diff <= PERFECT_WINDOW) return "perfect"
  if (diff <= GOOD_WINDOW) return "good"
  return "miss"
}

// 玩家跟拍一次：从当前游标起找窗口内最近的一拍，命中则推进游标
export function judgeTap(state: RhythmState, tapTime: number): { state: RhythmState; judgment: Judgment } {
  if (state.phase !== "perform") return { state, judgment: "miss" }
  for (let i = state.cursor; i < state.beats.length; i++) {
    const diff = Math.abs(state.beats[i] - tapTime)
    if (diff <= GOOD_WINDOW) {
      const judgment = judgeOffset(diff)
      const next: RhythmState = {
        ...state,
        cursor: i + 1,
        perfect: state.perfect + (judgment === "perfect" ? 1 : 0),
        good: state.good + (judgment === "good" ? 1 : 0)
      }
      return { state: next, judgment }
    }
  }
  return { state: { ...state, miss: state.miss + 1 }, judgment: "miss" }
}

// 每帧结算：窗口已过仍未命中的拍记为 miss 并推进游标
export function tickMisses(state: RhythmState, now: number): RhythmState {
  if (state.phase !== "perform") return state
  let cursor = state.cursor
  let miss = state.miss
  while (cursor < state.beats.length && state.beats[cursor] + GOOD_WINDOW < now) {
    miss++
    cursor++
  }
  return cursor === state.cursor ? state : { ...state, cursor, miss }
}

// 本段节拍的得分
export function scoreOf(state: RhythmState): number {
  return state.perfect * 100 + state.good * 60
}

// 全部拍都判定完毕 → 结算：miss 不超过上限即通过
export function finish(state: RhythmState): RhythmState {
  if (state.phase === "perform" && state.cursor >= state.beats.length) {
    return { ...state, phase: "done" }
  }
  return state
}

export function isPassed(state: RhythmState): boolean {
  return state.phase === "done" && state.miss <= MAX_MISS
}

// 进入跟拍阶段：重置判定计数，节拍时间从 0 重新起算
export function startPerform(state: RhythmState): RhythmState {
  return { ...state, phase: "perform", cursor: 0, perfect: 0, good: 0, miss: 0 }
}

// 通关后进入下一关：拍数 +1、间隔略快，满级后不再增加
export function nextLevel(state: RhythmState, rng: Rng): RhythmState {
  const level = Math.min(MAX_LEVEL, state.level + 1)
  return createGame(rng, level)
}
