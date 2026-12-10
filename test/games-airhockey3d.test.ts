import { describe, it, expect } from 'vitest'
import {
  GOAL_HALF_W,
  MAX_PUCK_SPEED,
  MIN_HIT_SPEED,
  PADDLE_MAX_Z,
  PADDLE_MIN_Z,
  PADDLE_RADIUS,
  PUCK_RADIUS,
  TABLE_HALF_L,
  TABLE_HALF_W,
  applyFriction,
  capSpeed,
  clampPaddle,
  isGoalAt,
  puckSpeed,
  reflect,
  resolvePaddleHit,
  stepPuck
} from '../src/games/airhockey3d/logic'

describe('空气曲棍球 / 挡板钳制', () => {
  it('上半场挡板只能在对方半场', () => {
    const top = clampPaddle(0, 5, 'top')
    expect(top.z).toBeLessThanOrEqual(-PADDLE_MIN_Z)
    expect(top.z).toBeGreaterThanOrEqual(-PADDLE_MAX_Z)
  })

  it('下半场挡板只能在自己半场', () => {
    const bottom = clampPaddle(0, -5, 'bottom')
    expect(bottom.z).toBeGreaterThanOrEqual(PADDLE_MIN_Z)
    expect(bottom.z).toBeLessThanOrEqual(PADDLE_MAX_Z)
  })

  it('左右不越出桌面', () => {
    const left = clampPaddle(-99, 2, 'bottom')
    const right = clampPaddle(99, 2, 'bottom')
    expect(left.x).toBeCloseTo(-(TABLE_HALF_W - PADDLE_RADIUS), 6)
    expect(right.x).toBeCloseTo(TABLE_HALF_W - PADDLE_RADIUS, 6)
  })
})

describe('空气曲棍球 / 反射与速度', () => {
  it('法线反射', () => {
    expect(reflect(1, 0, -1, 0)).toEqual({ x: -1, z: 0 })
    expect(reflect(2, 1, 0, -1)).toEqual({ x: 2, z: -1 })
  })

  it('速度封顶', () => {
    const capped = capSpeed({ x: 0, z: 0, vx: 30, vz: 40 })
    expect(puckSpeed(capped)).toBeCloseTo(MAX_PUCK_SPEED, 6)
  })

  it('摩擦力让速度衰减但不反向', () => {
    const slow = applyFriction({ x: 0, z: 0, vx: 10, vz: 0 }, 0.5)
    expect(slow.vx).toBeGreaterThan(0)
    expect(slow.vx).toBeLessThan(10)
  })
})

describe('空气曲棍球 / 球门', () => {
  it('中线与门宽判定', () => {
    expect(isGoalAt(0, -TABLE_HALF_L - 0.1)).toBe('bottom')
    expect(isGoalAt(0, TABLE_HALF_L + 0.1)).toBe('top')
    expect(isGoalAt(GOAL_HALF_W + 0.1, TABLE_HALF_L + 0.1)).toBe(null)
    expect(isGoalAt(0, 0)).toBe(null)
  })
})

describe('空气曲棍球 / 冰球步进', () => {
  it('进门返回得分方', () => {
    const result = stepPuck({ x: 0, z: -TABLE_HALF_L + 0.2, vx: 0, vz: -10 }, 0.1)
    expect(result.goal).toBe('bottom')
  })

  it('门框外撞端线反弹', () => {
    const result = stepPuck({ x: GOAL_HALF_W + 1, z: TABLE_HALF_L - 0.2, vx: 0, vz: 10 }, 0.1)
    expect(result.goal).toBe(null)
    expect(result.puck.vz).toBeLessThan(0)
    expect(result.puck.z).toBeLessThanOrEqual(TABLE_HALF_L - PUCK_RADIUS + 1e-6)
  })

  it('左右墙反弹', () => {
    const result = stepPuck({ x: TABLE_HALF_W - 0.2, z: 0, vx: 10, vz: 0 }, 0.1)
    expect(result.puck.vx).toBeLessThan(0)
    expect(result.puck.x).toBeLessThanOrEqual(TABLE_HALF_W - PUCK_RADIUS + 1e-6)
  })
})

describe('空气曲棍球 / 挡板击球', () => {
  it('未接触返回 null', () => {
    expect(resolvePaddleHit({ x: 0, z: 0, vx: 1, vz: 0 }, 3, 3)).toBe(null)
  })

  it('挡板击球会把球向外打并提高速度', () => {
    const hit = resolvePaddleHit({ x: 0, z: 0.7, vx: 0, vz: -1 }, 0, 0)
    expect(hit).not.toBe(null)
    expect(hit!.z).toBeGreaterThan(0.7)
    expect(hit!.vz).toBeGreaterThan(0)
    expect(Math.hypot(hit!.vx, hit!.vz)).toBeGreaterThanOrEqual(MIN_HIT_SPEED - 1e-6)
  })

  it('击球速度不会超过上限', () => {
    const hit = resolvePaddleHit({ x: 0, z: 0.7, vx: 50, vz: -50 }, 0, 0, 20, 20)
    expect(hit).not.toBe(null)
    expect(puckSpeed(hit!)).toBeLessThanOrEqual(MAX_PUCK_SPEED + 1e-6)
  })

  it('球心与挡板重合时也能给出向外的法线', () => {
    const hit = resolvePaddleHit({ x: 0, z: 0, vx: 0, vz: -1 }, 0, 0)
    expect(hit).not.toBe(null)
    expect(Math.hypot(hit!.x, hit!.z)).toBeGreaterThan(PUCK_RADIUS)
  })
})