import { describe, it, expect } from 'vitest'
import {
  HEIGHT,
  SHAPES,
  SHAPE_KEYS,
  WIDTH,
  canPlace,
  cellsOf,
  clearLines,
  dropDistance,
  dropInterval,
  emptyBoard,
  isDead,
  levelFor,
  lockPiece,
  rotateCells,
  scoreFor,
  spawnPiece
} from '../src/games/tetris3d/logic'

describe('3D 俄罗斯方块 / 形状', () => {
  it('每种方块有 4 个旋转态、每态 4 格', () => {
    for (const key of SHAPE_KEYS) {
      expect(SHAPES[key]).toHaveLength(4)
      for (const rotation of SHAPES[key]) expect(rotation).toHaveLength(4)
    }
  })

  it('旋转四次回到初始形状', () => {
    for (const key of SHAPE_KEYS) {
      const normalize = (cells: number[][]) => cells.map(([x, y]) => `${x},${y}`).sort().join('|')
      let cells = SHAPES[key][0]
      for (let i = 0; i < 4; i++) cells = rotateCells(cells)
      expect(normalize(cells), key).toBe(normalize(SHAPES[key][0]))
    }
  })
})

describe('3D 俄罗斯方块 / 棋盘', () => {
  it('空棋盘尺寸正确', () => {
    const board = emptyBoard()
    expect(board).toHaveLength(HEIGHT)
    expect(board[0]).toHaveLength(WIDTH)
    expect(board.flat().every(cell => cell === 0)).toBe(true)
  })

  it('方块可以放在空棋盘上', () => {
    const board = emptyBoard()
    const piece = spawnPiece('T')
    expect(canPlace(board, piece)).toBe(true)
  })

  it('越界或撞到已有方块时不可放置', () => {
    const board = emptyBoard()
    expect(canPlace(board, { key: 'T', rotation: 0, x: -1, y: 0 })).toBe(false)
    expect(canPlace(board, { key: 'T', rotation: 0, x: WIDTH - 1, y: 0 })).toBe(false)
    board[0][5] = 1
    expect(canPlace(board, { key: 'T', rotation: 0, x: 4, y: 0 })).toBe(false)
  })

  it('下落距离到底部或已有方块顶部', () => {
    const board = emptyBoard()
    expect(dropDistance(board, spawnPiece('O'))).toBe(HEIGHT - 2)
    board[HEIGHT - 1][4] = 1
    expect(dropDistance(board, spawnPiece('O'))).toBe(HEIGHT - 3)
  })

  it('锁定方块写入颜色且不修改原棋盘', () => {
    const board = emptyBoard()
    const piece = { ...spawnPiece('O'), y: HEIGHT - 2 }
    const next = lockPiece(board, piece)
    expect(board.flat().every(cell => cell === 0)).toBe(true)
    expect(next.flat().filter(cell => cell !== 0)).toHaveLength(4)
  })

  it('满行会被消除并补到顶部', () => {
    const board = emptyBoard()
    for (let x = 0; x < WIDTH; x++) board[HEIGHT - 1][x] = 1
    const result = clearLines(board)
    expect(result.lines).toBe(1)
    expect(result.board).toHaveLength(HEIGHT)
    expect(result.board[0].every(cell => cell === 0)).toBe(true)
    expect(result.board[HEIGHT - 1].some(cell => cell !== 0)).toBe(false)
  })

  it('多行同时消除', () => {
    const board = emptyBoard()
    for (let x = 0; x < WIDTH; x++) {
      board[HEIGHT - 1][x] = 1
      board[HEIGHT - 2][x] = 1
    }
    expect(clearLines(board).lines).toBe(2)
  })

  it('死亡判定', () => {
    const board = emptyBoard()
    for (let x = 0; x < WIDTH; x++) board[0][x] = 1
    expect(isDead(board, spawnPiece('T'))).toBe(true)
  })

  it('cell 计算不修改方块', () => {
    const piece = spawnPiece('T')
    const snapshot = JSON.stringify(piece)
    cellsOf(piece)
    expect(JSON.stringify(piece)).toBe(snapshot)
  })
});

describe('3D 俄罗斯方块 / 计分与速度', () => {
  it('等级随分数提升并有上限', () => {
    expect(levelFor(0)).toBe(1)
    expect(levelFor(400)).toBeGreaterThan(1)
    expect(levelFor(100000)).toBe(10)
  })

  it('一次消行越多分数越高', () => {
    expect(scoreFor(1, 1)).toBe(100)
    expect(scoreFor(2, 1)).toBe(300)
    expect(scoreFor(4, 1)).toBe(800)
    expect(scoreFor(4, 3)).toBe(2400)
  })

  it('等级越高下落越快且有下限', () => {
    expect(dropInterval(1)).toBeGreaterThan(dropInterval(5))
    expect(dropInterval(100)).toBeCloseTo(0.08, 5)
  })
})