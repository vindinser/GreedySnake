import { describe, it, expect } from 'vitest'
import {
  MAX_JUMP_DISTANCE,
  MAX_POWER,
  MIN_JUMP_DISTANCE,
  PERFECT_RADIUS,
  PLATFORM_RADIUS,
  chargeToJump,
  clampPower,
  isReachable,
  nextGap,
  resolveLanding,
  scoreFor
} from '../src/games/jump/logic'

function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

describe('弹跳方块 / 蓄力', () => {
  it('蓄力被限制在 0 到上限', () => {
    expect(clampPower(-10)).toBe(0)
    expect(clampPower(50)).toBe(50)
    expect(clampPower(200)).toBe(MAX_POWER)
  })

  it('蓄力越大跳得越远、越高', () => {
    const low = chargeToJump(0)
    const mid = chargeToJump(50)
    const high = chargeToJump(100)
    expect(low.distance).toBe(MIN_JUMP_DISTANCE)
    expect(high.distance).toBe(MAX_JUMP_DISTANCE)
    expect(mid.distance).toBeGreaterThan(low.distance)
    expect(high.apex).toBeGreaterThan(mid.apex)
  })
});

describe('弹跳方块 / 落点', () => {
  it('落在中心判定 perfect', () => {
    expect(resolveLanding(6, 6)).toBe('perfect')
    expect(resolveLanding(6 + PERFECT_RADIUS, 6)).toBe('perfect')
  });

  it('落在平台边缘判定 ok', () => {
    expect(resolveLanding(6 + PERFECT_RADIUS + 0.1, 6)).toBe('ok')
    expect(resolveLanding(6 + PLATFORM_RADIUS, 6)).toBe('ok')
  });

  it('超出平台判定 miss', () => {
    expect(resolveLanding(6 + PLATFORM_RADIUS + 0.1, 6)).toBe('miss')
    expect(resolveLanding(0, 6)).toBe('miss')
  });
});

describe('弹跳方块 / 平台生成', () => {
  it('平台间距始终可达', () => {
    for (let combo = 0; combo < 30; combo++) {
      const gap = nextGap(combo, seeded(combo + 1))
      expect(isReachable(gap)).toBe(true)
      expect(gap).toBeLessThanOrEqual(MAX_JUMP_DISTANCE)
    }
  });

  it('相同随机序列生成相同间距', () => {
    expect(nextGap(3, seeded(7))).toBe(nextGap(3, seeded(7)))
  });

  it('连击越高间距上限越高', () => {
    const low = nextGap(0, () => 1)
    const high = nextGap(10, () => 1)
    expect(high).toBeGreaterThan(low)
  });
});

describe('弹跳方块 / 计分', () => {
  it('完美落点加分并累积连击', () => {
    expect(scoreFor('perfect', 0)).toEqual({ score: 2, combo: 1 })
    expect(scoreFor('perfect', 3)).toEqual({ score: 5, combo: 4 })
  });

  it('普通落点得 1 分并清空连击', () => {
    expect(scoreFor('ok', 4)).toEqual({ score: 1, combo: 0 })
  });

  it('失误不得分并清空连击', () => {
    expect(scoreFor('miss', 4)).toEqual({ score: 0, combo: 0 })
  });
});
