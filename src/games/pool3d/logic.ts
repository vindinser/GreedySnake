
// 台球：纯几何物理与规则，不碰 DOM
// 桌面坐标系：x 左右（-HALF_X..HALF_X），z 前后（-HALF_Z..HALF_Z），y 恒 0

export const TABLE_HALF_X = 0.56
export const TABLE_HALF_Z = 1.12
export const BALL_R = 0.05
export const POCKET_R = 0.1
export const FRICTION = 0.42 // 每秒速度衰减系数
export const STOP_SPEED = 0.02
export const CUSHION_RESTITUTION = 0.78
export const MAX_SHOT_SPEED = 3.4

// 6 个袋口：四角 + 上下中
export const POCKETS: { x: number; z: number }[] = [
  { x: -TABLE_HALF_X, z: -TABLE_HALF_Z },
  { x: TABLE_HALF_X, z: -TABLE_HALF_Z },
  { x: -TABLE_HALF_X, z: TABLE_HALF_Z },
  { x: TABLE_HALF_X, z: TABLE_HALF_Z },
  { x: 0, z: -TABLE_HALF_Z },
  { x: 0, z: TABLE_HALF_Z }
]

export interface Ball {
  id: number
  x: number
  z: number
  vx: number
  vz: number
  color: string
  pocketed: boolean
}

// 15 颗目标球三角阵 + 1 白球（id 0）
export function createBalls(): Ball[] {
  const colors = [
    '#f2c200', '#1f4fb5', '#d33a2c', '#6b3fa0', '#e07b12',
    '#1f7a3a', '#8a1f2b', '#1a1a1a', '#f2c200', '#1f4fb5',
    '#d33a2c', '#6b3fa0', '#e07b12', '#1f7a3a', '#8a1f2b'
  ]
  const balls: Ball[] = []
  balls.push({ id: 0, x: -0.36, z: 0, vx: 0, vz: 0, color: '#f4f6f8', pocketed: false })
  const dx = BALL_R * Math.sqrt(3)
  let id = 1
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i <= row; i++) {
      const z = (i - row / 2) * (BALL_R * 2)
      balls.push({ id, x: 0.1 + row * dx, z, vx: 0, vz: 0, color: colors[id - 1], pocketed: false })
      id++
    }
  }
  return balls
}

function collidePair(a: Ball, b: Ball): void {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const distSq = dx * dx + dz * dz
  const minDist = BALL_R * 2
  if (distSq >= minDist * minDist || distSq === 0) return
  const dist = Math.sqrt(distSq)
  const nx = dx / dist
  const nz = dz / dist
  // 分离重叠
  const overlap = (minDist - dist) / 2
  a.x -= nx * overlap
  a.z -= nz * overlap
  b.x += nx * overlap
  b.z += nz * overlap
  // 等质量弹性碰撞：交换法向速度分量
  const rvx = b.vx - a.vx
  const rvz = b.vz - a.vz
  const velN = rvx * nx + rvz * nz
  if (velN < 0) {
    a.vx += velN * nx
    a.vz += velN * nz
    b.vx -= velN * nx
    b.vz -= velN * nz
  }
}

function pocketCheck(ball: Ball): void {
  if (ball.pocketed) return
  for (const pocket of POCKETS) {
    const dx = ball.x - pocket.x
    const dz = ball.z - pocket.z
    if (dx * dx + dz * dz < POCKET_R * POCKET_R) {
      ball.pocketed = true
      ball.vx = 0
      ball.vz = 0
      return
    }
  }
}

export function isPocketed(ball: Ball): boolean {
  return ball.pocketed
}

// 推进一步（原地更新；dt 秒）
// 库边附近是袋口：不做反弹，让球滚进去
const MOUTH = 0.16

function nearPocketMouth(ball: Ball): boolean {
  for (const pocket of POCKETS) {
    const dx = ball.x - pocket.x
    const dz = ball.z - pocket.z
    if (dx * dx + dz * dz < MOUTH * MOUTH) return true
  }
  return false
}

function clampCushion(ball: Ball): void {
  if (nearPocketMouth(ball)) return
  if (ball.x < -TABLE_HALF_X + BALL_R) {
    ball.x = -TABLE_HALF_X + BALL_R
    ball.vx = Math.abs(ball.vx) * CUSHION_RESTITUTION
  } else if (ball.x > TABLE_HALF_X - BALL_R) {
    ball.x = TABLE_HALF_X - BALL_R
    ball.vx = -Math.abs(ball.vx) * CUSHION_RESTITUTION
  }
  if (ball.z < -TABLE_HALF_Z + BALL_R) {
    ball.z = -TABLE_HALF_Z + BALL_R
    ball.vz = Math.abs(ball.vz) * CUSHION_RESTITUTION
  } else if (ball.z > TABLE_HALF_Z - BALL_R) {
    ball.z = TABLE_HALF_Z - BALL_R
    ball.vz = -Math.abs(ball.vz) * CUSHION_RESTITUTION
  }
}

export function stepTable(balls: Ball[], dt: number): void {
  for (const ball of balls) {
    if (ball.pocketed) continue
    ball.x += ball.vx * dt
    ball.z += ball.vz * dt
    pocketCheck(ball)
  }
  for (const ball of balls) {
    if (ball.pocketed) continue
    clampCushion(ball)
  }
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      collidePair(balls[i], balls[j])
    }
  }
  // 摩擦与静止阈值
  for (const ball of balls) {
    if (ball.pocketed) continue
    const damp = Math.max(0, 1 - FRICTION * dt)
    ball.vx *= damp
    ball.vz *= damp
    if (Math.abs(ball.vx) < STOP_SPEED && Math.abs(ball.vz) < STOP_SPEED) {
      ball.vx = 0
      ball.vz = 0
    }
  }
}

export function isSettled(balls: Ball[]): boolean {
  return balls.every((b) => b.pocketed || (b.vx === 0 && b.vz === 0))
}

// 蓄力 0..1 → 出杆速度
export function shotSpeed(power: number): number {
  const p = Math.max(0, Math.min(1, power))
  return p * MAX_SHOT_SPEED
}

// 白球出袋：重置回开球点
export function respawnCue(balls: Ball[]): void {
  const cue = balls[0]
  cue.x = -0.36
  cue.z = 0
  cue.vx = 0
  cue.vz = 0
  cue.pocketed = false
}

export function pocketedCount(balls: Ball[]): number {
  return balls.filter((b) => b.id !== 0 && b.pocketed).length
}

// 击球（纯函数）：返回新数组
export function shoot(balls: Ball[], power: number, dirX: number, dirZ: number): Ball[] {
  const cue = balls[0]
  const speed = shotSpeed(power)
  const len = Math.sqrt(dirX * dirX + dirZ * dirZ) || 1
  const next = balls.map((b) => ({ ...b }))
  next[0].vx = (dirX / len) * speed
  next[0].vz = (dirZ / len) * speed
  return next
}
