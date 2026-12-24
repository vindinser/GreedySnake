import { describe, it, expect } from "vitest"
import {
  createBoard,
  createGame,
  canLink,
  link,
  isCleared,
  findHint,
  hasMoves,
  shuffle,
  ML_ROWS,
  ML_COLS,
  SYMBOLS,
  Pt
} from "../src/games/matching-link/logic"

// 构造带空边框的棋盘：fill(x, y) 返回内部值（0 = 空）
function gridOf(rows: number, cols: number, fill: (x: number, y: number) => number): number[][] {
  const grid: number[][] = []
  for (let y = 0; y < rows + 2; y++) {
    const row: number[] = []
    for (let x = 0; x < cols + 2; x++) {
      row.push(x === 0 || y === 0 || x === cols + 1 || y === rows + 1 ? 0 : fill(x, y))
    }
    grid.push(row)
  }
  return grid
}

describe("连连看 / createBoard", () => {
  it("带空边框、内部填满、每块符号成对出现", () => {
    const grid = createBoard(ML_ROWS, ML_COLS, () => 0.5)
    expect(grid.length).toBe(ML_ROWS + 2)
    expect(grid[0].length).toBe(ML_COLS + 2)
    // 边框全空
    for (let x = 0; x < ML_COLS + 2; x++) {
      expect(grid[0][x]).toBe(0)
      expect(grid[ML_ROWS + 1][x]).toBe(0)
    }
    for (let y = 0; y < ML_ROWS + 2; y++) {
      expect(grid[y][0]).toBe(0)
      expect(grid[y][ML_COLS + 1]).toBe(0)
    }
    // 内部无空位，符号编号在池内，每种符号出现偶数次
    const counts = new Map<number, number>()
    for (let y = 1; y <= ML_ROWS; y++) {
      for (let x = 1; x <= ML_COLS; x++) {
        const v = grid[y][x]
        expect(v).toBeGreaterThan(0)
        expect(v).toBeLessThanOrEqual(SYMBOLS.length)
        counts.set(v, (counts.get(v) || 0) + 1)
      }
    }
    for (const c of counts.values()) expect(c % 2).toBe(0)
  })

  it("createGame 初始剩余对数 = 格数 / 2", () => {
    const s = createGame(() => 0.25)
    expect(s.left).toBe((ML_ROWS * ML_COLS) / 2)
    expect(s.moves).toBe(0)
    expect(isCleared(s)).toBe(false)
  })
})

describe("连连看 / canLink", () => {
  const a: Pt = { x: 1, y: 1 }
  const b: Pt = { x: 1, y: 2 }

  it("相邻同款可连（0 拐直线）", () => {
    const grid = gridOf(2, 2, (x, y) => (x === 1 && y === 1 ? 1 : x === 1 && y === 2 ? 1 : 0))
    expect(canLink(grid, a, b)).toBe(true)
  })

  it("不同款不可连", () => {
    const grid = gridOf(2, 2, (x, y) => (x === 1 && y === 1 ? 1 : x === 1 && y === 2 ? 2 : 0))
    expect(canLink(grid, a, b)).toBe(false)
  })

  it("空位不可连", () => {
    const grid = gridOf(2, 2, () => 0)
    expect(canLink(grid, a, b)).toBe(false)
  })

  it("同行中间无阻挡可连", () => {
    const grid = gridOf(1, 4, (x) => (x === 1 || x === 4 ? 1 : 0))
    expect(canLink(grid, { x: 1, y: 1 }, { x: 4, y: 1 })).toBe(true)
  })

  it("一拐连接：对角同款、拐角与两臂皆空", () => {
    const grid = gridOf(3, 3, (x, y) => (x === 1 && y === 1 ? 1 : x === 3 && y === 3 ? 1 : 0))
    expect(canLink(grid, { x: 1, y: 1 }, { x: 3, y: 3 })).toBe(true)
  })

  it("两拐连接：直线被挡时绕行连通", () => {
    // a=(1,1)、b=(3,3)，两个一拐点被占，需经 (2,1)→(2,3) 两拐
    const grid = gridOf(4, 4, (x, y) => {
      if (x === 1 && y === 1) return 1
      if (x === 3 && y === 3) return 1
      if (x === 3 && y === 1) return 9
      if (x === 1 && y === 3) return 9
      return 0
    })
    expect(canLink(grid, { x: 1, y: 1 }, { x: 3, y: 3 })).toBe(true)
  })

  it("两拐也被完全封死时不可连", () => {
    // 拉丁方死局：每对同款的所有 0/1/2 拐路径都被其他块封死
    const grid = gridOf(3, 3, (x, y) => ((x + y) % 3) + 1)
    expect(canLink(grid, { x: 1, y: 1 }, { x: 2, y: 3 })).toBe(false)
    expect(canLink(grid, { x: 1, y: 1 }, { x: 3, y: 2 })).toBe(false)
  })
})

describe("连连看 / link", () => {
  it("可连时移除两块、剩余减一、步数加一", () => {
    const grid = gridOf(2, 2, (x, y) => (x === 1 && y === 1 ? 1 : x === 1 && y === 2 ? 1 : 0))
    const s = { grid, rows: 2, cols: 2, left: 2, moves: 0 }
    const next = link(s, { x: 1, y: 1 }, { x: 1, y: 2 })
    expect(next).not.toBeNull()
    expect(next!.grid[1][1]).toBe(0)
    expect(next!.grid[1][2]).toBe(0)
    expect(next!.left).toBe(1)
    expect(next!.moves).toBe(1)
    // 原状态不被修改
    expect(s.grid[1][1]).toBe(1)
    expect(s.left).toBe(2)
  })

  it("不可连时返回 null 且原状态不变", () => {
    const grid = gridOf(2, 2, (x, y) => (x === 1 && y === 1 ? 1 : x === 1 && y === 2 ? 2 : 0))
    const s = { grid, rows: 2, cols: 2, left: 2, moves: 0 }
    expect(link(s, { x: 1, y: 1 }, { x: 1, y: 2 })).toBeNull()
    expect(s.grid[1][1]).toBe(1)
    expect(s.left).toBe(2)
  })
})

describe("连连看 / 提示与死局", () => {
  it("findHint 返回的一对确实可连", () => {
    const s = createGame(() => 0.7)
    const pair = findHint(s)
    expect(pair).not.toBeNull()
    const [p1, p2] = pair!
    expect(canLink(s.grid, p1, p2)).toBe(true)
    expect(s.grid[p1.y][p1.x]).toBe(s.grid[p2.y][p2.x])
  })

  it("有可连对时 hasMoves 为真", () => {
    const s = createGame(() => 0.3)
    expect(hasMoves(s)).toBe(true)
  })

  it("拉丁方死局无解：hasMoves 假、findHint 空", () => {
    const grid = gridOf(3, 3, (x, y) => ((x + y) % 3) + 1)
    const s = { grid, rows: 3, cols: 3, left: 4, moves: 0 }
    expect(hasMoves(s)).toBe(false)
    expect(findHint(s)).toBeNull()
  })

  it("shuffle 死局自救：符号多重集不变、剩余不变、重排后有解", () => {
    const grid = gridOf(3, 3, (x, y) => ((x + y) % 3) + 1)
    const s = { grid, rows: 3, cols: 3, left: 4, moves: 5 }
    const before = grid.flat().filter((v) => v > 0).sort((a, b) => a - b)
    const orig = s.grid[1][1]
    let seed = 42
    const rng = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    const next = shuffle(s, rng, 20)
    const after = next.grid.flat().filter((v) => v > 0).sort((a, b) => a - b)
    expect(after).toEqual(before)
    expect(next.left).toBe(s.left)
    expect(next.moves).toBe(s.moves)
    expect(hasMoves(next)).toBe(true)
    // 原棋盘不被修改
    expect(s.grid[1][1]).toBe(orig)
  })
})

describe("连连看 / isCleared", () => {
  it("清空后判定胜利", () => {
    const grid = gridOf(2, 2, () => 0)
    const s = { grid, rows: 2, cols: 2, left: 0, moves: 3 }
    expect(isCleared(s)).toBe(true)
  })
})
