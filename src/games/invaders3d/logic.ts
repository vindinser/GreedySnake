// 3D 太空侵略者：编队行进、子弹命中、护盾能量与波次难度纯逻辑
export const LANE_HALF = 7.2
export const PLAYER_Z = 6
export const PLAYER_RADIUS = 0.5
export const PLAYER_SPEED = 9
export const FORMATION_Z = -7
export const COL_SPACING = 1.9
export const ROW_SPACING = 1.5
export const ENEMY_RADIUS = 0.62
export const FORMATION_STEP = 0.6
export const BULLET_SPEED = 26
export const BULLET_RADIUS = 0.18
export const MAX_BULLETS = 24
export const FIRE_COOLDOWN = 0.2
export const ENEMY_BULLET_SPEED = 11
export const SHIELD_MAX = 100
export const SHIELD_DRAIN = 42
export const SHIELD_RECHARGE = 17
export const LOSE_Z = PLAYER_Z - 1.4
export const MAX_ROWS = 4
export const MAX_COLS = 7

export interface Formation {
  x: number
  z: number
  dir: number
}

export interface WaveConfig {
  rows: number
  cols: number
  speed: number
  fireInterval: number
}

export interface Bullet {
  x: number
  z: number
  vz: number
}

export interface Enemy {
  col: number
  row: number
}

export interface Target {
  x: number
  z: number
  radius?: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

// 波次难度：行列数、编队速度与敌方射击间隔都有上限
export function waveSpawn(wave: number): WaveConfig {
  const level = Math.max(1, Math.floor(wave))
  return {
    rows: Math.min(MAX_ROWS, 2 + Math.ceil(level / 2)),
    cols: Math.min(MAX_COLS, 4 + Math.floor(level / 2)),
    speed: Math.min(3.4, 1.5 + (level - 1) * 0.3),
    fireInterval: Math.max(0.65, 1.5 - (level - 1) * 0.12)
  }
}

export function formationHalfWidth(cols: number): number {
  return ((Math.max(1, cols) - 1) * COL_SPACING) / 2 + ENEMY_RADIUS
}

// 编队左右行进，碰到边界反弹并向玩家推进一格
export function enemyStep(formation: Formation, dt: number, speed: number, cols: number): { formation: Formation; bounced: boolean } {
  const limit = Math.max(0, LANE_HALF - formationHalfWidth(cols))
  const dir = formation.dir >= 0 ? 1 : -1
  const nextX = formation.x + Math.max(0, speed) * Math.max(0, dt) * dir
  if (Math.abs(nextX) <= limit) {
    return { formation: { x: nextX, z: formation.z, dir }, bounced: false }
  }
  return {
    formation: { x: clamp(nextX, -limit, limit), z: formation.z + FORMATION_STEP, dir: -dir },
    bounced: true
  }
}

// 剩余敌人越少，编队行进越快
export function formationSpeed(base: number, alive: number, total: number): number {
  if (total <= 0) return Math.max(0, base)
  const lost = clamp((total - Math.max(0, alive)) / total, 0, 1)
  return Math.max(0, base) * (1 + lost * 1.4)
}

export function enemyPosition(formation: Formation, cols: number, enemy: Enemy): { x: number; z: number } {
  return {
    x: formation.x + (enemy.col - (cols - 1) / 2) * COL_SPACING,
    z: formation.z - enemy.row * ROW_SPACING
  }
}

export function stepPlayer(x: number, dir: number, dt: number): number {
  const sign = clamp(dir, -1, 1)
  return clamp(x + sign * PLAYER_SPEED * Math.max(0, dt), -LANE_HALF, LANE_HALF)
}

export function stepBullet(bullet: Bullet, dt: number): Bullet {
  return { x: bullet.x, z: bullet.z + bullet.vz * Math.max(0, dt), vz: bullet.vz }
}

// 子弹与圆形目标是否相交；halfLength 用来补偿单帧内的纵向位移（扫掠近似）
export function bulletHits(bullet: Bullet, target: Target, halfLength = 0): boolean {
  const radius = target.radius === undefined ? ENEMY_RADIUS : target.radius
  const dx = bullet.x - target.x
  const dz = Math.max(0, Math.abs(bullet.z - target.z) - Math.max(0, halfLength))
  return Math.hypot(dx, dz) <= radius + BULLET_RADIUS
}

// 每颗子弹最多消耗一个目标，返回剩余的子弹与被命中的目标下标
export function resolveBulletHits(bullets: Bullet[], targets: Target[], halfLength = 0): { bullets: Bullet[]; hits: number[] } {
  const taken = new Set<number>()
  const remaining: Bullet[] = []
  const hits: number[] = []
  for (const bullet of bullets) {
    let hitIndex = -1
    for (let i = 0; i < targets.length; i++) {
      if (taken.has(i)) continue
      if (!bulletHits(bullet, targets[i], halfLength)) continue
      hitIndex = i
      break
    }
    if (hitIndex >= 0) {
      taken.add(hitIndex)
      hits.push(hitIndex)
      continue
    }
    remaining.push(bullet)
  }
  return { bullets: remaining, hits }
}

export function shieldRemaining(energy: number, dt: number, holding: boolean): number {
  const step = Math.max(0, dt)
  const current = clamp(energy, 0, SHIELD_MAX)
  if (holding && current > 0) return Math.max(0, current - SHIELD_DRAIN * step)
  if (!holding) return Math.min(SHIELD_MAX, current + SHIELD_RECHARGE * step)
  return current
}

export function shieldActive(energy: number, holding: boolean): boolean {
  return holding && energy > 0
}

export function isLose(positions: { z: number }[], limitZ = LOSE_Z): boolean {
  return positions.some(position => position.z >= limitZ)
}

export function enemyScore(row: number): number {
  return 10 + Math.max(0, MAX_ROWS - Math.max(0, row)) * 5
}

// 每个列取最靠前的敌人作为射手，再随机挑一列
export function pickShooter(alive: Enemy[], random: () => number = Math.random): Enemy | null {
  if (!alive.length) return null
  const front = new Map<number, Enemy>()
  for (const enemy of alive) {
    const current = front.get(enemy.col)
    if (!current || enemy.row < current.row) front.set(enemy.col, enemy)
  }
  const shooters = [...front.values()]
  const index = Math.min(shooters.length - 1, Math.floor(Math.max(0, Math.min(0.999999, random())) * shooters.length))
  return shooters[index]
}