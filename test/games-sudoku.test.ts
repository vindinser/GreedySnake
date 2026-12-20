import { describe, it, expect } from "vitest"
import {
  emptyBoard,
  canPlace,
  isValidBoard,
  isComplete,
  conflicts,
  candidates,
  solve,
  countSolutions,
  makePuzzle,
  Board
} from "../src/games/sudoku/logic"

describe("数独 / canPlace", () => {
  it("行/列/宫重复不合法", () => {
    const board = emptyBoard()
    board[0][0] = 5
    expect(canPlace(board, 0, 1, 5)).toBe(false) // 行重复
    expect(canPlace(board, 1, 0, 5)).toBe(false) // 列重复
    expect(canPlace(board, 1, 1, 5)).toBe(false) // 宫重复
    expect(canPlace(board, 0, 1, 3)).toBe(true)
  })

  it("已占格不能放", () => {
    const board = emptyBoard()
    board[0][0] = 7
    expect(canPlace(board, 0, 0, 3)).toBe(false)
  })
})

describe("数独 / 求解与唯一解", () => {
  it("solve 求解维基经典题", () => {
    const board: Board = [
      [5, 3, 0, 0, 7, 0, 0, 0, 0],
      [6, 0, 0, 1, 9, 5, 0, 0, 0],
      [0, 9, 8, 0, 0, 0, 0, 6, 0],
      [8, 0, 0, 0, 6, 0, 0, 0, 3],
      [4, 0, 0, 8, 0, 3, 0, 0, 1],
      [7, 0, 0, 0, 2, 0, 0, 0, 6],
      [0, 6, 0, 0, 0, 0, 2, 8, 0],
      [0, 0, 0, 4, 1, 9, 0, 0, 5],
      [0, 0, 0, 0, 8, 0, 0, 7, 9]
    ]
    const solved = solve(board)
    expect(solved).not.toBeNull()
    expect(isComplete(solved!)).toBe(true)
    // 解出的盘面与原盘面给定一致
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c] !== 0) expect(solved![r][c]).toBe(board[r][c])
      }
    }
  })

  it("唯一解校验：维基题恰一解", () => {
    const board: Board = [
      [5, 3, 0, 0, 7, 0, 0, 0, 0],
      [6, 0, 0, 1, 9, 5, 0, 0, 0],
      [0, 9, 8, 0, 0, 0, 0, 6, 0],
      [8, 0, 0, 0, 6, 0, 0, 0, 3],
      [4, 0, 0, 8, 0, 3, 0, 0, 1],
      [7, 0, 0, 0, 2, 0, 0, 0, 6],
      [0, 6, 0, 0, 0, 0, 2, 8, 0],
      [0, 0, 0, 4, 1, 9, 0, 0, 5],
      [0, 0, 0, 0, 8, 0, 0, 7, 9]
    ]
    expect(countSolutions(board, 2)).toBe(1)
  })

  it("generateSolved/makePuzzle 生成合法唯一解题", () => {
    const puzzle = makePuzzle("easy", () => 0.5)
    expect(isValidBoard(puzzle)).toBe(true)
    expect(countSolutions(puzzle, 2)).toBe(1)
    // 简单难度至少 30 个空格
    let empties = 0
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) if (puzzle[r][c] === 0) empties++
    }
    expect(empties).toBeGreaterThanOrEqual(30)
  })

  it("makePuzzle 不修改输入 rng 之外的共享状态（纯）", () => {
    const a = makePuzzle("medium", () => 0.1)
    const b = makePuzzle("medium", () => 0.1)
    expect(a).toEqual(b)
  })
})

describe("数独 / 冲突与完成", () => {
  it("conflicts 检出行列宫重复", () => {
    const board = emptyBoard()
    board[0][0] = 5
    board[0][3] = 5 // 行重复
    board[2][2] = 5 // 宫重复（与 0,0 同宫）
    const bad = conflicts(board)
    expect(bad.has("0,0")).toBe(true)
    expect(bad.has("0,3")).toBe(true)
    expect(bad.has("2,2")).toBe(true)
  })

  it("无冲突时空集", () => {
    const board = emptyBoard()
    board[0][0] = 1
    board[1][2] = 2
    expect(conflicts(board).size).toBe(0)
  })

  it("candidates 排除已用数", () => {
    const board = emptyBoard()
    board[0][0] = 1
    board[0][1] = 2
    board[1][0] = 3
    board[2][2] = 4 // 同宫
    expect(candidates(board, 0, 2)).not.toContain(1)
    expect(candidates(board, 0, 2)).not.toContain(2)
    expect(candidates(board, 0, 2)).not.toContain(3)
    expect(candidates(board, 0, 2)).not.toContain(4)
    expect(candidates(board, 0, 2)).toContain(5)
  })

  it("isComplete：填满且无冲突", () => {
    const solved = solve([
      [5, 3, 0, 0, 7, 0, 0, 0, 0],
      [6, 0, 0, 1, 9, 5, 0, 0, 0],
      [0, 9, 8, 0, 0, 0, 0, 6, 0],
      [8, 0, 0, 0, 6, 0, 0, 0, 3],
      [4, 0, 0, 8, 0, 3, 0, 0, 1],
      [7, 0, 0, 0, 2, 0, 0, 0, 6],
      [0, 6, 0, 0, 0, 0, 2, 8, 0],
      [0, 0, 0, 4, 1, 9, 0, 0, 5],
      [0, 0, 0, 0, 8, 0, 0, 7, 9]
    ])!
    expect(isComplete(solved)).toBe(true)
    expect(isComplete(emptyBoard())).toBe(false)
  })
})