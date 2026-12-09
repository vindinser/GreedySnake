// 3D 堆堆塔：重叠、裁切、完美判定与摆动节奏纯逻辑
export const BLOCK_HEIGHT = 0.8
export const BLOCK_DEPTH = 2.2
export const BASE_WIDTH = 4
export const MIN_WIDTH = 0.3
export const PERFECT_TOLERANCE = 0.12
export const PERFECT_GROW = 0.12
export const MAX_WIDTH = 4.4
export const OSCILLATION_RANGE = 3.4
export const INITIAL_SPEED = 1.5
export const MAX_SPEED = 3.2

export interface Overlap {
  start: number
  end: number
  width: number
}

export interface DropResult {
  miss: boolean
  perfect: boolean
  keptX: number
  keptWidth: number
  delta: number
}

export function overlapOf(aX: number, aWidth: number, bX: number, bWidth: number): Overlap {
  const start = Math.max(aX - aWidth / 2, bX - bWidth / 2)
  const end = Math.min(aX + aWidth / 2, bX + bWidth / 2)
  return { start, end, width: Math.max(0, end - start) }
}

export function resolveDrop(activeX: number, activeWidth: number, baseX: number, baseWidth: number): DropResult {
  const overlap = overlapOf(activeX, activeWidth, baseX, baseWidth)
  const delta = Math.abs(activeX - baseX)
  if (overlap.width < MIN_WIDTH) {
    return { miss: true, perfect: false, keptX: activeX, keptWidth: 0, delta }
  }
  const perfect = delta <= PERFECT_TOLERANCE
  return {
    miss: false,
    perfect,
    keptX: perfect ? baseX : (overlap.start + overlap.end) / 2,
    keptWidth: perfect ? Math.min(MAX_WIDTH, activeWidth + PERFECT_GROW) : overlap.width,
    delta
  }
}

export function scoreFor(perfect: boolean, combo: number): number {
  return perfect ? 2 + Math.min(combo, 5) : 1
}

export function nextActiveX(time: number, speed: number, range = OSCILLATION_RANGE): number {
  return Math.sin(time * speed) * range
}

export function oscillationSpeed(height: number): number {
  return Math.min(MAX_SPEED, INITIAL_SPEED + Math.max(0, height - 1) * 0.05)
}