// 隧道跑酷：管道钳制、圆-矩形碰撞、穿环判定与速度曲线纯逻辑
export const TUNNEL_RADIUS = 2.2
export const PLAYER_RADIUS = 0.28
export const BASE_SPEED = 12
export const MAX_SPEED = 30
export const BOOST_MULTIPLIER = 1.55
export const DASH_MULTIPLIER = 1.8
export const RING_RADIUS = 0.85
export const RING_SCORE = 100
export const MIN_GAP = 6
export const MAX_GAP = 14

export interface Point2 {
  x: number
  y: number
}

// 把玩家圆限制在管道内壁之内
export function clampToTunnel(x: number, y: number, radius = TUNNEL_RADIUS - PLAYER_RADIUS): Point2 {
  const distance = Math.hypot(x, y)
  if (distance <= radius) return { x, y }
  if (distance === 0) return { x: 0, y: 0 }
  const scale = radius / distance
  return { x: x * scale, y: y * scale }
}

export function speedAt(distance: number, boosting = false): number {
  const base = Math.min(MAX_SPEED, BASE_SPEED + Math.max(0, distance) * 0.02)
  return base * (boosting ? BOOST_MULTIPLIER : 1)
}

export function distanceDelta(speed: number, dt: number): number {
  return Math.max(0, speed) * Math.max(0, dt)
}

// 圆与轴对齐矩形是否相交
export function circleRectOverlap(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  halfW: number,
  halfH: number
): boolean {
  const closestX = Math.max(rx - halfW, Math.min(cx, rx + halfW))
  const closestY = Math.max(ry - halfH, Math.min(cy, ry + halfH))
  return Math.hypot(cx - closestX, cy - closestY) < radius
}

export function ringPassed(
  playerX: number,
  playerY: number,
  ringX: number,
  ringY: number,
  ringRadius = RING_RADIUS,
  playerRadius = PLAYER_RADIUS
): boolean {
  return Math.hypot(playerX - ringX, playerY - ringY) <= Math.max(0, ringRadius - playerRadius)
}

// 距离越远，障碍间距越短（有下限）
export function spawnGap(distance: number, random: () => number = Math.random): number {
  const min = Math.max(5, MIN_GAP - Math.max(0, distance) * 0.004)
  const max = Math.max(min + 1.5, MAX_GAP - Math.max(0, distance) * 0.008)
  const r = Math.max(0, Math.min(1, random()))
  return min + (max - min) * r
}