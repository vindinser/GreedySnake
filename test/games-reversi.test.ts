import { describe, it, expect } from "vitest"
import {
  createBoard,
  legalMoves,
  flipCount,
  placeStone,
  isGameOver,
  countStones,
  winner,
  bestMove,
  BLACK,
  WHITE,
  EMPTY,
  Board
} from "../src/games/reversi/logic"

describe("黑白棋 / createBoard", () => {
  it("标准开局：四子居中，黑 e4/d5 白 d4/e5", () => {
    const board = createBoard()
    expect(board[3][4]).toBe(BLACK) // e4
    expect(board[4][3]).toBe(BLACK) // d5
    expect(board[3][3]).toBe(WHITE) // d4
    expect(board[4][4]).toBe(WHITE) // e5
    expect(countStones(board, BLACK)).toBe(2)
    expect(countStones(board, WHITE)).toBe(2)
  })
})

describe("黑白棋 / legalMoves", () => {
  it("黑首步恰有 4 个合法落点（四个对角中位）", () => {
    const board = createBoard()
    const moves = legalMoves(board, BLACK)
    expect(moves.length).toBe(4)
    const keys = moves.map((m) => m.row + "," + m.col).sort()
    expect(keys).toEqual(["2,3", "3,2", "4,5", "5,4"])
  })

  it("空盘外的角不是首步合法点", () => {
    const board = createBoard()
    expect(flipCount(board, 0, 0, BLACK)).toBe(0)
    expect(flipCount(board, 7, 7, BLACK)).toBe(0)
  })
})

describe("黑白棋 / placeStone", () => {
  it("黑落 c4 翻转 d4 横向夹子", () => {
    const board = createBoard()
    const next = placeStone(board, 3, 2, BLACK)
    expect(next[3][2]).toBe(BLACK)
    expect(next[3][3]).toBe(BLACK) // 原白子 d4 被翻转
    expect(board[3][3]).toBe(WHITE) // 原盘不变（纯函数）
  })

  it("非法落点返回原盘", () => {
    const board = createBoard()
    const next = placeStone(board, 0, 0, BLACK)
    expect(next).toBe(board)
  })

  it("多方向夹子同时翻转", () => {
    const board: Board = Array.from({ length: 8 }, () => new Array(8).fill(EMPTY))
    board[3][2] = WHITE
    board[3][3] = WHITE
    board[3][4] = WHITE
    board[3][5] = BLACK
    const next = placeStone(board, 3, 1, BLACK)
    expect(next[3][2]).toBe(BLACK)
    expect(next[3][3]).toBe(BLACK)
    expect(next[3][4]).toBe(BLACK)
    expect(next[3][1]).toBe(BLACK)
  })

  it("placeStone 不修改原盘", () => {
    const board = createBoard()
    const snapshot = board.map((r) => [...r])
    placeStone(board, 3, 2, BLACK)
    expect(board).toEqual(snapshot)
  })
})

describe("黑白棋 / 终局判定", () => {
  it("满盘无子可下即终局，黑胜", () => {
    const board: Board = Array.from({ length: 8 }, () => new Array(8).fill(BLACK))
    expect(isGameOver(board)).toBe(true)
    expect(winner(board)).toBe(BLACK)
  })

  it("平局判定：满盘 32:32", () => {
    const board: Board = Array.from({ length: 8 }, () => new Array(8).fill(EMPTY))
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        board[r][c] = (r + c) % 2 === 0 ? BLACK : WHITE
      }
    }
    expect(countStones(board, BLACK)).toBe(32)
    expect(countStones(board, WHITE)).toBe(32)
    expect(winner(board)).toBe(0)
  })
})

describe("黑白棋 / AI", () => {
  it("bestMove 返回合法落点", () => {
    const board = createBoard()
    const move = bestMove(board, WHITE)
    const legal = legalMoves(board, WHITE).map((m) => m.row + "," + m.col)
    expect(legal).toContain(move.row + "," + move.col)
  })

  it("bestMove 不修改原盘", () => {
    const board = createBoard()
    const snapshot = board.map((r) => [...r])
    bestMove(board, WHITE)
    expect(board).toEqual(snapshot)
  })
})