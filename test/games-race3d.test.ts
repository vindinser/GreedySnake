import { describe, it, expect } from "vitest"
import {
  BASE_SPEED,
  LANE_COUNT,
  LANE_X,
  MAX_SPEED,
  MIN_SPEED,
  SPAWN_Z,
  adjustSpeed,
  baseSpeed,
  createRace,
  stepRace,
  switchLane,
  spawnGap
} from "../src/games/race3d/logic"

describe("3D赛车 / createRace", () => {
  it("初始状态：中车道、基准速度、无障碍", () => {
    const s = createRace()
    expect(s.lane).toBe(1)
    expect(s.targetLane).toBe(1)
    expect(s.x).toBe(0)
    expect(s.speed).toBe(BASE_SPEED)
    expect(s.distance).toBe(0)
    expect(s.obstacles).toEqual([])
    expect(s.over).toBe(false)
  })
})

describe("3D赛车 / baseSpeed", () => {
  it("随距离提升并封顶", () => {
    expect(baseSpeed(0)).toBe(BASE_SPEED)
    expect(baseSpeed(100)).toBeGreaterThan(BASE_SPEED)
    expect(baseSpeed(1000)).toBe(MAX_SPEED - 1)
  })
})

describe("3D赛车 / switchLane", () => {
  it("左右换道并越界钳制", () => {
    let s = createRace()
    s = switchLane(s, -1)
    expect(s.targetLane).toBe(0)
    s = switchLane(s, -1)
    expect(s.targetLane).toBe(0)
    s = switchLane(s, 1)
    s = switchLane(s, 1)
    expect(s.targetLane).toBe(2)
    s = switchLane(s, 1)
    expect(s.targetLane).toBe(2)
  })
})

describe("3D赛车 / adjustSpeed", () => {
  it("加速趋向最高速、减速趋向最低速、滑行跟随基准", () => {
    let s = adjustSpeed(createRace(), 0.5, "accel")
    expect(s.speed).toBeGreaterThan(BASE_SPEED)
    s = adjustSpeed(s, 10, "accel")
    expect(s.speed).toBe(MAX_SPEED)
    s = adjustSpeed(s, 10, "brake")
    expect(s.speed).toBe(MIN_SPEED)
    const coast = adjustSpeed(createRace(), 0.1, "coast")
    expect(coast.speed).toBeCloseTo(BASE_SPEED, 2)
  })
})

describe("3D赛车 / stepRace", () => {
  it("距离按速度积分、障碍向车移动", () => {
    let s = createRace()
    s = { ...s, obstacles: [{ lane: 0, z: -10, active: true }] }
    const before = s.obstacles[0].z
    s = stepRace(s, 0.5, () => 0.5, false, false)
    expect(s.distance).toBeCloseTo(BASE_SPEED * 0.5, 1)
    expect(s.obstacles[0].z).toBeCloseTo(before + BASE_SPEED * 0.5, 1)
  })

  it("同车道障碍跨过车身平面即撞车", () => {
    let s = createRace()
    s = { ...s, x: 0, targetLane: 1, obstacles: [{ lane: 1, z: -0.05, active: true }] }
    s = stepRace(s, 0.05, () => 0.5, false, false)
    expect(s.over).toBe(true)
  })

  it("邻车道障碍跨过不撞", () => {
    let s = createRace()
    s = { ...s, x: 0, targetLane: 1, obstacles: [{ lane: 0, z: -0.05, active: true }] }
    s = stepRace(s, 0.05, () => 0.5, false, false)
    expect(s.over).toBe(false)
  })

  it("越过车身的障碍被回收", () => {
    let s = createRace()
    s = { ...s, obstacles: [{ lane: 0, z: 1.5, active: true }] }
    s = stepRace(s, 0.2, () => 0.5, false, false)
    expect(s.obstacles[0].active).toBe(false)
  })

  it("撞车后状态冻结", () => {
    let s = createRace()
    s = { ...s, x: 0, targetLane: 1, obstacles: [{ lane: 1, z: -0.05, active: true }] }
    s = stepRace(s, 0.05, () => 0.5, false, false)
    expect(s.over).toBe(true)
    const frozen = stepRace(s, 0.1, () => 0.5, true, false)
    expect(frozen).toBe(s)
  })
})

describe("3D赛车 / 生成可解性", () => {
  it("生成间距随距离缩短", () => {
    const early = spawnGap(0, () => 0.5)
    const late = spawnGap(500, () => 0.5)
    expect(late).toBeLessThanOrEqual(early)
    expect(late).toBeGreaterThanOrEqual(3.8 * 0.7 - 0.01)
  })

  it("长时间推进后：障碍在生成点起步、任意截面不全堵三车道", () => {
    let s = createRace()
    for (let i = 0; i < 400; i++) {
      s = stepRace(s, 0.05, () => 0.42, true, false)
      if (s.over) break
    }
    expect(s.distance).toBeGreaterThan(20)
    for (const o of s.obstacles) {
      expect(o.lane).toBeGreaterThanOrEqual(0)
      expect(o.lane).toBeLessThan(LANE_COUNT)
      if (o.active) {
        expect(o.z).toBeGreaterThanOrEqual(SPAWN_Z - 0.01)
        expect(o.z).toBeLessThanOrEqual(2.01)
      }
    }
    // 按 z 截面聚类，每簇车道集合大小 ≤ 2（至少留一条可走车道）
    const clusters = new Map<number, Set<number>>()
    for (const o of s.obstacles) {
      const key = Math.round(o.z * 10)
      const set = clusters.get(key)
      if (set) set.add(o.lane)
      else clusters.set(key, new Set([o.lane]))
    }
    for (const lanes of clusters.values()) {
      expect(lanes.size).toBeLessThanOrEqual(2)
    }
    expect(clusters.size).toBeGreaterThan(0)
  })

  it("邻车道障碍：车在原车道不撞，切入半程则撞", () => {
    let s = createRace()
    s = { ...s, x: LANE_X[0], targetLane: 0, obstacles: [{ lane: 1, z: -0.05, active: true }] }
    s = stepRace(s, 0.05, () => 0.5, false, false)
    expect(s.over).toBe(false)
    s = createRace()
    s = { ...s, x: -0.3, targetLane: 1, obstacles: [{ lane: 1, z: -0.05, active: true }] }
    s = stepRace(s, 0.05, () => 0.5, false, false)
    expect(s.over).toBe(true)
  })
})
