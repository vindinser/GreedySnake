// 3D 保龄球：瓶位、球路、倒瓶连锁与十局计分纯逻辑
export const PIN_COUNT = 10
export const BALL_RADIUS = 0.24
export const PIN_RADIUS = 0.15
export const LANE_HALF_WIDTH = 2.1
export const PIN_DECK_Z = 17
export const PIN_ROW_GAP = 0.85
export const PIN_COL_GAP = 0.45
export const CHAIN_RADIUS = 1.0
export const MAX_POWER = 100
export const MIN_SPEED = 7
export const MAX_SPEED = 18
export const MIN_AIM = -2
export const MAX_AIM = 2

export interface PinPosition {
  x: number
  z: number
}

// 十个瓶：1 号在最前，按三角形向两侧展开
export const PIN_POSITIONS: PinPosition[] = [
  { x: 0, z: PIN_DECK_Z },
  { x: -PIN_COL_GAP, z: PIN_DECK_Z + PIN_ROW_GAP },
  { x: PIN_COL_GAP, z: PIN_DECK_Z + PIN_ROW_GAP },
  { x: -PIN_COL_GAP * 2, z: PIN_DECK_Z + PIN_ROW_GAP * 2 },
  { x: 0, z: PIN_DECK_Z + PIN_ROW_GAP * 2 },
  { x: PIN_COL_GAP * 2, z: PIN_DECK_Z + PIN_ROW_GAP * 2 },
  { x: -PIN_COL_GAP * 3, z: PIN_DECK_Z + PIN_ROW_GAP * 3 },
  { x: -PIN_COL_GAP, z: PIN_DECK_Z + PIN_ROW_GAP * 3 },
  { x: PIN_COL_GAP, z: PIN_DECK_Z + PIN_ROW_GAP * 3 },
  { x: PIN_COL_GAP * 3, z: PIN_DECK_Z + PIN_ROW_GAP * 3 }
]

export function clampAim(aim: number): number {
  return Math.max(MIN_AIM, Math.min(MAX_AIM, aim))
}

export function clampSpin(spin: number): number {
  return Math.max(-1, Math.min(1, spin))
}

export function chargeToSpeed(power: number): number {
  const p = Math.max(0, Math.min(MAX_POWER, power)) / MAX_POWER
  return MIN_SPEED + (MAX_SPEED - MIN_SPEED) * p
}

// 球在 z 处的横向位置：瞄准线 + 侧旋随距离平方偏移
export function ballXAt(z: number, aim: number, spin: number): number {
  const t = Math.max(0, Math.min(1, z / PIN_DECK_Z))
  return clampAim(aim) + clampSpin(spin) * 0.9 * t * t
}

export function directHits(aim: number, spin: number, standing: number[]): number[] {
  return standing.filter(index => {
    const pin = PIN_POSITIONS[index]
    const ballX = ballXAt(pin.z, aim, spin)
    return Math.abs(ballX - pin.x) <= BALL_RADIUS + PIN_RADIUS + 0.06
  })
}

// 直接命中的瓶会连锁撞倒相邻的瓶
export function resolveThrow(aim: number, spin: number, standing: number[]): number[] {
  const fallen = new Set<number>(directHits(aim, spin, standing))
  let changed = true
  while (changed) {
    changed = false
    for (const index of standing) {
      if (fallen.has(index)) continue
      const pin = PIN_POSITIONS[index]
      for (const hit of fallen) {
        const other = PIN_POSITIONS[hit]
        const distance = Math.hypot(pin.x - other.x, pin.z - other.z)
        if (distance <= CHAIN_RADIUS + 1e-9) {
          fallen.add(index)
          changed = true
          break
        }
      }
    }
  }
  return [...fallen].sort((a, b) => a - b)
}

export function isStrike(rolls: number[]): boolean {
  return rolls[0] === PIN_COUNT
}

export function isSpare(rolls: number[]): boolean {
  return rolls.length >= 2 && rolls[0] < PIN_COUNT && rolls[0] + rolls[1] === PIN_COUNT
}

// 标准十局计分：全中看后两球，补中看后一球，第十局直接累加
export function scoreGame(frames: number[][]): number {
  const rolls = frames.flat()
  let score = 0
  let index = 0
  for (let frame = 0; frame < 10; frame++) {
    if (rolls[index] === PIN_COUNT) {
      score += PIN_COUNT + (rolls[index + 1] ?? 0) + (rolls[index + 2] ?? 0)
      index += 1
    } else if ((rolls[index] ?? 0) + (rolls[index + 1] ?? 0) === PIN_COUNT && rolls[index] !== undefined) {
      score += PIN_COUNT + (rolls[index + 2] ?? 0)
      index += 2
    } else {
      score += (rolls[index] ?? 0) + (rolls[index + 1] ?? 0)
      index += 2
    }
  }
  return score
}