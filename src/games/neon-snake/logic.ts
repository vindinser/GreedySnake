// 霓虹 3D 贪吃蛇：棋盘规则纯逻辑，不碰 DOM / three.js

// 棋盘边长（格）
export const GRID = 15;

export type Dir = 'up' | 'down' | 'left' | 'right';

export interface Vec2 {
  x: number;
  z: number;
}

export interface StepResult {
  body: Vec2[];
  // 这一步是否吃到食物
  ate: boolean;
  // 这一步是否撞墙或撞到自己
  dead: boolean;
}

// 方向的增量：up 指向 -z
export function dirDelta(dir: Dir): Vec2 {
  if (dir === 'up') return { x: 0, z: -1 };
  if (dir === 'down') return { x: 0, z: 1 };
  if (dir === 'left') return { x: -1, z: 0 };
  return { x: 1, z: 0 };
}

// 两个方向是否正相反
export function isOpposite(a: Dir, b: Dir): boolean {
  const da = dirDelta(a);
  const db = dirDelta(b);
  return da.x + db.x === 0 && da.z + db.z === 0;
}

export function isInside(cell: Vec2): boolean {
  return cell.x >= 0 && cell.x < GRID && cell.z >= 0 && cell.z < GRID;
}

export function sameCell(a: Vec2, b: Vec2): boolean {
  return a.x === b.x && a.z === b.z;
}

// 初始蛇：三节横在棋盘中间，朝右
export function createBody(): Vec2[] {
  const center = Math.floor(GRID / 2);
  return [
    { x: center, z: center },
    { x: center - 1, z: center },
    { x: center - 2, z: center }
  ];
}

// 在空格里随机放一颗食物；棋盘满时返回 { x: -1, z: -1 }
export function spawnFood(body: Vec2[], random: () => number = Math.random): Vec2 {
  const occupied = new Set(body.map(cell => cell.x + ':' + cell.z));
  const free: Vec2[] = [];
  for (let x = 0; x < GRID; x++) {
    for (let z = 0; z < GRID; z++) {
      if (!occupied.has(x + ':' + z)) free.push({ x, z });
    }
  }
  if (free.length === 0) return { x: -1, z: -1 };
  return free[Math.floor(random() * free.length)];
}

// 走一步
export function stepSnake(body: Vec2[], dir: Dir, food: Vec2): StepResult {
  const delta = dirDelta(dir);
  const head: Vec2 = { x: body[0].x + delta.x, z: body[0].z + delta.z };

  if (!isInside(head)) {
    return { body, ate: false, dead: true };
  }

  const ate = sameCell(head, food);
  // 不吃食物时尾巴会让位，所以可以走进「当前尾巴」那一格
  const blocking = ate ? body : body.slice(0, -1);
  if (blocking.some(segment => sameCell(segment, head))) {
    return { body, ate: false, dead: true };
  }

  const next = [head].concat(body);
  if (!ate) next.pop();
  return { body: next, ate, dead: false };
}

// 每步间隔（秒）：吃得越多走得越快，有下限
export function stepInterval(score: number): number {
  return Math.max(0.09, 0.22 - Math.floor(score / 50) * 0.015);
}

// 加速：按住消耗能量，松开恢复；能量为空时必须松开才能恢复
export const BOOST_MAX = 100;
export const BOOST_DRAIN_PER_SEC = 38;
export const BOOST_RECHARGE_PER_SEC = 20;
export const BOOST_SPEED_MULTIPLIER = 1.8;

export interface BoostState {
  energy: number;
  active: boolean;
}

export function stepBoost(energy: number, held: boolean, dt: number): BoostState {
  if (held) {
    const next = Math.max(0, energy - BOOST_DRAIN_PER_SEC * dt);
    return { energy: next, active: next > 0 };
  }
  return {
    energy: Math.min(BOOST_MAX, energy + BOOST_RECHARGE_PER_SEC * dt),
    active: false
  };
}

export function boostedInterval(score: number, active: boolean): number {
  const base = stepInterval(score);
  return active ? Math.max(0.055, base / BOOST_SPEED_MULTIPLIER) : base;
}