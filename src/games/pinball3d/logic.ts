
// 弹珠台：重力 / 库边 / 挡板胶囊碰撞 / 凸柱弹射 / 漏球判定，纯逻辑不碰 DOM
// 桌面坐标系：x 左右（-HALF_X..HALF_X），y 上下（0 底部 ..TABLE_H 顶部），重力 -y

export const HALF_X = 0.36
export const TABLE_H = 1.05
export const BALL_R = 0.036
export const GRAVITY = -6.2
export const WALL_RESTITUTION = 0.72
export const BUMPER_R = 0.075
export const BUMPER_IMPULSE = 2.6
export const FLIPPER_LEN = 0.2
export const FLIPPER_THICK = 0.028
export const FLIPPER_REST = 0.62 // 静止角（弧度，向外下方）
export const FLIPPER_ACTIVE = -0.62 // 激活角（向上挥起）
export const FLIPPER_SPEED = 14 // 挡板角速度
export const FLIPPER_HIT_BOOST = 3.2 // 挡板挥击给球的额外速度
export const START_BALLS = 3
export const DRAIN_Y = -0.08

export interface PinballState {
  ballX: number
  ballY: number
  ballVX: number
  ballVY: number
  leftFlipper: number // 当前角度
  rightFlipper: number
  ballsLeft: number
  score: number
  over: boolean
}

// 三个凸柱（x, y, 已命中冷却）
export interface Bumper { x: number; y: number; cooldown: number }

export const BUMPERS: Bumper[] = [
  { x: 0, y: 0.74, cooldown: 0 },
  { x: -0.18, y: 0.56, cooldown: 0 },
  { x: 0.18, y: 0.56, cooldown: 0 }
]

export function createState(): PinballState {
  for (const bumper of BUMPERS) bumper.cooldown = 0
  return {
    ballX: 0.08,
    ballY: TABLE_H - 0.08,
    ballVX: 0.12,
    ballVY: 0,
    leftFlipper: FLIPPER_REST,
    rightFlipper: FLIPPER_REST,
    ballsLeft: START_BALLS,
    score: 0,
    over: false
  }
}

// 挡板枢轴（左右）
export function flipperPivot(side: "left" | "right"): { x: number; y: number } {
  return side === "left" ? { x: -0.22, y: 0.2 } : { x: 0.22, y: 0.2 }
}

// 挡板末端（角度 side: left 向右下为正，right 镜像）
export function flipperTip(state: PinballState, side: "left" | "right"): { x: number; y: number } {
  const pivot = flipperPivot(side)
  const angle = side === "left" ? state.leftFlipper : -state.rightFlipper
  return {
    x: pivot.x + Math.cos(angle) * FLIPPER_LEN,
    y: pivot.y + Math.sin(angle) * FLIPPER_LEN
  }
}

// 球心到线段最近点
function closestOnSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): { x: number; y: number } {
  const dx = bx - ax
  const dy = by - ay
  const lenSq = dx * dx + dy * dy
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq))
  return { x: ax + dx * t, y: ay + dy * t }
}

// 球 vs 挡板（胶囊）：推出 + 挡板表面速度加成
function collideFlipper(state: PinballState, side: "left" | "right", prevAngle: number): boolean {
  const pivot = flipperPivot(side)
  const tip = flipperTip(state, side)
  const closest = closestOnSegment(state.ballX, state.ballY, pivot.x, pivot.y, tip.x, tip.y)
  const dx = state.ballX - closest.x
  const dy = state.ballY - closest.y
  const dist = Math.sqrt(dx * dx + dy * dy)
  const minDist = BALL_R + FLIPPER_THICK
  if (dist >= minDist || dist === 0) return false

  // 推出
  const nx = dx / dist
  const ny = dy / dist
  const push = minDist - dist
  state.ballX += nx * push
  state.ballY += ny * push

  // 挡板表面速度：角速度 × 到碰撞点距离
  const angVel = (side === "left" ? state.leftFlipper : state.rightFlipper) - prevAngle
  const rVecX = closest.x - pivot.x
  const rVecY = closest.y - pivot.y
  const rLen = Math.sqrt(rVecX * rVecX + rVecY * rVecY) || 1
  // 切向速度（垂直于半径向量）
  const surfaceVX = -rVecY / rLen * angVel * rLen
  const surfaceVY = rVecX / rLen * angVel * rLen

  // 反射（相对速度叠加挡板表面速度）
  const rvx = state.ballVX - surfaceVX
  const rvy = state.ballVY - surfaceVY
  const velN = rvx * nx + rvy * ny
  if (velN < 0) {
    state.ballVX -= 2 * velN * nx
    state.ballVY -= 2 * velN * ny
    // 挡板挥击中额外上抛
    if (Math.abs(angVel) > 0.001) {
      state.ballVY += FLIPPER_HIT_BOOST * Math.sign(angVel)
      state.ballVX += surfaceVX * 0.6
    }
    return true
  }
  return false
}

// 库边碰撞
function collideWalls(state: PinballState): void {
  if (state.ballX < -HALF_X + BALL_R) {
    state.ballX = -HALF_X + BALL_R
    state.ballVX = Math.abs(state.ballVX) * WALL_RESTITUTION
  } else if (state.ballX > HALF_X - BALL_R) {
    state.ballX = HALF_X - BALL_R
    state.ballVX = -Math.abs(state.ballVX) * WALL_RESTITUTION
  }
  if (state.ballY > TABLE_H - BALL_R) {
    state.ballY = TABLE_H - BALL_R
    state.ballVY = -Math.abs(state.ballVY) * WALL_RESTITUTION
  }
}

// 凸柱弹射
function collideBumpers(state: PinballState, dt: number): void {
  for (const bumper of BUMPERS) {
    const dx = state.ballX - bumper.x
    const dy = state.ballY - bumper.y
    const dist = Math.sqrt(dx * dx + dy * dy)
    const minDist = BALL_R + BUMPER_R
    if (dist < minDist && dist > 0) {
      const nx = dx / dist
      const ny = dy / dist
      state.ballX = bumper.x + nx * minDist
      state.ballY = bumper.y + ny * minDist
      // 弹射：沿法线给冲量
      state.ballVX += nx * BUMPER_IMPULSE
      state.ballVY += ny * BUMPER_IMPULSE
      if (bumper.cooldown <= 0) {
        state.score += 100
        bumper.cooldown = 0.35
      }
    }
    if (bumper.cooldown > 0) bumper.cooldown -= dt
  }
}

// 推进一帧（原地更新）
export function stepTable(state: PinballState, dt: number, leftHeld: boolean, rightHeld: boolean): void {
  if (state.over) return

  const prevLeft = state.leftFlipper
  const prevRight = state.rightFlipper

  // 挡板角度向目标逼近
  const target = (held: boolean) => (held ? FLIPPER_ACTIVE : FLIPPER_REST)
  const move = (current: number, held: boolean) => {
    const t = target(held)
    const diff = t - current
    const step = FLIPPER_SPEED * dt
    if (Math.abs(diff) <= step) return t
    return current + Math.sign(diff) * step
  }
  state.leftFlipper = move(state.leftFlipper, leftHeld)
  state.rightFlipper = move(state.rightFlipper, rightHeld)

  // 重力 + 积分
  state.ballVY += GRAVITY * dt
  // 限速
  const speed = Math.sqrt(state.ballVX * state.ballVX + state.ballVY * state.ballVY)
  const MAX_SPEED = 5.5
  if (speed > MAX_SPEED) {
    state.ballVX *= MAX_SPEED / speed
    state.ballVY *= MAX_SPEED / speed
  }
  state.ballX += state.ballVX * dt
  state.ballY += state.ballVY * dt

  collideWalls(state)
  collideBumpers(state, dt)
  collideFlipper(state, "left", prevLeft)
  collideFlipper(state, "right", prevRight)

  // 漏球
  if (state.ballY < DRAIN_Y) {
    state.ballsLeft -= 1
    if (state.ballsLeft <= 0) {
      state.over = true
    } else {
      // 重新发球
      state.ballX = 0.08
      state.ballY = TABLE_H - 0.08
      state.ballVX = 0.12
      state.ballVY = 0
    }
  }
}

export function isBallsLeft(state: PinballState): boolean {
  return state.ballsLeft > 0 && !state.over
}
