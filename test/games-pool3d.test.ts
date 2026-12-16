import { describe, it, expect } from "vitest"
import {
  createBalls,
  stepTable,
  isSettled,
  shoot,
  respawnCue,
  pocketedCount,
  shotSpeed,
  POCKETS,
  BALL_R,
  Ball
} from "../src/games/pool3d/logic"

describe("台球 / createBalls", () => {
  it("16 颗球：白球 + 15 颗三角阵", () => {
    const balls = createBalls()
    expect(balls.length).toBe(16)
    expect(balls[0].id).toBe(0)
    expect(balls[0].color).toBe("#f4f6f8")
    expect(balls.slice(1).every((b) => !b.pocketed)).toBe(true)
  })

  it("三角阵都在桌面内", () => {
    const balls = createBalls()
    for (const ball of balls) {
      expect(Math.abs(ball.x)).toBeLessThanOrEqual(0.56)
      expect(Math.abs(ball.z)).toBeLessThanOrEqual(1.12)
    }
  })
})

describe("台球 / 物理步进", () => {
  it("白球直线滚动并摩擦停止", () => {
    const balls = createBalls()
    balls[0].vx = 1
    balls[0].x = 0
    balls[0].z = 0
    for (let i = 0; i < 2400; i++) stepTable(balls, 1 / 60)
    expect(isSettled(balls)).toBe(true)
    expect(Math.abs(balls[0].x)).toBeLessThanOrEqual(0.56)
    expect(Math.abs(balls[0].z)).toBeLessThanOrEqual(1.12)
  })

  it("库边反弹：速度衰减并折返", () => {
    const balls: Ball[] = [
      { id: 0, x: 0.5, z: 0, vx: 2, vz: 0, color: "#fff", pocketed: false },
      { id: 1, x: -0.5, z: -1, vx: 0, vz: 0, color: "#f00", pocketed: false }
    ]
    stepTable(balls, 1 / 60)
    expect(balls[0].vx).toBeLessThan(0)
    expect(balls[0].x).toBeLessThanOrEqual(0.56 - BALL_R + 1e-9)
  })

  it("球-球碰撞：动量沿连心线传递", () => {
    const balls: Ball[] = []
    balls.push({ id: 0, x: 0, z: 0, vx: 1, vz: 0, color: "#fff", pocketed: false })
    balls.push({ id: 1, x: 0.1, z: 0, vx: 0, vz: 0, color: "#f00", pocketed: false })
    balls.push({ id: 2, x: 1, z: 1, vx: 0, vz: 0, color: "#0f0", pocketed: false })
    stepTable(balls, 1 / 60)
    // 白球把速度传给目标球，自己减速
    expect(balls[1].vx).toBeGreaterThan(0)
    expect(balls[0].vx).toBeLessThan(1)
  })

  it("进袋：球心进入袋口半径即落袋", () => {
    const balls = createBalls()
    const pocket = POCKETS[4]
    balls[1].x = pocket.x
    balls[1].z = pocket.z
    stepTable(balls, 1 / 60)
    expect(balls[1].pocketed).toBe(true)
  })

  it("袋口附近库边不反弹（球能滚进袋）", () => {
    const balls = createBalls()
    balls[0].x = 0
    balls[0].z = 1.05
    balls[0].vz = 0.5
    for (let i = 0; i < 30; i++) stepTable(balls, 1 / 60)
    // 走向上中袋：要么进袋要么越过库边线
    expect(balls[0].z).toBeGreaterThanOrEqual(1.12 - BALL_R - 0.02)
  })
})

describe("台球 / 击球与回合", () => {
  it("蓄力映射：0..1 → 0..MAX", () => {
    expect(shotSpeed(0)).toBe(0)
    expect(shotSpeed(1)).toBeGreaterThan(3)
  })

  it("shoot 纯函数：不改原数组", () => {
    const balls = createBalls()
    const snapshot = balls.map((b) => ({ ...b }))
    shoot(balls, 0.8, 1, 0)
    expect(balls[0].vx).toBe(0)
    expect(balls).toEqual(snapshot.map((b, i) => ({ ...b })))
  })

  it("shoot 后白球获得速度", () => {
    const next = shoot(createBalls(), 0.5, 0, 1)
    expect(next[0].vz).toBeGreaterThan(0)
    expect(next[0].vx).toBe(0)
  })

  it("白球进袋后 respawnCue 重置", () => {
    const balls = createBalls()
    balls[0].pocketed = true
    respawnCue(balls)
    expect(balls[0].pocketed).toBe(false)
    expect(balls[0].x).toBe(-0.36)
    expect(balls[0].vx).toBe(0)
  })

  it("进袋计数不含白球", () => {
    const balls = createBalls()
    balls[0].pocketed = true
    expect(pocketedCount(balls)).toBe(0)
    balls[3].pocketed = true
    expect(pocketedCount(balls)).toBe(1)
  })

  it("整桌静止即 settled", () => {
    expect(isSettled(createBalls())).toBe(true)
  })
})