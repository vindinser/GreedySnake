import { describe, it, expect } from 'vitest'
import {
  BASE_WIDTH,
  MAX_SPEED,
  MAX_WIDTH,
  MIN_WIDTH,
  OSCILLATION_RANGE,
  PERFECT_GROW,
  nextActiveX,
  oscillationSpeed,
  overlapOf,
  resolveDrop,
  scoreFor
} from '../src/games/tower3d/logic'

describe('堆堆塔 / 重叠', () => {
  it('完全重叠', () => {
    expect(overlapOf(0, 2, 0, 2)).toEqual({ start: -1, end: 1, width: 2 })
  })

  it('部分重叠只保留交集', () => {
    const overlap = overlapOf(0.8, 2, 0, 2)
    expect(overlap.start).toBeCloseTo(-0.2, 6)
    expect(overlap.end).toBeCloseTo(1, 6)
    expect(overlap.width).toBeCloseTo(1.2, 6)
  })

  it('完全错开时宽度为 0', () => {
    expect(overlapOf(3, 2, 0, 2).width).toBe(0)
  })
})

describe('堆堆塔 / 落块', () => {
  it('完美命中会吸附并增宽', () => {
    const result = resolveDrop(0, 2, 0, 2)
    expect(result.miss).toBe(false)
    expect(result.perfect).toBe(true)
    expect(result.keptX).toBe(0)
    expect(result.keptWidth).toBeCloseTo(2 + PERFECT_GROW, 6)
  })

  it('完美增宽有上限', () => {
    const result = resolveDrop(0, MAX_WIDTH, 0, MAX_WIDTH)
    expect(result.keptWidth).toBe(MAX_WIDTH)
  })

  it('偏心时保留重叠部分并重新居中', () => {
    const result = resolveDrop(0.8, 2, 0, 2)
    expect(result.perfect).toBe(false)
    expect(result.miss).toBe(false)
    expect(result.keptX).toBeCloseTo(0.4, 6)
    expect(result.keptWidth).toBeCloseTo(1.2, 6)
  })

  it('完全错开判定失误', () => {
    expect(resolveDrop(3, 2, 0, 2).miss).toBe(true)
  })

  it('重叠宽度低于下限也判定失误', () => {
    const result = resolveDrop(1.9, 0.4, 0, 2)
    expect(result.miss).toBe(true)
    expect(MIN_WIDTH).toBeGreaterThan(0)
  })
})

describe('堆堆塔 / 摆动与计分', () => {
  it('摆动始终在范围内', () => {
    for (let t = 0; t < 10; t += 0.1) {
      const x = nextActiveX(t, 2)
      expect(Math.abs(x)).toBeLessThanOrEqual(OSCILLATION_RANGE + 1e-9)
    }
  })

  it('高度越高摆动越快且有上限', () => {
    expect(oscillationSpeed(1)).toBeLessThan(oscillationSpeed(10))
    expect(oscillationSpeed(1000)).toBeCloseTo(MAX_SPEED, 6)
  })

  it('完美连击加分更高', () => {
    expect(scoreFor(false, 0)).toBe(1)
    expect(scoreFor(true, 0)).toBe(2)
    expect(scoreFor(true, 4)).toBe(6)
    expect(scoreFor(true, 100)).toBe(7)
  })

  it('基础宽度足以开始游戏', () => {
    expect(BASE_WIDTH).toBeGreaterThan(MIN_WIDTH)
  })
})