import { describe, it, expect } from 'vitest'
import {
  asteroidRadius,
  asteroidScore,
  asteroidSpeed,
  asteroidsForWave,
  circlesOverlap,
  createAsteroid,
  FIELD_HALF_X,
  FIELD_HALF_Z,
  Ship,
  SHIP_MAX_SPEED,
  shipForward,
  spawnAsteroids,
  splitAsteroid,
  stepAsteroid,
  stepShip,
  wrap
} from '../src/games/asteroids/logic'

// 可复现的伪随机数，避免用例受真实随机影响
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function makeShip(overrides: Partial<Ship> = {}): Ship {
  return { x: 0, z: 0, vx: 0, vz: 0, heading: 0, ...overrides };
}

describe('小行星 / 环形边界', () => {
  it('超出右边界从左边回来', () => {
    expect(wrap(FIELD_HALF_X + 5, FIELD_HALF_X)).toBeCloseTo(-FIELD_HALF_X + 5, 6);
  });

  it('超出左边界从右边回来', () => {
    expect(wrap(-FIELD_HALF_X - 7, FIELD_HALF_X)).toBeCloseTo(FIELD_HALF_X - 7, 6);
  });

  it('界内保持不变', () => {
    expect(wrap(42, FIELD_HALF_X)).toBe(42);
  });
});

describe('小行星 / 圆碰撞', () => {
  it('相交返回 true', () => {
    expect(circlesOverlap(0, 0, 5, 8, 0, 5)).toBe(true);
  });

  it('相离返回 false', () => {
    expect(circlesOverlap(0, 0, 5, 11, 0, 5)).toBe(false);
  });

  it('恰好相切算相交', () => {
    expect(circlesOverlap(0, 0, 5, 10, 0, 5)).toBe(true);
  });

  it('z 方向也参与判定', () => {
    expect(circlesOverlap(0, 0, 5, 0, 9, 5)).toBe(true);
    expect(circlesOverlap(0, 0, 5, 0, 12, 5)).toBe(false);
  });
});

describe('小行星 / 飞船运动', () => {
  it('朝向为 0 时前方是 +z', () => {
    const dir = shipForward(0);
    expect(dir.x).toBeCloseTo(0, 6);
    expect(dir.z).toBeCloseTo(1, 6);
  });

  it('转向会改变朝向', () => {
    const ship = makeShip();
    stepShip(ship, 1, false, 0.1);
    expect(ship.heading).toBeGreaterThan(0);
    stepShip(ship, -1, false, 0.2);
    expect(ship.heading).toBeLessThan(0.1 * 2.6 - 0.2 * 2.6 + 1e-6);
  });

  it('推进沿朝向前进', () => {
    const ship = makeShip({ heading: 0 });
    stepShip(ship, 0, true, 0.2);
    expect(ship.vz).toBeGreaterThan(0);
    expect(ship.z).toBeGreaterThan(0);
    expect(Math.abs(ship.vx)).toBeLessThan(1e-6);
  });

  it('不推进时会因阻力减速', () => {
    const ship = makeShip({ vx: 100, vz: 0 });
    stepShip(ship, 0, false, 0.5);
    expect(Math.hypot(ship.vx, ship.vz)).toBeLessThan(100);
  });

  it('速度有上限', () => {
    const ship = makeShip();
    for (let i = 0; i < 200; i++) stepShip(ship, 0, true, 0.05);
    expect(Math.hypot(ship.vx, ship.vz)).toBeLessThanOrEqual(SHIP_MAX_SPEED + 1e-6);
  });

  it('飞出场地会从对面出现', () => {
    const ship = makeShip({ x: FIELD_HALF_X - 1, vx: 200 });
    stepShip(ship, 0, false, 0.1);
    expect(ship.x).toBeLessThan(0);
  });
});

describe('小行星 / 陨石属性', () => {
  it('越小的陨石半径越小、速度越快、越值钱', () => {
    expect(asteroidRadius(3)).toBeGreaterThan(asteroidRadius(2));
    expect(asteroidRadius(2)).toBeGreaterThan(asteroidRadius(1));
    expect(asteroidSpeed(1)).toBeGreaterThan(asteroidSpeed(3));
    expect(asteroidScore(1)).toBeGreaterThan(asteroidScore(3));
  });

  it('创建时半径与档位一致', () => {
    const rock = createAsteroid(1, 2, 10, 20, 3, 4, seeded(1));
    expect(rock.radius).toBe(asteroidRadius(2));
    expect(rock.x).toBe(10);
    expect(rock.z).toBe(20);
  });

  it('陨石会自转并移动', () => {
    const rock = createAsteroid(1, 3, 0, 0, 10, 0, seeded(2));
    const startRx = rock.rx;
    stepAsteroid(rock, 0.5);
    expect(rock.x).toBeCloseTo(5, 6);
    expect(rock.rx).not.toBe(startRx);
  });

  it('陨石也会环绕边界', () => {
    // 从 z 正边界附近继续往 +z 飞，应当从 -z 一侧回来
    const rock = createAsteroid(1, 3, 0, FIELD_HALF_Z - 1, 0, 200, seeded(3));
    stepAsteroid(rock, 0.1);
    expect(rock.z).toBeLessThan(0);
  });
});

describe('小行星 / 分裂', () => {
  it('大的裂成两个中的', () => {
    const parent = createAsteroid(1, 3, 0, 0, 0, 0, seeded(4));
    const pieces = splitAsteroid(parent, 10, seeded(5));
    expect(pieces).toHaveLength(2);
    for (const piece of pieces) {
      expect(piece.size).toBe(2);
      expect(piece.radius).toBe(asteroidRadius(2));
      expect(piece.x).toBe(parent.x);
    }
  });

  it('中的裂成两个小的', () => {
    const parent = createAsteroid(1, 2, 0, 0, 0, 0, seeded(6));
    const pieces = splitAsteroid(parent, 10, seeded(7));
    expect(pieces).toHaveLength(2);
    for (const piece of pieces) expect(piece.size).toBe(1);
  });

  it('最小的不再分裂', () => {
    const parent = createAsteroid(1, 1, 0, 0, 0, 0, seeded(8));
    expect(splitAsteroid(parent, 10, seeded(9))).toHaveLength(0);
  });

  it('碎块 id 依次分配', () => {
    const parent = createAsteroid(1, 3, 0, 0, 0, 0, seeded(10));
    const pieces = splitAsteroid(parent, 20, seeded(11));
    expect(pieces.map(p => p.id)).toEqual([20, 21]);
  });

  it('碎块带上了父级速度的一半', () => {
    const parent = createAsteroid(1, 3, 0, 0, 100, 0, seeded(12));
    const pieces = splitAsteroid(parent, 10, seeded(13));
    // 至少有 x 方向上一半的动量，加上随机分量
    expect(Math.abs(pieces[0].vx)).toBeGreaterThan(0);
  });
});

describe('小行星 / 生成与关卡', () => {
  it('按数量生成，且都是大陨石', () => {
    const ship = { x: 0, z: 0 };
    const list = spawnAsteroids(5, 100, ship, seeded(14));
    expect(list).toHaveLength(5);
    for (const rock of list) expect(rock.size).toBe(3);
  });

  it('id 连续分配', () => {
    const list = spawnAsteroids(4, 7, { x: 0, z: 0 }, seeded(15));
    expect(list.map(r => r.id)).toEqual([7, 8, 9, 10]);
  });

  it('出生点离飞船足够远', () => {
    const ship = { x: 0, z: 0 };
    const list = spawnAsteroids(8, 1, ship, seeded(16));
    for (const rock of list) {
      expect(Math.hypot(rock.x - ship.x, rock.z - ship.z)).toBeGreaterThanOrEqual(50);
    }
  });

  it('陨石都在场地内', () => {
    const list = spawnAsteroids(10, 1, { x: 0, z: 0 }, seeded(17));
    for (const rock of list) {
      expect(Math.abs(rock.x)).toBeLessThanOrEqual(FIELD_HALF_X);
      expect(Math.abs(rock.z)).toBeLessThanOrEqual(FIELD_HALF_Z);
    }
  });

  it('每波陨石数递增并封顶', () => {
    expect(asteroidsForWave(2)).toBeGreaterThan(asteroidsForWave(1));
    expect(asteroidsForWave(50)).toBeLessThanOrEqual(14);
  });
});