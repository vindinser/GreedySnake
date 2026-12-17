import { describe, it, expect } from "vitest"
import {
  createState,
  stepTable,
  flipperTip,
  flipperPivot,
  BUMPERS,
  BALL_R,
  BUMPER_R,
  FLIPPER_LEN,
  START_BALLS,
  TABLE_H,
  HALF_X,
  PinballState
} from "../src/games/pinball3d/logic"

describe("弹珠台 / createState", () => {
  it("初始：3 颗球、球在顶部、得分 0", () => {
    const s = createState()
    expect(s.ballsLeft).toBe(START_BALLS)
    expect(s.score).toBe(0)
    expect(s.over).toBe(false)
    expect(s.ballY).toBeCloseTo(TABLE_H - 0.08)
  })

  it("凸柱三颗", () => {
    expect(BUMPERS.length).toBe(3)
  })
})

describe("弹珠台 / 物理步进", () => {
  it("重力让球下落", () => {
    const s = createState()
    const y0 = s.ballY
    for (let i = 0; i < 30; i++) stepTable(s, 1 / 60, false, false)
    expect(s.ballY).toBeLessThan(y0)
  })

  it("库边反弹", () => {
    const s = createState()
    s.ballX = HALF_X - 0.001
    s.ballVX = 2
    stepTable(s, 1 / 60, false, false)
    expect(s.ballX).toBeLessThanOrEqual(0.36 - BALL_R + 1e-9)
    expect(s.ballVX).toBeLessThan(0)
  })

  it("凸柱弹射得分", () => {
    const s = createState()
    const bumper = BUMPERS[0]
    s.ballX = bumper.x
    s.ballY = bumper.y + BUMPER_R + BALL_R - 0.01
    s.ballVY = -1
    stepTable(s, 1 / 60, false, false)
    expect(s.score).toBeGreaterThanOrEqual(100)
  })

  it("挡板静止角到激活角", () => {
    const s = createState()
    const rest = s.leftFlipper
    for (let i = 0; i < 60; i++) stepTable(s, 1 / 60, true, false)
    expect(s.leftFlipper).toBeLessThan(rest)
  })

  it("挡板碰撞把球推离", () => {
    const s = createState()
    // 球放在左挡板上方
    const pivot = flipperPivot("left")
    const tip = flipperTip(s, "left")
    s.ballX = (pivot.x + tip.x) / 2
    s.ballY = (pivot.y + tip.y) / 2 - BALL_R - FLIPPER_LEN * 0.2
    s.ballVY = -2
    stepTable(s, 1 / 60, true, false)
    // 球被推出挡板半径之外
    const tip2 = flipperTip(s, "left")
    const midX = (pivot.x + tip2.x) / 2
    const midY = (pivot.y + tip2.y) / 2
    const dx = s.ballX - midX
    const dy = s.ballY - midY
    expect(Math.sqrt(dx * dx + dy * dy)).toBeGreaterThanOrEqual(BALL_R)
  })

  it("漏球扣球数，用完结束", () => {
    const s = createState()
    s.ballY = -0.5
    stepTable(s, 1 / 60, false, false)
    expect(s.ballsLeft).toBe(START_BALLS - 1)
    expect(s.over).toBe(false)
    // 再漏两球
    s.ballY = -0.5
    stepTable(s, 1 / 60, false, false)
    s.ballY = -0.5
    stepTable(s, 1 / 60, false, false)
    expect(s.over).toBe(true)
  })

  it("漏球后自动重新发球", () => {
    const s = createState()
    s.ballY = -0.5
    stepTable(s, 1 / 60, false, false)
    expect(s.ballY).toBeGreaterThan(0)
    expect(s.ballX).toBeGreaterThanOrEqual(-0.36)
  })

  it("终局后不再推进", () => {
    const s = createState()
    s.over = true
    const snap = { ...s }
    stepTable(s, 1 / 60, true, true)
    expect(s.ballY).toBe(snap.ballY)
  })
})