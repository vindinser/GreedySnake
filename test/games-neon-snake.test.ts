import { describe, it, expect } from 'vitest'
import {
  BOOST_DRAIN_PER_SEC,
  BOOST_MAX,
  BOOST_RECHARGE_PER_SEC,
  boostedInterval,
  createBody,
  dirDelta,
  GRID,
  isInside,
  isOpposite,
  sameCell,
  spawnFood,
  stepBoost,
  stepInterval,
  stepSnake,
  Vec2
} from '../src/games/neon-snake/logic'

// 可复现的伪随机数
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const FOOD: Vec2 = { x: 0, z: 0 };

describe('霓虹蛇 / 方向', () => {
  it('方向增量的方向正确', () => {
    expect(dirDelta('up')).toEqual({ x: 0, z: -1 });
    expect(dirDelta('down')).toEqual({ x: 0, z: 1 });
    expect(dirDelta('left')).toEqual({ x: -1, z: 0 });
    expect(dirDelta('right')).toEqual({ x: 1, z: 0 });
  });

  it('正相反的方向判定', () => {
    expect(isOpposite('up', 'down')).toBe(true);
    expect(isOpposite('left', 'right')).toBe(true);
    expect(isOpposite('up', 'left')).toBe(false);
    expect(isOpposite('up', 'up')).toBe(false);
  });
});

describe('霓虹蛇 / 棋盘', () => {
  it('边界判定', () => {
    expect(isInside({ x: 0, z: 0 })).toBe(true);
    expect(isInside({ x: GRID - 1, z: GRID - 1 })).toBe(true);
    expect(isInside({ x: -1, z: 0 })).toBe(false);
    expect(isInside({ x: 0, z: GRID })).toBe(false);
  });

  it('同格判定', () => {
    expect(sameCell({ x: 2, z: 3 }, { x: 2, z: 3 })).toBe(true);
    expect(sameCell({ x: 2, z: 3 }, { x: 3, z: 2 })).toBe(false);
  });

  it('初始蛇三节、横在中间', () => {
    const body = createBody();
    expect(body).toHaveLength(3);
    const center = Math.floor(GRID / 2);
    expect(body[0]).toEqual({ x: center, z: center });
    expect(body[1].x).toBe(center - 1);
    expect(body[2].x).toBe(center - 2);
  });
});

describe('霓虹蛇 / 食物', () => {
  it('不会落在蛇身上，且在棋盘内', () => {
    const body = createBody();
    const food = spawnFood(body, seeded(1));
    expect(isInside(food)).toBe(true);
    expect(body.some(seg => sameCell(seg, food))).toBe(false);
  });

  it('棋盘被占满时返回 -1', () => {
    const body: Vec2[] = [];
    for (let x = 0; x < GRID; x++) {
      for (let z = 0; z < GRID; z++) body.push({ x, z });
    }
    expect(spawnFood(body, seeded(2))).toEqual({ x: -1, z: -1 });
  });
});

describe('霓虹蛇 / 走一步', () => {
  it('正常前进：头往前走、尾巴收掉', () => {
    const body: Vec2[] = [{ x: 5, z: 5 }, { x: 4, z: 5 }, { x: 3, z: 5 }];
    const result = stepSnake(body, 'right', FOOD);
    expect(result.dead).toBe(false);
    expect(result.ate).toBe(false);
    expect(result.body).toHaveLength(3);
    expect(result.body[0]).toEqual({ x: 6, z: 5 });
    expect(result.body.some(seg => sameCell(seg, { x: 3, z: 5 }))).toBe(false);
  });

  it('吃到食物会变长', () => {
    const body: Vec2[] = [{ x: 5, z: 5 }, { x: 4, z: 5 }, { x: 3, z: 5 }];
    const result = stepSnake(body, 'right', { x: 6, z: 5 });
    expect(result.ate).toBe(true);
    expect(result.dead).toBe(false);
    expect(result.body).toHaveLength(4);
    expect(result.body[0]).toEqual({ x: 6, z: 5 });
  });

  it('撞墙就死', () => {
    const body: Vec2[] = [{ x: GRID - 1, z: 5 }, { x: GRID - 2, z: 5 }];
    expect(stepSnake(body, 'right', FOOD).dead).toBe(true);
  });

  it('四个方向撞墙都能判出来', () => {
    expect(stepSnake([{ x: 0, z: 0 }], 'left', FOOD).dead).toBe(true);
    expect(stepSnake([{ x: 0, z: 0 }], 'up', FOOD).dead).toBe(true);
    expect(stepSnake([{ x: GRID - 1, z: 0 }], 'right', FOOD).dead).toBe(true);
    expect(stepSnake([{ x: 0, z: GRID - 1 }], 'down', FOOD).dead).toBe(true);
  });

  it('撞到脖子就死', () => {
    const body: Vec2[] = [{ x: 5, z: 5 }, { x: 4, z: 5 }, { x: 3, z: 5 }];
    // 朝左走会撞进第二节
    expect(stepSnake(body, 'left', FOOD).dead).toBe(true);
  });

  it('可以走进当前尾巴所在格（尾巴会让位）', () => {
    // 绕成一圈：头 (2,2)，尾 (3,2)，朝右刚好走进尾巴那格
    const body: Vec2[] = [
      { x: 2, z: 2 }, { x: 2, z: 3 }, { x: 2, z: 4 },
      { x: 3, z: 4 }, { x: 3, z: 3 }, { x: 3, z: 2 }
    ];
    const result = stepSnake(body, 'right', FOOD);
    expect(result.dead).toBe(false);
    expect(result.body[0]).toEqual({ x: 3, z: 2 });
    expect(result.body).toHaveLength(6);
  });

  it('吃到食物时尾巴不让位，走进尾巴那格就会撞', () => {
    const body: Vec2[] = [
      { x: 2, z: 2 }, { x: 2, z: 3 }, { x: 2, z: 4 },
      { x: 3, z: 4 }, { x: 3, z: 3 }, { x: 3, z: 2 }
    ];
    // 食物正好放在尾巴那格
    const result = stepSnake(body, 'right', { x: 3, z: 2 });
    expect(result.dead).toBe(true);
  });

  it('不修改传入的蛇身数组', () => {
    const body: Vec2[] = [{ x: 5, z: 5 }, { x: 4, z: 5 }, { x: 3, z: 5 }];
    const snapshot = JSON.stringify(body);
    stepSnake(body, 'right', FOOD);
    expect(JSON.stringify(body)).toBe(snapshot);
  });
});

describe('霓虹蛇 / 速度', () => {
  it('分数越高步进越快', () => {
    expect(stepInterval(0)).toBeGreaterThan(stepInterval(100));
    expect(stepInterval(100)).toBeGreaterThan(stepInterval(300));
  });

  it('有速度下限', () => {
    expect(stepInterval(100000)).toBeCloseTo(0.09, 5);
  });
});

describe('霓虹蛇 / 加速', () => {
  it('按住按速率消耗能量', () => {
    const result = stepBoost(100, true, 0.5);
    expect(result.energy).toBeCloseTo(100 - BOOST_DRAIN_PER_SEC * 0.5, 5);
    expect(result.active).toBe(true);
  });

  it('松开按速率恢复能量', () => {
    const result = stepBoost(20, false, 0.5);
    expect(result.energy).toBeCloseTo(20 + BOOST_RECHARGE_PER_SEC * 0.5, 5);
    expect(result.active).toBe(false);
  });

  it('能量不会低于 0 或高于上限', () => {
    expect(stepBoost(1, true, 10).energy).toBe(0);
    expect(stepBoost(BOOST_MAX - 1, false, 10).energy).toBe(BOOST_MAX);
  });

  it('能量为空时加速失效', () => {
    expect(stepBoost(0, true, 0.1).active).toBe(false);
  });

  it('dt 为 0 时不改变状态', () => {
    expect(stepBoost(50, true, 0)).toEqual({ energy: 50, active: true });
    expect(stepBoost(50, false, 0)).toEqual({ energy: 50, active: false });
  });

  it('加速时步进间隔更短，但不低于加速下限', () => {
    expect(boostedInterval(0, true)).toBeLessThan(stepInterval(0));
    expect(boostedInterval(100000, true)).toBeCloseTo(0.055, 5);
    expect(boostedInterval(0, false)).toBe(stepInterval(0));
  });
});