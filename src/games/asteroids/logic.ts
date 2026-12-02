// 小行星：飞船运动、陨石分裂与碰撞判定的纯逻辑，不碰 DOM / three.js

// 场地半宽 / 半深（x / z 平面）
export const FIELD_HALF_X = 120;
export const FIELD_HALF_Z = 90;

// 飞船
export const SHIP_RADIUS = 6;
export const SHIP_TURN_SPEED = 2.6;
export const SHIP_THRUST = 260;
export const SHIP_DRAG = 0.55;
export const SHIP_MAX_SPEED = 170;

// 子弹
export const BULLET_RADIUS = 2;
export const BULLET_SPEED = 340;
export const BULLET_LIFE = 0.9;
export const MAX_BULLETS = 6;

// 陨石分三档：大 → 中 → 小
export type AsteroidSize = 3 | 2 | 1;

export interface Vec2 {
  x: number;
  z: number;
}

export interface Ship extends Vec2 {
  vx: number;
  vz: number;
  // 朝向（弧度），0 表示朝 +z
  heading: number;
}

export interface Asteroid extends Vec2 {
  id: number;
  vx: number;
  vz: number;
  size: AsteroidSize;
  radius: number;
  // 自转角度与角速度
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
}

// 越大越慢、越值钱
export function asteroidRadius(size: AsteroidSize): number {
  return size === 3 ? 18 : size === 2 ? 11 : 6;
}

export function asteroidSpeed(size: AsteroidSize): number {
  return size === 3 ? 26 : size === 2 ? 42 : 62;
}

export function asteroidScore(size: AsteroidSize): number {
  return size === 3 ? 20 : size === 2 ? 50 : 100;
}

// 环形边界：走出场地就从对面回来
export function wrap(value: number, half: number): number {
  const span = half * 2;
  let v = value;
  if (v > half) v -= span;
  else if (v < -half) v += span;
  return v;
}

// 圆与圆是否相交
export function circlesOverlap(
  ax: number, az: number, ar: number,
  bx: number, bz: number, br: number
): boolean {
  const dx = ax - bx;
  const dz = az - bz;
  const sum = ar + br;
  return dx * dx + dz * dz <= sum * sum;
}

// 飞船朝向的单位向量
export function shipForward(heading: number): Vec2 {
  return { x: Math.sin(heading), z: Math.cos(heading) };
}

// 飞船一帧的运动（原地修改）
export function stepShip(ship: Ship, turn: number, thrust: boolean, dt: number): void {
  ship.heading += turn * SHIP_TURN_SPEED * dt;

  if (thrust) {
    const dir = shipForward(ship.heading);
    ship.vx += dir.x * SHIP_THRUST * dt;
    ship.vz += dir.z * SHIP_THRUST * dt;
  }

  // 指数阻力，帧率无关
  const drag = Math.pow(SHIP_DRAG, dt);
  ship.vx *= drag;
  ship.vz *= drag;

  const speed = Math.hypot(ship.vx, ship.vz);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vz = (ship.vz / speed) * SHIP_MAX_SPEED;
  }

  ship.x = wrap(ship.x + ship.vx * dt, FIELD_HALF_X);
  ship.z = wrap(ship.z + ship.vz * dt, FIELD_HALF_Z);
}

// 陨石一帧的运动（原地修改）
export function stepAsteroid(a: Asteroid, dt: number): void {
  a.x = wrap(a.x + a.vx * dt, FIELD_HALF_X);
  a.z = wrap(a.z + a.vz * dt, FIELD_HALF_Z);
  a.rx += a.sx * dt;
  a.ry += a.sy * dt;
  a.rz += a.sz * dt;
}

// 随机朝向的角速度
function randomSpin(random: () => number): { sx: number; sy: number; sz: number } {
  const range = 1.6;
  return {
    sx: (random() * 2 - 1) * range,
    sy: (random() * 2 - 1) * range,
    sz: (random() * 2 - 1) * range
  };
}

// 创建一颗陨石
export function createAsteroid(
  id: number,
  size: AsteroidSize,
  x: number,
  z: number,
  vx: number,
  vz: number,
  random: () => number = Math.random
): Asteroid {
  const spin = randomSpin(random);
  return {
    id,
    x,
    z,
    vx,
    vz,
    size,
    radius: asteroidRadius(size),
    rx: random() * Math.PI * 2,
    ry: random() * Math.PI * 2,
    rz: random() * Math.PI * 2,
    sx: spin.sx,
    sy: spin.sy,
    sz: spin.sz
  };
}

// 在场地里随机取一个离飞船足够远的点
export function randomPositionAwayFrom(
  ship: Vec2,
  minDistance: number,
  random: () => number = Math.random
): Vec2 {
  for (let i = 0; i < 60; i++) {
    const x = (random() * 2 - 1) * FIELD_HALF_X;
    const z = (random() * 2 - 1) * FIELD_HALF_Z;
    if (Math.hypot(x - ship.x, z - ship.z) >= minDistance) return { x, z };
  }
  // 兜底：放到飞船的对角
  return { x: -ship.x, z: -ship.z };
}

// 生成一批陨石，避开飞船周围
export function spawnAsteroids(
  count: number,
  startId: number,
  ship: Vec2,
  random: () => number = Math.random
): Asteroid[] {
  const list: Asteroid[] = [];
  for (let i = 0; i < count; i++) {
    const size: AsteroidSize = 3;
    const pos = randomPositionAwayFrom(ship, 55, random);
    const dir = random() * Math.PI * 2;
    const speed = asteroidSpeed(size) * (0.7 + random() * 0.6);
    list.push(createAsteroid(
      startId + i,
      size,
      pos.x,
      pos.z,
      Math.sin(dir) * speed,
      Math.cos(dir) * speed,
      random
    ));
  }
  return list;
}

// 击碎陨石：大 → 中 → 小，最小的不再分裂
export function splitAsteroid(
  parent: Asteroid,
  nextId: number,
  random: () => number = Math.random
): Asteroid[] {
  if (parent.size === 1) return [];

  const childSize = (parent.size - 1) as AsteroidSize;
  const speed = asteroidSpeed(childSize);
  const pieces: Asteroid[] = [];

  for (let i = 0; i < 2; i++) {
    const angle = random() * Math.PI * 2;
    pieces.push(createAsteroid(
      nextId + i,
      childSize,
      parent.x,
      parent.z,
      parent.vx * 0.5 + Math.sin(angle) * speed,
      parent.vz * 0.5 + Math.cos(angle) * speed,
      random
    ));
  }
  return pieces;
}

// 下一关的陨石数量
export function asteroidsForWave(wave: number): number {
  return Math.min(4 + wave * 2, 14);
}