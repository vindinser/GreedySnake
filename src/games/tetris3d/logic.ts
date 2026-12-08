// 3D 俄罗斯方块：10×20 单层棋盘规则，纯逻辑，不碰 DOM / three.js
export const WIDTH = 10
export const HEIGHT = 20

export const SHAPE_KEYS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'] as const
export type ShapeKey = typeof SHAPE_KEYS[number]
export type Cell = [number, number]
export type Board = number[][]

export interface Piece {
  key: ShapeKey
  rotation: number
  x: number
  y: number
}

const BASE_SHAPES: Record<ShapeKey, Cell[]> = {
  I: [[0, 1], [1, 1], [2, 1], [3, 1]],
  O: [[1, 0], [2, 0], [1, 1], [2, 1]],
  T: [[0, 1], [1, 1], [2, 1], [1, 0]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]],
  Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
  J: [[0, 0], [0, 1], [1, 1], [2, 1]],
  L: [[2, 0], [0, 1], [1, 1], [2, 1]]
}

function normalize(cells: Cell[]): Cell[] {
  const minX = Math.min(...cells.map(cell => cell[0]))
  const minY = Math.min(...cells.map(cell => cell[1]))
  return cells.map(([x, y]) => [x - minX, y - minY] as Cell)
}

export function rotateCells(cells: Cell[]): Cell[] {
  const rotated = cells.map(([x, y]) => [3 - y, x] as Cell)
  return normalize(rotated)
}

function buildRotations(base: Cell[]): Cell[][] {
  const rotations: Cell[][] = []
  let current = normalize(base)
  for (let i = 0; i < 4; i++) {
    rotations.push(current)
    current = rotateCells(current)
  }
  return rotations
}

export const SHAPES: Record<ShapeKey, Cell[][]> = SHAPE_KEYS.reduce((table, key) => {
  table[key] = buildRotations(BASE_SHAPES[key])
  return table
}, {} as Record<ShapeKey, Cell[][]>)

export function emptyBoard(): Board {
  return Array.from({ length: HEIGHT }, () => Array(WIDTH).fill(0))
}

export function pieceColor(key: ShapeKey): number {
  return SHAPE_KEYS.indexOf(key) + 1
}

export function spawnPiece(key: ShapeKey): Piece {
  return { key, rotation: 0, x: Math.floor((WIDTH - 4) / 2), y: 0 }
}

export function cellsOf(piece: Piece): Cell[] {
  return SHAPES[piece.key][piece.rotation].map(([x, y]) => [piece.x + x, piece.y + y] as Cell)
}

export function canPlace(board: Board, piece: Piece): boolean {
  for (const [x, y] of cellsOf(piece)) {
    if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return false
    if (board[y][x] !== 0) return false
  }
  return true
}

export function dropDistance(board: Board, piece: Piece): number {
  let y = piece.y
  while (canPlace(board, { ...piece, y: y + 1 })) y++
  return y
}

export function lockPiece(board: Board, piece: Piece): Board {
  const next = board.map(row => row.slice())
  const color = pieceColor(piece.key)
  for (const [x, y] of cellsOf(piece)) {
    if (y >= 0 && y < HEIGHT && x >= 0 && x < WIDTH) next[y][x] = color
  }
  return next
}

export function clearLines(board: Board): { board: Board; lines: number } {
  const remaining = board.filter(row => row.some(cell => cell === 0))
  const lines = HEIGHT - remaining.length
  const empty = Array.from({ length: lines }, () => Array(WIDTH).fill(0))
  return { board: empty.concat(remaining), lines }
}

export function isDead(board: Board, piece: Piece): boolean {
  return !canPlace(board, piece)
}

export function levelFor(score: number): number {
  return Math.max(1, Math.min(10, 1 + Math.floor(score / 200)))
}

export function scoreFor(lines: number, level: number): number {
  const table = [0, 100, 300, 500, 800]
  const base = table[Math.min(lines, 4)] ?? 800
  return base * Math.max(1, level)
}

export function dropInterval(level: number): number {
  return Math.max(0.08, 0.8 - (level - 1) * 0.07)
}