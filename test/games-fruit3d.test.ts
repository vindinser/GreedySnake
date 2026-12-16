import { describe, it, expect } from "vitest"
import {
  spawnFruit,
  spawnWave,
  stepFruit,
  isGone,
  removeGone,
  sliceDistance,
  isSliced,
  registerSlice,
  isComboExpired,
  registerMiss,
  isGameOver,
  Fruit,
  Vec3,
  FRUIT_R,
  SPAWN_Y,
  MISS_LIMIT
} from "../src/games/fruit3d/logic"

const cam: Vec3 = { x: 0, y: 0.4, z: 3.4 }

describe("切水果 / 生成", () => {
  it("水果从桌面向上抛", () => {
    const f = spawnFruit(Math.random, 1, 0)
    expect(f.y).toBe(SPAWN_Y)
    expect(f.vy).toBeGreaterThan(4)
    expect(f.sliced).toBe(false)
  })

  it("一波 1~3 颗", () => {
    for (let i = 0; i < 20; i++) {
      const wave = spawnWave(Math.random, i * 10, 0)
      expect(wave.length).toBeGreaterThanOrEqual(1)
      expect(wave.length).toBeLessThanOrEqual(3)
    }
  })

  it("水果颜色取自调色板", () => {
    const f = spawnFruit(Math.random, 1, 0)
    expect(typeof f.color).toBe("string")
    expect(f.color.startsWith("#")).toBe(true)
  })
})

describe("切水果 / 抛物线与物理", () => {
  it("重力下坠：先升后降", () => {
    const f = spawnFruit(Math.random, 1, 0)
    let top = f.y
    for (let i = 0; i < 120; i++) {
      stepFruit(f, 1 / 60)
      top = Math.max(top, f.y)
    }
    expect(top).toBeGreaterThan(SPAWN_Y)
    expect(f.y).toBeLessThan(SPAWN_Y + 0.01)
  })

  it("落底即 gone", () => {
    const f = spawnFruit(Math.random, 1, 0)
    f.y = -3
    expect(isGone(f)).toBe(true)
  })

  it("切开后 gone", () => {
    const f = spawnFruit(Math.random, 1, 0)
    f.sliced = true
    expect(isGone(f)).toBe(true)
  })

  it("removeGone 只留活水果", () => {
    const fruits = [spawnFruit(Math.random, 1, 0), spawnFruit(Math.random, 2, 0)]
    fruits[1].sliced = true
    expect(removeGone(fruits).length).toBe(1)
  })
})

describe("切水果 / 切片判定", () => {
  it("轨迹平面穿过球心：命中", () => {
    const f = spawnFruit(Math.random, 1, 0)
    f.x = 0.5
    f.y = 0.5
    f.z = 0
    // 平面过相机与 (0.5, 0.5, 0) 两侧点（垂直 z=0 平面内）
    const p1 = { x: -1, y: 0.5, z: 0 }
    const p2 = { x: 2, y: 0.5, z: 0 }
    expect(sliceDistance(f, cam, p1, p2)).toBeLessThan(FRUIT_R)
    expect(isSliced(f, cam, p1, p2)).toBe(true)
  })

  it("轨迹远离球：不命中", () => {
    const f = spawnFruit(Math.random, 1, 0)
    f.x = 0.5
    f.y = 0.5
    f.z = 0
    const p1 = { x: -1, y: -2, z: 0 }
    const p2 = { x: 2, y: -2, z: 0 }
    expect(isSliced(f, cam, p1, p2)).toBe(false)
  })

  it("已切水果不再命中", () => {
    const f = spawnFruit(Math.random, 1, 0)
    f.sliced = true
    const p1 = { x: -1, y: 0.5, z: 0 }
    const p2 = { x: 2, y: 0.5, z: 0 }
    f.x = 0.5
    f.y = 0.5
    expect(isSliced(f, cam, p1, p2)).toBe(false)
  })
})

describe("切水果 / 连击与漏切", () => {
  it("窗口内连击递增，分数 = 10 × 连击", () => {
    const combo = { count: 0, lastSliceAt: -99 }
    expect(registerSlice(combo, 0)).toBe(10)
    expect(registerSlice(combo, 0.5)).toBe(20)
    expect(registerSlice(combo, 0.9)).toBe(30)
    expect(combo.count).toBe(3)
  })

  it("超窗重置连击", () => {
    const combo = { count: 0, lastSliceAt: -99 }
    registerSlice(combo, 0)
    expect(isComboExpired(combo, 5)).toBe(true)
    expect(registerSlice(combo, 5)).toBe(10)
    expect(combo.count).toBe(1)
  })

  it("漏切计数与结束", () => {
    let misses = 0
    misses = registerMiss(misses)
    misses = registerMiss(misses)
    expect(isGameOver(misses)).toBe(false)
    misses = registerMiss(misses)
    expect(isGameOver(misses)).toBe(true)
    expect(misses).toBe(MISS_LIMIT)
  })
})