import { describe, it, expect } from 'vitest'
import {
  BASE_SPEED,
  BOOST_MULTIPLIER,
  MAX_SPEED,
  PLAYER_RADIUS,
  RING_RADIUS,
  TUNNEL_RADIUS,
  circleRectOverlap,
  clampToTunnel,
  distanceDelta,
  ringPassed,
  spawnGap,
  speedAt
} from '../src/games/tunnel/logic'

function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

const MAX_OFFSET = TUNNEL_RADIUS - PLAYER_RADIUS

describe('隧道跑酷 / 管道钳制', () => {
  it('管道内的点保持不变', () => {
    expect(clampToTunnel(0.5, -0.4)).toEqual({ x: 0.5, y: -0.4 })
  })

  it('超出内壁的点被压回边界', () => {
    const point = clampToTunnel(10, 0)
    expect(Math.hypot(point.x, point.y)).toBeCloseTo(MAX_OFFSET, 6)
    expect(point.y).toBe(0)
  })

  it('斜向越界也被压回圆形边界', () => {
    const point = clampToTunnel(5, 5)
    expect(Math.hypot(point.x, point.y)).toBeCloseTo(MAX_OFFSET, 6)
    expect(point.x).toBeCloseTo(point.y, 6)
  })
})

describe('隧道跑酷 / 速度', () => {
  it('距离越远速度越快', () => {
    expect(speedAt(0)).toBeCloseTo(BASE_SPEED, 6)
    expect(speedAt(200)).toBeGreaterThan(speedAt(0))
  })

  it('速度有上限', () => {
    expect(speedAt(100000)).toBeCloseTo(MAX_SPEED, 6)
  })

  it('加速时速度乘上倍率', () => {
    expect(speedAt(0, true)).toBeCloseTo(BASE_SPEED * BOOST_MULTIPLIER, 6)
  })

  it('距离增量按速度积分', () => {
    expect(distanceDelta(12, 0.5)).toBeCloseTo(6, 6)
    expect(distanceDelta(-1, 0.5)).toBe(0)
  })
})

describe('隧道跑酷 / 碰撞', () => {
  it('圆心在矩形内判定碰撞', () => {
    expect(circleRectOverlap(0, 0, 0.3, 0, 0, 0.5, 0.5)).toBe(true)
  })

  it('贴边判定碰撞', () => {
    expect(circleRectOverlap(0.7, 0, 0.3, 0, 0, 0.5, 0.5)).toBe(true)
  })

  it('错开时判定不碰撞', () => {
    expect(circleRectOverlap(2, 2, 0.3, 0, 0, 0.5, 0.5)).toBe(false)
  })

  it('角点附近按圆形距离判定', () => {
    // 矩形角在 (0.5,0.5)，圆心到角点距离约 0.707，半径 0.3 不碰
    expect(circleRectOverlap(1.2, 1.2, 0.3, 0, 0, 0.5, 0.5)).toBe(false)
    expect(circleRectOverlap(0.7, 0.7, 0.3, 0, 0, 0.5, 0.5)).toBe(true)
  })
})

describe('隧道跑酷 / 光环', () => {
  it('从光环中心穿过得分', () => {
    expect(ringPassed(0, 0, 0, 0)).toBe(true)
  })

  it('在开口边缘内也算穿过', () => {
    const offset = RING_RADIUS - PLAYER_RADIUS - 0.01
    expect(ringPassed(offset, 0, 0, 0)).toBe(true)
  })

  it('偏离开口不算穿过', () => {
    expect(ringPassed(RING_RADIUS, 0, 0, 0)).toBe(false)
    expect(ringPassed(2, 2, 0, 0)).toBe(false)
  })
})

describe('隧道跑酷 / 生成间距', () => {
  it('间距在合理范围内', () => {
    for (let i = 0; i < 20; i++) {
      const gap = spawnGap(i * 20, seeded(i + 1))
      expect(gap).toBeGreaterThan(0)
      expect(gap).toBeLessThan(20)
    }
  })

  it('相同随机序列得到相同间距', () => {
    expect(spawnGap(100, seeded(7))).toBe(spawnGap(100, seeded(7)))
  })

  it('距离越远间距越短', () => {
    expect(spawnGap(500, () => 1)).toBeLessThan(spawnGap(0, () => 1))
  })
})