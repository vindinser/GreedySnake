// 弹跳方块：蓄力、落点、平台生成与计分纯逻辑，不碰 DOM / three.js
export const MAX_POWER = 100
export const CHARGE_PER_SEC = 55
export const MIN_JUMP_DISTANCE = 2
export const MAX_JUMP_DISTANCE = 10
export const PERFECT_RADIUS = 0.85
export const PLATFORM_RADIUS = 1.7

export interface JumpArc {
  distance: number
  apex: number
}

export type LandingResult = 'perfect' | 'ok' | 'miss'

export function clampPower(power: number): number {
  return Math.max(0, Math.min(MAX_POWER, power))
}

export function chargeToJump(power: number): JumpArc {
  const p = clampPower(power) / MAX_POWER
  return {
    distance: MIN_JUMP_DISTANCE + (MAX_JUMP_DISTANCE - MIN_JUMP_DISTANCE) * p,
    apex: 2.5 + p * 4.5
  }
}

export function resolveLanding(distance: number, gap: number, radius = PLATFORM_RADIUS): LandingResult {
  const delta = Math.abs(distance - gap)
  if (delta <= PERFECT_RADIUS + 1e-9) return 'perfect'
  if (delta <= radius + 1e-9) return 'ok'
  return 'miss'
}

export function nextGap(combo: number, random: () => number = Math.random): number {
  const min = 4 + Math.min(combo, 10) * 0.12
  const max = Math.min(MAX_JUMP_DISTANCE - 0.3, 6.5 + combo * 0.18)
  const r = Math.max(0, Math.min(1, random()))
  return min + (max - min) * r
}

export function scoreFor(result: LandingResult, combo: number): { score: number; combo: number } {
  if (result === 'miss') return { score: 0, combo: 0 }
  if (result === 'perfect') {
    return { score: 2 + Math.min(combo, 5), combo: combo + 1 }
  }
  return { score: 1, combo: 0 }
}

export function isReachable(gap: number): boolean {
  return gap >= MIN_JUMP_DISTANCE && gap <= MAX_JUMP_DISTANCE
}
