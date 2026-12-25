import { describe, it, expect } from "vitest"
import {
  createSequence,
  createGame,
  judgeOffset,
  judgeTap,
  tickMisses,
  finish,
  scoreOf,
  isPassed,
  startPerform,
  nextLevel,
  BEAT_INTERVAL,
  PERFECT_WINDOW,
  GOOD_WINDOW,
  MAX_MISS,
  MAX_LEVEL
} from "../src/games/rhythm/logic"

describe("节奏打拍 / createSequence", () => {
  it("节拍时间单调递增且从 0 起步", () => {
    const beats = createSequence(() => 0.5, 5)
    expect(beats[0]).toBe(0)
    for (let i = 1; i < beats.length; i++) {
      expect(beats[i]).toBeGreaterThan(beats[i - 1])
      expect(beats[i] - beats[i - 1]).toBeGreaterThan(0)
    }
  })

  it("间隔围绕基准值抖动", () => {
    const beats = createSequence(() => 0.5, 4, BEAT_INTERVAL)
    const gaps = beats.slice(1).map((t, i) => t - beats[i])
    expect(gaps.every((g) => g > BEAT_INTERVAL * 0.8 && g < BEAT_INTERVAL * 1.15)).toBe(true)
  })

  it("createGame 初始为听拍阶段、计数为零", () => {
    const s = createGame(() => 0.3, 2)
    expect(s.phase).toBe("listen")
    expect(s.cursor).toBe(0)
    expect(s.perfect).toBe(0)
    expect(s.good).toBe(0)
    expect(s.miss).toBe(0)
    expect(s.level).toBe(2)
    expect(s.beats.length).toBe(5)
  })
})

describe("节奏打拍 / judgeOffset", () => {
  it("偏差越小档位越高", () => {
    expect(judgeOffset(0)).toBe("perfect")
    expect(judgeOffset(PERFECT_WINDOW)).toBe("perfect")
    expect(judgeOffset(PERFECT_WINDOW + 0.01)).toBe("good")
    expect(judgeOffset(GOOD_WINDOW)).toBe("good")
    expect(judgeOffset(GOOD_WINDOW + 0.01)).toBe("miss")
  })
})

describe("节奏打拍 / judgeTap", () => {
  it("窗口内命中推进游标并计数", () => {
    let s = startPerform(createGame(() => 0.5, 1))
    const r1 = judgeTap(s, 0.02)
    expect(r1.judgment).toBe("perfect")
    s = r1.state
    expect(s.cursor).toBe(1)
    expect(s.perfect).toBe(1)
    const r2 = judgeTap(s, s.beats[1] + 0.1)
    expect(r2.judgment).toBe("good")
    s = r2.state
    expect(s.cursor).toBe(2)
    expect(s.good).toBe(1)
  })

  it("窗口外落点记 miss 且不推进游标", () => {
    const s = startPerform(createGame(() => 0.5, 1))
    const r = judgeTap(s, s.beats[0] + 0.3)
    expect(r.judgment).toBe("miss")
    expect(r.state.cursor).toBe(0)
    expect(r.state.miss).toBe(1)
  })

  it("听拍阶段不响应跟拍", () => {
    const s = createGame(() => 0.5, 1)
    const r = judgeTap(s, 0)
    expect(r.judgment).toBe("miss")
    expect(r.state).toBe(s)
  })

  it("命中后不能回退到已过的拍", () => {
    let s = startPerform(createGame(() => 0.5, 2))
    s = judgeTap(s, s.beats[1] + 0.02).state
    expect(s.cursor).toBe(2)
    const r = judgeTap(s, 0)
    expect(r.judgment).toBe("miss")
    expect(r.state.cursor).toBe(2)
    expect(r.state.miss).toBe(1)
  })
})

describe("节奏打拍 / tickMisses 与 finish", () => {
  it("窗口过期未命中的拍记 miss 并推进游标", () => {
    let s = startPerform(createGame(() => 0.5, 2))
    s = tickMisses(s, s.beats[0] + GOOD_WINDOW + 0.01)
    expect(s.miss).toBe(1)
    expect(s.cursor).toBe(1)
    s = tickMisses(s, s.beats[1] + GOOD_WINDOW + 0.01)
    expect(s.miss).toBe(2)
    expect(s.cursor).toBe(2)
  })

  it("全部拍判定完毕进入结算", () => {
    let s = startPerform(createGame(() => 0.5, 1))
    for (let i = 0; i < s.beats.length; i++) {
      s = judgeTap(s, s.beats[i] + 0.02).state
    }
    s = finish(s)
    expect(s.phase).toBe("done")
    expect(isPassed(s)).toBe(true)
  })

  it("miss 超上限判失败", () => {
    let s = startPerform(createGame(() => 0.5, MAX_MISS + 1))
    s = tickMisses(s, s.beats[MAX_MISS] + GOOD_WINDOW + 0.01)
    s = finish(tickMisses(s, s.beats[s.beats.length - 1] + GOOD_WINDOW + 0.01))
    expect(s.phase).toBe("done")
    expect(isPassed(s)).toBe(false)
  })

  it("得分：完美 100、良好 60", () => {
    const s = { ...startPerform(createGame(() => 0.5, 2)), perfect: 2, good: 1 }
    expect(scoreOf(s)).toBe(260)
  })
})

describe("节奏打拍 / 关卡推进", () => {
  it("startPerform 重置判定计数但保留节拍", () => {
    const s = createGame(() => 0.5, 1)
    const p = startPerform(s)
    expect(p.phase).toBe("perform")
    expect(p.beats).toEqual(s.beats)
    expect(p.cursor).toBe(0)
  })

  it("nextLevel 拍数增加且不超过满级", () => {
    let s = createGame(() => 0.5, 1)
    s = nextLevel(s, () => 0.5)
    expect(s.level).toBe(2)
    expect(s.beats.length).toBe(5)
    s = nextLevel({ ...s, level: MAX_LEVEL }, () => 0.5)
    expect(s.level).toBe(MAX_LEVEL)
  })
})
