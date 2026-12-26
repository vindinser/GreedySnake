import { describe, it, expect } from "vitest"
import { ROWS, COLS, generateMaze } from "../src/games/maze-run/logic"

describe("迷宫跑 / 生成", () => {
  it("同一 seed 生成同一迷宫（确定性生成）", () => {
    const a = generateMaze(ROWS, COLS, 42)
    const b = generateMaze(ROWS, COLS, 42)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })

  it("棋盘尺寸正确、边框全为墙、内部为墙或空地", () => {
    const grid = generateMaze(ROWS, COLS, 7)
    expect(grid.length).toBe(ROWS + 2)
    expect(grid[0].length).toBe(COLS + 2)
    for (let x = 0; x < COLS + 2; x++) {
      expect(grid[0][x]).toBe(1)
      expect(grid[ROWS + 1][x]).toBe(1)
    }
    for (let y = 0; y < ROWS + 2; y++) {
      expect(grid[y][0]).toBe(1)
      expect(grid[y][COLS + 1]).toBe(1)
    }
    for (let y = 1; y <= ROWS; y++) {
      for (let x = 1; x <= COLS; x++) {
        expect([0, 1]).toContain(grid[y][x])
      }
    }
  })
})
