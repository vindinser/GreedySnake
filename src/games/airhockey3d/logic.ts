// 3D 空气曲棍球：桌面边界、球门、挡板钳制与碰撞反射纯逻辑
export const TABLE_HALF_W = 4
export const TABLE_HALF_L = 7
export const PUCK_RADIUS = 0.35
export const PADDLE_RADIUS = 0.55
export const GOAL_HALF_W = 1.25
export const MAX_PUCK_SPEED = 20
export const MIN_HIT_SPEED = 7
export const PADDLE_MIN_Z = 0.8
export const PADDLE_MAX_Z = TABLE_HALF_L - PADDLE_RADIUS

export type Side = 'top' | 'bottom'
export type Goal = 'top' | 'bottom' | null

export interface Puck {
  x: number
  z: number
  vx: number
  vz: number
}

export interface Vector {
  x: number
  z: number
}

export function clampPaddle(x: number, z: number, side: Side): Vector {
  const maxX = TABLE_HALF_W - PADDLE_RADIUS
  const clampedX = Math.max(-maxX, Math.min(maxX, x))
  const clampedZ = side === 'top'
    ? Math.max(-PADDLE_MAX_Z, Math.min(-PADDLE_MIN_Z, z))
    : Math.max(PADDLE_MIN_Z, Math.min(PADDLE_MAX_Z, z))
  return { x: clampedX, z: clampedZ }
}

export function reflect(vx: number, vz: number, nx: number, nz: number): Vector {
  const dot = vx * nx + vz * nz
  return { x: vx - 2 * dot * nx, z: vz - 2 * dot * nz }
}

export function puckSpeed(puck: Puck): number {
  return Math.hypot(puck.vx, puck.vz)
}

export function capSpeed(puck: Puck, max = MAX_PUCK_SPEED): Puck {
  const speed = puckSpeed(puck)
  if (speed <= max || speed === 0) return { ...puck }
  const scale = max / speed
  return { ...puck, vx: puck.vx * scale, vz: puck.vz * scale }
}

// 球心越过端线且落在门宽内即进球，返回得分方
export function isGoalAt(x: number, z: number): Goal {
  if (Math.abs(x) > GOAL_HALF_W) return null
  if (z < -TABLE_HALF_L) return 'bottom'
  if (z > TABLE_HALF_L) return 'top'
  return null
}

export function applyFriction(puck: Puck, dt: number, drag = 0.18): Puck {
  const factor = Math.exp(-drag * Math.max(0, dt))
  return { ...puck, vx: puck.vx * factor, vz: puck.vz * factor }
}

export function stepPuck(puck: Puck, dt: number): { puck: Puck; goal: Goal } {
  const next: Puck = {
    ...puck,
    x: puck.x + puck.vx * dt,
    z: puck.z + puck.vz * dt
  }

  const goal = isGoalAt(next.x, next.z)
  if (goal) return { puck: next, goal }

  const maxX = TABLE_HALF_W - PUCK_RADIUS
  const maxZ = TABLE_HALF_L - PUCK_RADIUS
  if (next.x < -maxX) { next.x = -maxX; next.vx = Math.abs(next.vx) }
  if (next.x > maxX) { next.x = maxX; next.vx = -Math.abs(next.vx) }
  if (next.z < -maxZ) { next.z = -maxZ; next.vz = Math.abs(next.vz) }
  if (next.z > maxZ) { next.z = maxZ; next.vz = -Math.abs(next.vz) }

  return { puck: capSpeed(next), goal: null }
}

// 挡板击球：沿法线反射相对速度，并叠加挡板自身速度
export function resolvePaddleHit(
  puck: Puck,
  paddleX: number,
  paddleZ: number,
  paddleVx = 0,
  paddleVz = 0
): Puck | null {
  const dx = puck.x - paddleX
  const dz = puck.z - paddleZ
  const distance = Math.hypot(dx, dz)
  const minDistance = PUCK_RADIUS + PADDLE_RADIUS
  if (distance >= minDistance) return null

  const nx = distance === 0 ? 0 : dx / distance
  const nz = distance === 0 ? (puck.z >= paddleZ ? 1 : -1) : dz / distance
  const pushed: Puck = {
    ...puck,
    x: paddleX + nx * (minDistance + 0.01),
    z: paddleZ + nz * (minDistance + 0.01)
  }

  const relativeX = puck.vx - paddleVx
  const relativeZ = puck.vz - paddleVz
  const dot = relativeX * nx + relativeZ * nz
  if (dot >= 0) return capSpeed(pushed)

  const reflected = reflect(relativeX, relativeZ, nx, nz)
  let vx = reflected.x + paddleVx * 0.6
  let vz = reflected.z + paddleVz * 0.6
  const outward = vx * nx + vz * nz
  if (outward < MIN_HIT_SPEED) {
    const boost = MIN_HIT_SPEED - outward
    vx += nx * boost
    vz += nz * boost
  }
  return capSpeed({ ...pushed, vx, vz })
}