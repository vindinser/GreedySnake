
// 射箭：弹道模拟 / 命中环评分 / 风偏纯逻辑，不碰 DOM

export const GRAVITY = -6.0
export const TARGET_Z = 8 // 箭靶距离（拉近）
export const TARGET_Y = 1.45 // 靶心高度（高于地面，避免下半被地面遮挡）
export const RING_RADII = [0.28, 0.56, 0.84, 1.12, 1.4] // 十环→一环
export const RING_SCORES = [100, 90, 80, 70, 60]
export const MAX_SPEED = 8
export const ARROW_START_X = 0
export const ARROW_START_Y = 0.8
export const MAX_WIND = 1.6

export interface Arrow {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
}

export interface Wind {
  x: number
}

export type Rng = () => number

// 随机风（-MAX_WIND..+MAX_WIND，作用于箭的 x 方向）
export function makeWind(rng: Rng): Wind {
  return { x: (rng() * 2 - 1) * MAX_WIND }
}

// 出箭：按瞄准方向与蓄力计算初速度
export const SHOOT_VZ = 6.5 // 水平速度，到达靶面约 1.2 秒

export function shoot(aimX: number, aimY: number, power: number): Arrow {
  const speed = power * MAX_SPEED
  const len = Math.sqrt(aimX * aimX + aimY * aimY) || 1
  return {
    x: ARROW_START_X,
    y: ARROW_START_Y,
    z: 0,
    vx: (aimX / len) * speed,
    vy: (aimY / len) * speed,
    vz: SHOOT_VZ
  }
}

// 推进一帧（重力 + 风），返回新箭（纯函数）
export function stepArrow(arrow: Arrow, dt: number, wind: Wind): Arrow {
  return {
    ...arrow,
    vy: arrow.vy + GRAVITY * dt,
    vx: arrow.vx + wind.x * dt,
    x: arrow.x + arrow.vx * dt,
    y: arrow.y + arrow.vy * dt,
    z: arrow.z + arrow.vz * dt
  }
}

// 命中评分：箭越过靶面深度时，距靶心距离决定环数
export function scoreHit(arrow: Arrow, lastArrow: Arrow): number | null {
  // 箭从靶前穿到靶后（z 越过 TARGET_Z），用该时刻的位置评分
  if (lastArrow.z < TARGET_Z && arrow.z >= TARGET_Z) {
    const dx = arrow.x
    const dy = arrow.y - TARGET_Y
    const dist = Math.sqrt(dx * dx + dy * dy)
    for (let i = 0; i < RING_RADII.length; i++) {
      if (dist <= RING_RADII[i]) return RING_SCORES[i]
    }
    return 0 // 脱靶
  }
  return null // 未穿过靶面
}

// 箭是否落地（y < 0）
export function isFallen(arrow: Arrow): boolean {
  return arrow.y < 0
}

// 瞄准方向归一化
export function normalizeAim(x: number, y: number): [number, number] {
  const len = Math.sqrt(x * x + y * y) || 1
  return [x / len, y / len]
}
