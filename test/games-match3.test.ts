import { describe, it, expect } from "vitest"
import {
  GR,
  GC,
  GEM_TYPES,
  applySwap,
  createBoard,
  createGame,
  findMatches,
  hasMoves,
  isAdjacent,
  isTargetReached,
  nextLevel,
  resolveBoard,
  scoreFor,
  shuffleBoard,
  swapCells,
  targetFor
} from "../src/games/match3/logic"

// 确定性随机序列（避免固定 rng 让棋盘退化成单色）
function lcg(seed: number): () => number {
  let s = seed
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
}

describe("消消乐 / createBoard", () => {
  it("棋盘填满、类型合法、无初始三连", () => {
    const grid = createBoard(lcg(11))
    expect(grid.length).toBe(GR)
    for (const row of grid) {
      expect(row.length).toBe(GC)
      for (const v of row) {
        expect(v).toBeGreaterThan(0)
        expect(v).toBeLessThanOrEqual(GEM_TYPES)
      }
    }
    expect(findMatches(grid).size).toBe(0)
  })

  it("不同随机序列产生不同棋盘", () => {
    const a = createBoard(lcg(1))
    const b = createBoard(lcg(2))
    expect(a).not.toEqual(b)
  })
})

describe("消消乐 / findMatches", () => {
  it("识别横向与纵向三连及以上", () => {
    const grid = Array.from({ length: GR }, () => new Array(GC).fill(0))
    for (let x = 0; x < 5; x++) grid[3][x] = 1
    for (let y = 0; y < 4; y++) grid[y][5] = 2
    const matched = findMatches(grid)
    expect(matched.has("0,3")).toBe(true)
    expect(matched.has("4,3")).toBe(true)
    expect(matched.has("5,0")).toBe(true)
    expect(matched.has("5,3")).toBe(true)
    expect(matched.size).toBe(9)
  })

  it("两连不算匹配", () => {
    const grid = Array.from({ length: GR }, () => new Array(GC).fill(0))
    grid[3][0] = 1
    grid[3][1] = 1
    expect(findMatches(grid).size).toBe(0)
  })
})

describe("消消乐 / 交换与结算", () => {
  it("相邻判定", () => {
    expect(isAdjacent({ x: 0, y: 0 }, { x: 0, y: 1 })).toBe(true)
    expect(isAdjacent({ x: 0, y: 0 }, { x: 1, y: 0 })).toBe(true)
    expect(isAdjacent({ x: 0, y: 0 }, { x: 1, y: 1 })).toBe(false)
    expect(isAdjacent({ x: 0, y: 0 }, { x: 2, y: 0 })).toBe(false)
  })

  it("能成三连的交换被结算并计分", () => {
    // 横向交换造竖向三连：交换 (3,3)&(4,3) 让第 3 列 1-3 行成三连；补块用受控 rng 避免再触发连锁
    const grid = Array.from({ length: GR }, () => new Array(GC).fill(0))
    for (let y = 0; y < GR; y++) {
      for (let x = 0; x < GC; x++) grid[y][x] = (x + y) % 5 + 1
    }
    grid[0][3] = 4
    grid[1][3] = 1
    grid[2][3] = 1
    grid[3][3] = 2
    grid[4][3] = 3
    grid[5][3] = 5
    grid[6][3] = 4
    grid[7][3] = 1
    grid[3][4] = 1
    expect(findMatches(grid).size).toBe(0)
    const state = { grid, score: 0, moves: 0, level: 1, target: targetFor(1) }
    const seq = [0.22, 0.44, 0.11]
    let ci = 0
    const rng = () => seq[Math.min(ci++, seq.length - 1)]
    const r = applySwap(state, { x: 3, y: 3 }, { x: 4, y: 3 }, rng)
    expect(r).not.toBeNull()
    expect(r!.cleared).toBe(3)
    expect(r!.cascade).toBe(1)
    expect(r!.state.score).toBe(30)
    expect(r!.state.moves).toBe(1)
    expect(findMatches(r!.state.grid).size).toBe(0)
  })

  it("不能成三连的交换返回 null 且棋盘不变", () => {
    const state = createGame(lcg(4))
    // 找一对不能成三连的相邻交换
    let invalid: [{ x: number; y: number }, { x: number; y: number }] | null = null
    for (let y = 0; y < GR && !invalid; y++) {
      for (let x = 0; x < GC && !invalid; x++) {
        for (const [nx, ny] of [[x + 1, y], [x, y + 1]]) {
          if (nx >= GC || ny >= GR) continue
          if (findMatches(swapCells(state.grid, { x, y }, { x: nx, y: ny })).size === 0) {
            invalid = [{ x, y }, { x: nx, y: ny }]
            break
          }
        }
      }
    }
    expect(invalid).not.toBeNull()
    const before = clone(state.grid)
    expect(applySwap(state, invalid![0], invalid![1], lcg(5))).toBeNull()
    expect(state.grid).toEqual(before)
    expect(state.score).toBe(0)
  })

  it("非相邻交换被拒绝", () => {
    const state = createGame(lcg(9))
    expect(applySwap(state, { x: 0, y: 0 }, { x: 2, y: 0 }, lcg(10))).toBeNull()
  })
})

describe("消消乐 / resolveBoard 重力", () => {
  it("消除后列内压实、顶部补块、无空位", () => {
    const grid = Array.from({ length: GR }, () => new Array(GC).fill(0))
    for (let x = 0; x < GC; x++) {
      for (let y = 2; y < GR; y++) grid[y][x] = (x + y) % GEM_TYPES + 1
    }
    grid[0][0] = grid[1][0] = grid[2][0] = 1
    const r = resolveBoard(grid, () => 0.5)
    expect(r.cleared).toBe(3)
    for (const row of r.grid) {
      for (const v of row) expect(v).toBeGreaterThan(0)
    }
    // 第 0 列：原来 y=2..7 的宝石下沉，顶部补新块
    expect(r.grid[7][0]).toBe(grid[7][0])
  })

  it("无匹配时原样返回", () => {
    const grid = createBoard(lcg(6))
    const r = resolveBoard(grid, lcg(7))
    expect(r.cleared).toBe(0)
    expect(r.grid).toEqual(grid)
  })
})

describe("消消乐 / 连锁与分数", () => {
  it("连锁层数越高得分倍率越高", () => {
    expect(scoreFor(3, 1)).toBe(30)
    expect(scoreFor(3, 2)).toBe(60)
    expect(scoreFor(4, 3)).toBe(120)
  })

  it("连锁结算：补块后再成三连计入更高倍率", () => {
    // 受控棋盘（全满无空位）：交换 (7,0)&(7,1) 先消行 7 的三连，重力补块（前 3 次补 3）再成竖三
    const grid = Array.from({ length: GR }, () => new Array(GC).fill(0))
    for (let y = 0; y < GR; y++) {
      for (let x = 0; x < GC; x++) grid[y][x] = (x + y) % 5 + 1
    }
    grid[2][0] = 3
    grid[3][0] = 3
    grid[7][0] = 1
    grid[0][1] = 3
    grid[1][1] = 3
    grid[7][1] = 2
    grid[7][2] = 1
    grid[7][3] = 1
    grid[7][4] = 2
    grid[7][5] = 3
    grid[7][6] = 4
    grid[7][7] = 5
    // 初始棋盘无三连
    expect(findMatches(grid).size).toBe(0)
    const state = { grid, score: 0, moves: 0, level: 1, target: targetFor(1) }
    const seq = [0.5, 0.5, 0.5, 0.11, 0.22, 0.66]
    let ci = 0
    const rng = () => seq[Math.min(ci++, seq.length - 1)]
    const r = applySwap(state, { x: 0, y: 7 }, { x: 1, y: 7 }, rng)
    expect(r).not.toBeNull()
    expect(r!.cascade).toBe(2)
    expect(r!.cleared).toBe(8)
    expect(r!.state.score).toBe(160)
    expect(findMatches(r!.state.grid).size).toBe(0)
  })
})

describe("消消乐 / 死局与关卡", () => {
  it("死局棋盘无可消交换", () => {
    // 4×4 交替盘：任意相邻交换都最多形成两连
    const small = [
      [1, 2, 1, 2],
      [3, 4, 3, 4],
      [1, 2, 1, 2],
      [3, 4, 3, 4]
    ]
    const grid = Array.from({ length: GR }, () => new Array(GC).fill(0))
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) grid[y][x] = small[y][x]
    const state = { grid, score: 0, moves: 0, level: 1, target: targetFor(1) }
    expect(findMatches(grid).size).toBe(0)
    expect(hasMoves(state)).toBe(false)
  })

  it("shuffleBoard 重排后无初始三连且存在可消交换", () => {
    const small = [
      [1, 2, 1, 2],
      [3, 4, 3, 4],
      [1, 2, 1, 2],
      [3, 4, 3, 4]
    ]
    const grid = Array.from({ length: GR }, () => new Array(GC).fill(0))
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) grid[y][x] = small[y][x]
    const state = { grid, score: 0, moves: 0, level: 1, target: targetFor(1) }
    let seed = 7
    const rng = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    const next = shuffleBoard(state, rng, 30)
    expect(findMatches(next.grid).size).toBe(0)
    expect(hasMoves(next)).toBe(true)
    // 宝石多重集不变
    const before = grid.flat().filter((v) => v > 0).sort((a, b) => a - b)
    const after = next.grid.flat().filter((v) => v > 0).sort((a, b) => a - b)
    expect(after).toEqual(before)
  })

  it("正常棋盘存在可消交换", () => {
    const state = createGame(lcg(8))
    expect(hasMoves(state)).toBe(true)
  })

  it("达到目标分数判通关，nextLevel 提升目标", () => {
    let s = createGame(() => 0.5, 1)
    expect(isTargetReached(s)).toBe(false)
    s = { ...s, score: s.target }
    expect(isTargetReached(s)).toBe(true)
    const nxt = nextLevel(s, () => 0.5)
    expect(nxt.level).toBe(2)
    expect(nxt.target).toBe(targetFor(2))
    expect(nxt.score).toBe(0)
  })

  it("swapCells 不修改原棋盘", () => {
    const grid = createBoard(lcg(12))
    const before = clone(grid)
    swapCells(grid, { x: 0, y: 0 }, { x: 1, y: 0 })
    expect(grid).toEqual(before)
  })
})

function clone(grid: number[][]): number[][] {
  return grid.map((row) => [...row])
}
