import { describe, it, expect } from 'vitest'
import {
  AI,
  CELL_COUNT,
  HUMAN,
  SIZE,
  WIN_LINES,
  availableCells,
  bestMove,
  cellOf,
  emptyBoard,
  indexOf,
  isFull,
  winner,
  winningLine,
  wouldWin
} from '../src/games/qubic/logic'

describe('Qubic / 棋盘', () => {
  it('64 格，坐标互逆', () => {
    expect(CELL_COUNT).toBe(64)
    for (let i = 0; i < CELL_COUNT; i++) {
      const [x, y, z] = cellOf(i)
      expect(indexOf(x, y, z)).toBe(i)
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(SIZE)
    }
  })

  it('76 条获胜线，每条 4 格且不重复', () => {
    expect(WIN_LINES).toHaveLength(76)
    const keys = new Set<string>()
    for (const line of WIN_LINES) {
      expect(line).toHaveLength(4)
      expect(new Set(line).size).toBe(4)
      keys.add(line.slice().sort((a, b) => a - b).join(','))
    }
    expect(keys.size).toBe(76)
  })

  it('空棋盘 64 个可选格，落子后减一', () => {
    const board = emptyBoard()
    expect(availableCells(board)).toHaveLength(64)
    board[0] = HUMAN
    expect(availableCells(board)).toHaveLength(63)
  })

  it('满盘判定', () => {
    const board = new Array(CELL_COUNT).fill(HUMAN)
    expect(isFull(board)).toBe(true)
  })
})

describe('Qubic / 胜负', () => {
  const xLine = [indexOf(0, 0, 0), indexOf(0, 0, 1), indexOf(0, 0, 2), indexOf(0, 0, 3)]
  const yLine = [indexOf(0, 1, 0), indexOf(1, 1, 0), indexOf(2, 1, 0), indexOf(3, 1, 0)]
  const zLine = [indexOf(2, 2, 0), indexOf(2, 2, 1), indexOf(2, 2, 2), indexOf(2, 2, 3)]
  const diagonal = [indexOf(0, 0, 0), indexOf(1, 1, 1), indexOf(2, 2, 2), indexOf(3, 3, 3)]

  for (const [name, line] of [['x', xLine], ['y', yLine], ['z', zLine], ['空间对角', diagonal]] as const) {
    it(`${name} 方向连线获胜`, () => {
      const board = emptyBoard()
      for (const index of line) board[index] = AI
      expect(winner(board)).toBe(AI)
      expect(winningLine(board)).toEqual(line)
    })
  }

  it('被对手挡住的线不算获胜', () => {
    const board = emptyBoard()
    board[xLine[0]] = AI
    board[xLine[1]] = AI
    board[xLine[2]] = HUMAN
    board[xLine[3]] = AI
    expect(winner(board)).toBe(0)
  })

  it('wouldWin 只在空格上判定', () => {
    const board = emptyBoard()
    board[xLine[0]] = AI
    board[xLine[1]] = AI
    board[xLine[2]] = AI
    expect(wouldWin(board, xLine[3], AI)).toBe(true)
    expect(wouldWin(board, xLine[0], AI)).toBe(false)
  })
})

describe('Qubic / AI', () => {
  it('能抓住一步获胜', () => {
    const board = emptyBoard()
    const line = [indexOf(0, 0, 0), indexOf(0, 0, 1), indexOf(0, 0, 2), indexOf(0, 0, 3)]
    board[line[0]] = AI
    board[line[1]] = AI
    board[line[2]] = AI
    expect(bestMove(board, AI)).toBe(line[3])
  })

  it('能挡住对手的一步获胜', () => {
    const board = emptyBoard()
    const line = [indexOf(1, 1, 0), indexOf(1, 1, 1), indexOf(1, 1, 2), indexOf(1, 1, 3)]
    board[line[0]] = HUMAN
    board[line[1]] = HUMAN
    board[line[2]] = HUMAN
    expect(bestMove(board, AI)).toBe(line[3])
  })

  it('空盘从中路附近开局', () => {
    const move = bestMove(emptyBoard(), AI)
    const [x, y, z] = cellOf(move)
    expect(x).toBeGreaterThanOrEqual(1)
    expect(x).toBeLessThanOrEqual(2)
    expect(y).toBeGreaterThanOrEqual(1)
    expect(y).toBeLessThanOrEqual(2)
    expect(z).toBeGreaterThanOrEqual(1)
    expect(z).toBeLessThanOrEqual(2)
  })

  it('不修改传入棋盘', () => {
    const board = emptyBoard()
    board[0] = HUMAN
    const snapshot = board.slice()
    bestMove(board, AI)
    expect(board).toEqual(snapshot)
  })
})