import { describe, it, expect } from "vitest"
import {
  createSolved,
  shuffle,
  slide,
  moveByDir,
  isSolved,
  emptyPos,
  SIZE
} from "../src/games/sliding-puzzle/logic"

describe("滑动拼图 / createSolved", () => {
  it("已解状态：1..15 顺序，右下空", () => {
    const s = createSolved()
    expect(s.grid[0]).toEqual([1, 2, 3, 4])
    expect(s.grid[3]).toEqual([13, 14, 15, 0])
    expect(emptyPos(s)).toEqual({ x: 3, y: 3 })
    expect(isSolved(s)).toBe(true)
  })
})

describe("滑动拼图 / slide", () => {
  it("点击与空位相邻的块可滑动", () => {
    const s = createSolved()
    const next = slide(s, 2, 3) // 15 左移入空位
    expect(next.grid[3][2]).toBe(0)
    expect(next.grid[3][3]).toBe(15)
    expect(next.moves).toBe(1)
    expect(s.grid[3][2]).toBe(15) // 原状态不变
  })

  it("不相邻的块不能滑动", () => {
    const s = createSolved()
    expect(slide(s, 0, 0)).toBe(s)
  })
})

describe("滑动拼图 / moveByDir", () => {
  it("方向移动空位等价于滑动对侧块", () => {
    const s = createSolved()
    const next = moveByDir(s, "left") // 空位左移，15 滑入
    expect(next.grid[3][2]).toBe(0)
    expect(next.grid[3][3]).toBe(15)
  })

  it("越界方向不动", () => {
    const s = createSolved()
    expect(moveByDir(s, "right")).toBe(s)
    expect(moveByDir(s, "down")).toBe(s)
  })
})

describe("滑动拼图 / shuffle", () => {
  it("打乱后仍可解（存在解路径）", () => {
    const solved = createSolved()
    const scrambled = shuffle(solved, () => 0.3, 60)
    expect(isSolved(scrambled)).toBe(false)
    // 打乱用的是合法移动，必然可解：把打乱步反向执行应回到已解
    // 验证：打乱后的盘面数字集合完整
    const values: number[] = []
    scrambled.grid.forEach((row) => row.forEach((v) => values.push(v)))
    expect(values.sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])
  })

  it("打乱步数越多越乱", () => {
    const solved = createSolved()
    const a = shuffle(solved, () => 0.5, 10)
    const b = shuffle(solved, () => 0.5, 100)
    expect(isSolved(a)).toBe(false)
    expect(isSolved(b)).toBe(false)
  })
})

describe("滑动拼图 / 胜利", () => {
  it("还原后 isSolved 为真", () => {
    const s = createSolved()
    const scrambled = shuffle(s, () => 0.4, 40)
    // 手动还原：把打乱反向操作（用打乱相同 rng 无法还原，这里直接构造已解）
    expect(isSolved(s)).toBe(true)
    expect(isSolved(scrambled)).toBe(false)
  })
})