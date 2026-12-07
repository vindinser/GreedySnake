// 立体魔方：54 贴纸状态与 12 个基本转动，纯逻辑，不碰 DOM / three.js
export type Face = 'U' | 'R' | 'F' | 'D' | 'L' | 'B'
export type Move = Face | `${Face}'`
export type Axis = 'x' | 'y' | 'z'

export const FACES: Face[] = ['U', 'R', 'F', 'D', 'L', 'B']
export const FACE_COLORS: Record<Face, number> = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 }
export const SOLVED_STATE: number[] = FACES.flatMap(face => Array(9).fill(FACE_COLORS[face]))

export interface MoveConfig {
  axis: Axis
  layer: number
  angle: number
}

// 每个面的转动轴、所在层与顺时针角度
export const MOVE_CONFIG: Record<Face, MoveConfig> = {
  U: { axis: 'y', layer: 1, angle: -Math.PI / 2 },
  D: { axis: 'y', layer: -1, angle: Math.PI / 2 },
  R: { axis: 'x', layer: 1, angle: -Math.PI / 2 },
  L: { axis: 'x', layer: -1, angle: Math.PI / 2 },
  F: { axis: 'z', layer: 1, angle: -Math.PI / 2 },
  B: { axis: 'z', layer: -1, angle: Math.PI / 2 }
}

interface StickerGeom {
  pos: [number, number, number]
  normal: [number, number, number]
}

function faceStickers(face: Face): StickerGeom[] {
  const result: StickerGeom[] = []
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      let pos: [number, number, number]
      let normal: [number, number, number]
      if (face === 'U') {
        pos = [col - 1, 1, row - 1]
        normal = [0, 1, 0]
      } else if (face === 'D') {
        pos = [col - 1, -1, 1 - row]
        normal = [0, -1, 0]
      } else if (face === 'F') {
        pos = [col - 1, 1 - row, 1]
        normal = [0, 0, 1]
      } else if (face === 'B') {
        pos = [1 - col, 1 - row, -1]
        normal = [0, 0, -1]
      } else if (face === 'R') {
        pos = [1, 1 - row, 1 - col]
        normal = [1, 0, 0]
      } else {
        pos = [-1, 1 - row, col - 1]
        normal = [-1, 0, 0]
      }
      result.push({ pos, normal })
    }
  }
  return result
}

export const STICKERS: StickerGeom[] = FACES.flatMap(faceStickers)

function keyOf(pos: [number, number, number], normal: [number, number, number]): string {
  return pos.join(',') + '|' + normal.join(',')
}

const INDEX_BY_GEOM = new Map<string, number>()
STICKERS.forEach((sticker, index) => INDEX_BY_GEOM.set(keyOf(sticker.pos, sticker.normal), index))

function axisIndex(axis: Axis): 0 | 1 | 2 {
  return axis === 'x' ? 0 : axis === 'y' ? 1 : 2
}

function rotateVector(vector: [number, number, number], axis: Axis, angle: number): [number, number, number] {
  const [x, y, z] = vector
  const cos = Math.round(Math.cos(angle))
  const sin = Math.round(Math.sin(angle))
  if (axis === 'x') return [x, y * cos - z * sin, y * sin + z * cos]
  if (axis === 'y') return [x * cos + z * sin, y, -x * sin + z * cos]
  return [x * cos - y * sin, x * sin + y * cos, z]
}

function buildPermutation(face: Face, prime: boolean): number[] {
  const config = MOVE_CONFIG[face]
  const index = axisIndex(config.axis)
  const angle = prime ? -config.angle : config.angle
  const permutation = Array.from({ length: 54 }, (_, i) => i)

  STICKERS.forEach((sticker, from) => {
    if (sticker.pos[index] !== config.layer) return
    const nextPos = rotateVector(sticker.pos, config.axis, angle)
    const nextNormal = rotateVector(sticker.normal, config.axis, angle)
    const to = INDEX_BY_GEOM.get(keyOf(nextPos, nextNormal))
    if (to === undefined) throw new Error(`魔方转动映射缺失: ${face}${prime ? "'" : ''}`)
    permutation[to] = from
  })
  return permutation
}

export const MOVE_PERMUTATIONS: Record<Move, number[]> = (() => {
  const table = {} as Record<Move, number[]>
  for (const face of FACES) {
    table[face] = buildPermutation(face, false)
    table[`${face}'`] = buildPermutation(face, true)
  }
  return table
})()

export function faceOf(move: Move): Face {
  return move[0] as Face
}

export function isPrime(move: Move): boolean {
  return move.endsWith("'")
}

export function moveConfig(move: Move): MoveConfig {
  const config = MOVE_CONFIG[faceOf(move)]
  return { ...config, angle: isPrime(move) ? -config.angle : config.angle }
}

export function inverseMove(move: Move): Move {
  return isPrime(move) ? faceOf(move) : `${faceOf(move)}'`
}

export function applyMove(state: number[], move: Move): number[] {
  const permutation = MOVE_PERMUTATIONS[move]
  return permutation.map(index => state[index])
}

export function applyMoves(state: number[], moves: Move[]): number[] {
  return moves.reduce((next, move) => applyMove(next, move), state.slice())
}

export function isSolved(state: number[]): boolean {
  return FACES.every((_, face) => {
    const base = face * 9
    const color = state[base]
    for (let i = 1; i < 9; i++) {
      if (state[base + i] !== color) return false
    }
    return true
  })
}

export function isLegal(state: number[]): boolean {
  if (state.length !== 54) return false
  const counts = new Array(6).fill(0)
  for (const color of state) {
    if (color < 0 || color > 5) return false
    counts[color]++
  }
  return counts.every(count => count === 9)
}

export function scramble(count = 20, random: () => number = Math.random): Move[] {
  const moves: Move[] = []
  let last: Face | null = null
  while (moves.length < count) {
    const face = FACES[Math.floor(random() * FACES.length) % FACES.length]
    if (face === last) continue
    const prime = random() < 0.5
    moves.push((prime ? `${face}'` : face) as Move)
    last = face
  }
  return moves
}