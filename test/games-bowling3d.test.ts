import { describe, it, expect } from 'vitest'
import {
  BALL_RADIUS,
  LANE_HALF_WIDTH,
  MAX_POWER,
  MAX_SPEED,
  MIN_SPEED,
  PIN_COUNT,
  PIN_POSITIONS,
  ballXAt,
  chargeToSpeed,
  clampAim,
  clampSpin,
  directHits,
  isSpare,
  isStrike,
  resolveThrow,
  scoreGame
} from '../src/games/bowling3d/logic'

const ALL = Array.from({ length: PIN_COUNT }, (_, i) => i)

describe('保龄球 / 瓶位', () => {
  it('十个瓶且位置唯一、在球道内', () => {
    expect(PIN_POSITIONS).toHaveLength(PIN_COUNT)
    const keys = new Set(PIN_POSITIONS.map(pin => `${pin.x},${pin.z}`))
    expect(keys.size).toBe(PIN_COUNT)
    for (const pin of PIN_POSITIONS) {
      expect(Math.abs(pin.x)).toBeLessThanOrEqual(LANE_HALF_WIDTH)
    }
  })
})

describe('保龄球 / 瞄准与球路', () => {
  it('瞄准与侧旋被限制在范围内', () => {
    expect(clampAim(-99)).toBeLessThan(0)
    expect(clampSpin(99)).toBe(1)
    expect(clampSpin(-99)).toBe(-1)
  })

  it('蓄力越大球速越快', () => {
    expect(chargeToSpeed(0)).toBeCloseTo(MIN_SPEED, 5)
    expect(chargeToSpeed(MAX_POWER)).toBeCloseTo(MAX_SPEED, 5)
    expect(chargeToSpeed(50)).toBeGreaterThan(chargeToSpeed(20))
  })

  it('中心瞄准且无侧旋时球走中线', () => {
    expect(ballXAt(17, 0, 0)).toBeCloseTo(0, 6)
    expect(ballXAt(17, 0.5, 0)).toBeCloseTo(0.5, 6)
  })

  it('侧旋在瓶区产生横向偏移', () => {
    expect(ballXAt(17, 0, 1)).toBeGreaterThan(0)
    expect(ballXAt(17, 0, -1)).toBeLessThan(0)
  })
})

describe('保龄球 / 倒瓶', () => {
  it('中心球直接命中中路的瓶', () => {
    const hits = directHits(0, 0, ALL)
    expect(hits).toContain(0)
    expect(hits).toContain(4)
    expect(hits.length).toBeGreaterThan(0)
  })

  it('中心完美球可以全倒', () => {
    expect(resolveThrow(0, 0, ALL)).toHaveLength(PIN_COUNT)
  })

  it('偏到最外侧不会全倒', () => {
    const fallen = resolveThrow(2, 0, ALL)
    expect(fallen.length).toBeLessThan(PIN_COUNT)
  })

  it('只计算仍然站立的瓶', () => {
    const standing = [0, 1, 2]
    const fallen = resolveThrow(0, 0, standing)
    expect(fallen.every(index => standing.includes(index))).toBe(true)
  })

  it('不修改传入的站立瓶数组', () => {
    const standing = [0, 4, 7]
    const snapshot = standing.slice()
    resolveThrow(0, 0, standing)
    expect(standing).toEqual(snapshot)
  })
});

describe('保龄球 / 计分', () => {
  it('全中局 300 分', () => {
    const frames = Array.from({ length: 9 }, () => [10]).concat([[10, 10, 10]])
    expect(scoreGame(frames)).toBe(300)
  })

  it('全补中局 150 分', () => {
    const frames = Array.from({ length: 9 }, () => [5, 5]).concat([[5, 5, 5]])
    expect(scoreGame(frames)).toBe(150)
  })

  it('普通局按球数累加', () => {
    const frames = Array.from({ length: 10 }, () => [3, 4])
    expect(scoreGame(frames)).toBe(70)
  })

  it('未打完的局按已有球数计分', () => {
    expect(scoreGame([[10], [3, 4]])).toBe(24)
  })

  it('全中与补中判定', () => {
    expect(isStrike([10])).toBe(true)
    expect(isSpare([4, 6])).toBe(true)
    expect(isSpare([10, 0])).toBe(false)
  })
})