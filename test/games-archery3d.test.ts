import { describe, it, expect } from "vitest"
import {
  shoot,
  stepArrow,
  scoreHit,
  isFallen,
  makeWind,
  normalizeAim,
  TARGET_Z,
  TARGET_Y,
  MAX_SPEED,
  MAX_WIND,
  Arrow
} from "../src/games/archery3d/logic"

describe("射箭 / shoot", () => {
  it("初速度方向与蓄力成比例", () => {
    const a = shoot(1, 1, 0.5)
    const speed = Math.sqrt(a.vx * a.vx + a.vy * a.vy)
    expect(speed).toBeCloseTo(MAX_SPEED * 0.5, 5)
    expect(a.vx).toBeCloseTo(a.vy, 5) // 45°方向
    expect(a.vz).toBeGreaterThan(0)
  })

  it("零蓄力不飞", () => {
    const a = shoot(1, 0, 0)
    expect(Math.abs(a.vx)).toBeCloseTo(0)
    expect(Math.abs(a.vy)).toBeCloseTo(0)
  })
})

describe("射箭 / 弹道推进", () => {
  it("重力让箭下坠", () => {
    const a = shoot(0, 5, 0.8)
    const next = stepArrow(a, 1 / 60, { x: 0 })
    expect(next.vy).toBeLessThan(a.vy)
    expect(next.y).toBeGreaterThan(0)
  })

  it("风向修正 x 方向", () => {
    const a = shoot(0, 5, 0.8)
    const wind = { x: 2 }
    const next = stepArrow(a, 0.1, wind)
    expect(next.vx).toBeCloseTo(wind.x * 0.1, 5) // vx 增加 wind*dt
    expect(next.x).toBeCloseTo(a.x, 5) // 位置增量用步前 vx
  })

  it("箭继续向前飞", () => {
    const a = shoot(0, 5, 0.8)
    const next = stepArrow(a, 0.1, { x: 0 })
    expect(next.z).toBeGreaterThan(a.z)
  })
})

describe("射箭 / 命中评分", () => {
  it("箭越过靶面时按距离评分", () => {
    const before: Arrow = { x: 0, y: TARGET_Y, z: TARGET_Z - 1, vx: 0, vy: 0, vz: 10 }
    const after: Arrow = { x: 0, y: TARGET_Y, z: TARGET_Z + 1, vx: 0, vy: 0, vz: 10 }
    expect(scoreHit(after, before)).toBe(100) // 靶心
  })

  it("靶心外命中按环扣分", () => {
    const before: Arrow = { x: 0.9, y: TARGET_Y, z: TARGET_Z - 1, vx: 0, vy: 0, vz: 10 }
    const after: Arrow = { x: 0.9, y: TARGET_Y, z: TARGET_Z + 1, vx: 0, vy: 0, vz: 10 }
    // 距靶心 0.9：落在 0.84~1.12 之间 → 70 分
    expect(scoreHit(after, before)).toBe(70)
  })

  it("靶面之外脱靶 0 分", () => {
    const before: Arrow = { x: 5, y: TARGET_Y, z: TARGET_Z - 1, vx: 0, vy: 0, vz: 10 }
    const after: Arrow = { x: 5, y: TARGET_Y, z: TARGET_Z + 1, vx: 0, vy: 0, vz: 10 }
    expect(scoreHit(after, before)).toBe(0)
  })

  it("未穿过靶面返回 null", () => {
    const before: Arrow = { x: 0, y: TARGET_Y, z: TARGET_Z - 1, vx: 0, vy: 0, vz: 10 }
    const after: Arrow = { x: 0, y: TARGET_Y, z: TARGET_Z - 0.5, vx: 0, vy: 0, vz: 10 }
    expect(scoreHit(after, before)).toBeNull()
  })
})

describe("射箭 / 其他", () => {
  it("落地判定", () => {
    expect(isFallen({ x: 0, y: -0.1, z: 0, vx: 0, vy: 0, vz: 0 })).toBe(true)
    expect(isFallen({ x: 0, y: 0.5, z: 0, vx: 0, vy: 0, vz: 0 })).toBe(false)
  })

  it("风在 ±MAX_WIND 内", () => {
    for (let i = 0; i < 20; i++) {
      const w = makeWind(Math.random)
      expect(Math.abs(w.x)).toBeLessThanOrEqual(MAX_WIND)
    }
  })

  it("瞄准方向归一化", () => {
    const [x, y] = normalizeAim(3, 4)
    expect(Math.sqrt(x * x + y * y)).toBeCloseTo(1)
    expect(x / y).toBeCloseTo(3 / 4)
  })
})