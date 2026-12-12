import { describe, it, expect } from 'vitest'
import {
  BULLET_SPEED,
  ENEMY_BULLET_SPEED,
  FORMATION_STEP,
  LANE_HALF,
  MAX_COLS,
  MAX_ROWS,
  PLAYER_Z,
  SHIELD_MAX,
  bulletHits,
  enemyPosition,
  enemyScore,
  enemyStep,
  formationHalfWidth,
  formationSpeed,
  isLose,
  pickShooter,
  resolveBulletHits,
  shieldActive,
  shieldRemaining,
  stepBullet,
  stepPlayer,
  waveSpawn
} from '../src/games/invaders3d/logic'

describe('太空侵略者 / 波次', () => {
  it('行列数与难度都有上限', () => {
    const first = waveSpawn(1)
    expect(first.rows).toBeGreaterThanOrEqual(2)
    expect(first.cols).toBeGreaterThanOrEqual(4)
    const late = waveSpawn(30)
    expect(late.rows).toBe(MAX_ROWS)
    expect(late.cols).toBe(MAX_COLS)
    expect(late.speed).toBeLessThanOrEqual(3.4)
    expect(late.fireInterval).toBeGreaterThanOrEqual(0.65)
    expect(late.speed).toBeGreaterThan(first.speed)
  })
})

describe('太空侵略者 / 编队行进', () => {
  it('未触边时只左右平移', () => {
    const start = { x: 0, z: -7, dir: 1 }
    const result = enemyStep(start, 0.5, 2, 4)
    expect(result.bounced).toBe(false)
    expect(result.formation.x).toBeCloseTo(1, 6)
    expect(result.formation.z).toBe(-7)
    expect(result.formation.dir).toBe(1)
  })

  it('触边会反弹并向玩家推进', () => {
    const limit = LANE_HALF - formationHalfWidth(4)
    const start = { x: limit - 0.01, z: -7, dir: 1 }
    const result = enemyStep(start, 0.5, 3, 4)
    expect(result.bounced).toBe(true)
    expect(result.formation.dir).toBe(-1)
    expect(result.formation.z).toBeCloseTo(-7 + FORMATION_STEP, 6)
    expect(result.formation.x).toBeLessThanOrEqual(limit + 1e-9)
  })

  it('剩余敌人越少编队越快', () => {
    const full = formationSpeed(2, 8, 8)
    const half = formationSpeed(2, 4, 8)
    const last = formationSpeed(2, 1, 8)
    expect(full).toBeCloseTo(2, 6)
    expect(half).toBeGreaterThan(full)
    expect(last).toBeGreaterThan(half)
  })

  it('行列位置按列间距与行纵深展开', () => {
    const formation = { x: 1, z: -6, dir: 1 }
    const front = enemyPosition(formation, 5, { col: 2, row: 0 })
    expect(front.x).toBeCloseTo(1, 6)
    expect(front.z).toBeCloseTo(-6, 6)
    const behind = enemyPosition(formation, 5, { col: 3, row: 2 })
    expect(behind.x).toBeGreaterThan(front.x)
    expect(behind.z).toBeLessThan(front.z)
  })
})

describe('太空侵略者 / 移动与子弹', () => {
  it('玩家被限制在轨道内', () => {
    expect(stepPlayer(0, 1, 0.1)).toBeCloseTo(0.9, 6)
    expect(stepPlayer(0, -1, 0.1)).toBeCloseTo(-0.9, 6)
    expect(stepPlayer(LANE_HALF - 0.1, 1, 1)).toBe(LANE_HALF)
    expect(stepPlayer(2, 0, 0.5)).toBe(2)
  })

  it('dt=0 不改变位置', () => {
    expect(stepPlayer(1.5, 1, 0)).toBe(1.5)
    const bullet = { x: 0, z: PLAYER_Z, vz: -BULLET_SPEED }
    expect(stepBullet(bullet, 0)).toEqual(bullet)
  })

  it('子弹按速度推进', () => {
    const moved = stepBullet({ x: 0, z: PLAYER_Z, vz: -BULLET_SPEED }, 0.1)
    expect(moved.z).toBeCloseTo(PLAYER_Z - BULLET_SPEED * 0.1, 6)
    expect(moved.x).toBe(0)
  })

  it('子弹命中圆形目标', () => {
    expect(bulletHits({ x: 0, z: 0, vz: 0 }, { x: 0.2, z: 0 })).toBe(true)
    expect(bulletHits({ x: 3, z: 0, vz: 0 }, { x: 0, z: 0 })).toBe(false)
    expect(bulletHits({ x: 0, z: 0, vz: 0 }, { x: 0, z: 3, radius: 1 }, 2)).toBe(true)
  })

  it('同一目标只被一颗子弹消耗', () => {
    const bullets = [
      { x: 0, z: 0, vz: 0 },
      { x: 0, z: 0, vz: 0 },
      { x: 5, z: 0, vz: 0 }
    ]
    const result = resolveBulletHits(bullets, [{ x: 0, z: 0 }])
    expect(result.hits).toEqual([0])
    expect(result.bullets).toHaveLength(2)
    expect(result.bullets[0].x).toBe(0)
  })

  it('一帧内两颗子弹可以打掉两个目标', () => {
    const bullets = [
      { x: 0, z: 0, vz: 0 },
      { x: 4, z: 0, vz: 0 }
    ]
    const result = resolveBulletHits(bullets, [{ x: 0, z: 0 }, { x: 4, z: 0 }])
    expect(result.hits.sort()).toEqual([0, 1])
    expect(result.bullets).toHaveLength(0)
    expect(ENEMY_BULLET_SPEED).toBeGreaterThan(0)
  })
})

describe('太空侵略者 / 护盾', () => {
  it('按住消耗、松开恢复', () => {
    const drained = shieldRemaining(SHIELD_MAX, 1, true)
    expect(drained).toBeLessThan(SHIELD_MAX)
    expect(drained).toBeGreaterThanOrEqual(0)
    expect(shieldRemaining(50, 1, false)).toBeGreaterThan(50)
    expect(shieldRemaining(SHIELD_MAX, 1, false)).toBe(SHIELD_MAX)
  })

  it('耗尽后不松手不会恢复', () => {
    expect(shieldRemaining(0, 1, true)).toBe(0)
    expect(shieldActive(0, true)).toBe(false)
    expect(shieldActive(1, true)).toBe(true)
    expect(shieldActive(100, false)).toBe(false)
  })
})

describe('太空侵略者 / 结算', () => {
  it('编队越线判负', () => {
    expect(isLose([{ z: -3 }, { z: 4.7 }])).toBe(true)
    expect(isLose([{ z: -3 }, { z: 0 }])).toBe(false)
    expect(isLose([])).toBe(false)
  })

  it('前排敌人分数更高', () => {
    expect(enemyScore(0)).toBeGreaterThan(enemyScore(3))
  })

  it('射手取每列最靠前的敌人', () => {
    const alive = [
      { col: 0, row: 2 },
      { col: 0, row: 1 },
      { col: 2, row: 0 }
    ]
    const shooter = pickShooter(alive, () => 0)
    expect(shooter).toEqual({ col: 0, row: 1 })
    expect(pickShooter([], () => 0)).toBeNull()
  })
})