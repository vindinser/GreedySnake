import { describe, it, expect } from "vitest"
import {
  createState,
  cluesFromLine,
  cluesFromSolution,
  paintCell,
  markCell,
  checkWin,
  FILLED,
  MARKED,
  EMPTY
} from "../src/games/nonogram/logic"

describe("数织 / cluesFromLine", () => {
  it("连续段转线索", () => {
    expect(cluesFromLine([0, 1, 1, 0, 1])).toEqual([[2], [1]])
    expect(cluesFromLine([0, 0, 0])).toEqual([[]])
    expect(cluesFromLine([1, 1, 1])).toEqual([[3]])
  })
})

describe("数织 / createState", () => {
  it("行列线索从解答推导", () => {
    const solution = [
      [0, 1, 1, 1, 0],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 1, 0]
    ]
    const { rows, cols } = cluesFromSolution(solution)
    expect(rows[0]).toEqual([[3]])
    expect(rows[1]).toEqual([[5]])
    expect(cols[2]).toEqual([[5]])
    expect(cols[0]).toEqual([[3]])
  })

  it("初始盘面全空", () => {
    const s = createState(5, 5, [
      [1, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0]
    ])
    expect(s.grid.flat().every((v) => v === EMPTY)).toBe(true)
  })
})

describe("数织 / 填涂与标记", () => {
  it("paintCell 切换填/空（纯函数）", () => {
    const s = createState(2, 1, [[1, 1]])
    const a = paintCell(s, 0, 0)
    expect(a.grid[0][0]).toBe(FILLED)
    expect(s.grid[0][0]).toBe(EMPTY) // 原盘不变
    const b = paintCell(a, 0, 0)
    expect(b.grid[0][0]).toBe(EMPTY)
  })

  it("越界不改盘", () => {
    const s = createState(2, 2, [[1, 1], [1, 1]])
    expect(paintCell(s, 5, 5).grid).toEqual(s.grid)
  })

  it("markCell 切换标记", () => {
    const s = createState(2, 2, [[1, 1], [1, 1]])
    const a = markCell(s, 1, 1)
    expect(a.grid[1][1]).toBe(MARKED)
    const b = markCell(a, 1, 1)
    expect(b.grid[1][1]).toBe(EMPTY)
  })

  it("标记不影响胜利判定", () => {
    const s = createState(2, 2, [[1, 1], [1, 1]])
    const marked = markCell(s, 0, 0)
    const filled = paintCell(marked, 0, 0)
    const filled2 = paintCell(filled, 1, 0)
    const filled3 = paintCell(filled2, 0, 1)
    const filled4 = paintCell(filled3, 1, 1)
    expect(checkWin(filled4)).toBe(true)
  })
})

describe("数织 / 胜利判定", () => {
  it("全部填对即胜", () => {
    const s = createState(2, 2, [[1, 1], [1, 1]])
    let st = s
    st = paintCell(st, 0, 0)
    st = paintCell(st, 1, 0)
    st = paintCell(st, 0, 1)
    st = paintCell(st, 1, 1)
    expect(checkWin(st)).toBe(true)
  })

  it("错填不胜利", () => {
    const s = createState(2, 2, [[1, 1], [1, 1]])
    const wrong = paintCell(paintCell(s, 0, 0), 0, 1)
    expect(checkWin(wrong)).toBe(false)
  })
})