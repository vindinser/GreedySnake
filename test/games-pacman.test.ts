import { describe, it, expect } from "vitest"
import {
  parseMap,
  movePlayer,
  eatAt,
  dotCount,
  isWin,
  isLose,
  bfsFirstStep,
  ghostNext,
  ghostToStart,
  stepGhost,
  tickVulnerable
} from "../src/games/pacman/logic"

const MAP = [
  "###############",
  "#.............#",
  "#.@..........G#",
  "#.............#",
  "#.....o.......#",
  "#.............#",
  "##.#########.##",
  "#.............#",
  "#.......o.....#",
  "#.............#",
  "##.#########.##",
  "#.............#",
  "#.G...........#",
  "###############"
]

describe("吃豆人 / parseMap", () => {
  it("尺寸、玩家与幽灵位置正确", () => {
    const s = parseMap(MAP)
    expect(s.cols).toBe(15)
    expect(s.rows).toBe(14)
    expect(s.player).toEqual({ x: 2, y: 2 })
    expect(s.ghosts.length).toBe(2)
    expect(s.ghosts[0]).toEqual({ x: 13, y: 2 })
    expect(s.ghosts[1]).toEqual({ x: 2, y: 12 })
  })

  it("豆数统计", () => {
    const s = parseMap(MAP)
    const n = dotCount(s)
    expect(n).toBeGreaterThan(40)
  })
})

describe("吃豆人 / 移动与吃豆", () => {
  it("玩家可移动到空/豆格", () => {
    const s = parseMap(MAP)
    const next = movePlayer(s, "right")
    expect(next).not.toBeNull()
    expect(next!.player).toEqual({ x: 3, y: 2 })
  })

  it("撞墙返回 null", () => {
    const s = parseMap(MAP)
    // 把玩家放到 (1,2)，向左即撞墙 (0,2)
    const moved = movePlayer(s, "left")!
    const atWall = { ...moved, player: { x: 1, y: 2 } }
    expect(movePlayer(atWall, "left")).toBeNull()
  })

  it("吃小豆 +10 且豆被清除", () => {
    const s = parseMap(MAP)
    const next = movePlayer(s, "right")
    const eaten = eatAt(next!, 3, 2)
    expect(eaten.gained).toBe(10)
    expect(eaten.state.grid[2][3]).toBe(" ")
  })

  it("吃大豆 +50 并进入无敌", () => {
    const s = parseMap(MAP)
    const eaten = eatAt(s, 6, 4)
    expect(eaten.gained).toBe(50)
    expect(eaten.state.vulnerable).toBe(7)
  })
})

describe("吃豆人 / 胜负", () => {
  it("豆清零即胜", () => {
    const s = parseMap(MAP)
    expect(isWin(s)).toBe(false)
    const empty = { ...s, grid: s.grid.map((row) => row.map(() => " " as import("../src/games/pacman/logic").Cell)) }
    expect(isWin(empty)).toBe(true)
  })

  it("幽灵同格且非无敌即输", () => {
    const s = parseMap(MAP)
    const caught = { ...s, ghosts: [{ x: 2, y: 2 }] }
    expect(isLose(caught)).toBe(true)
    expect(isLose({ ...caught, vulnerable: 5 })).toBe(false)
  })
})

describe("吃豆人 / 幽灵 AI", () => {
  it("BFS 找到朝玩家的第一步", () => {
    const s = parseMap(MAP)
    const dir = bfsFirstStep(s, { x: 13, y: 2 }, { x: 2, y: 2 })
    expect(dir).toBe("left")
  })

  it("不可达返回 null", () => {
    const s = parseMap(MAP)
    expect(bfsFirstStep(s, { x: 2, y: 2 }, { x: 0, y: 0 })).toBeNull()
  })

  it("近距幽灵朝玩家移动（BFS）", () => {
    const s = parseMap(MAP)
    const next = ghostNext(s, { x: 5, y: 2 }, () => 0.5)
    expect(next).toEqual({ x: 4, y: 2 })
  })

  it("远距幽灵随机合法移动", () => {
    const s = parseMap(MAP)
    const next = ghostNext(s, { x: 2, y: 12 }, () => 0.0)
    // 第一个合法邻居（按上/下/左/右顺序）
    expect(next.x).toBe(2)
    expect(next.y).toBe(11)
  })
})

describe("吃豆人 / 幽灵推进", () => {
  it("stepGhost 移动指定幽灵", () => {
    const s = parseMap(MAP)
    const s2 = { ...s, ghosts: [{ x: 5, y: 2 }, s.ghosts[1]] }
    const next = stepGhost(s2, 0, () => 0.5)
    expect(next.ghosts[0]).toEqual({ x: 4, y: 2 })
    expect(next.ghosts[1]).toEqual(s2.ghosts[1])
  })

  it("ghostToStart 把幽灵送回起点", () => {
    const s = parseMap(MAP)
    const next = ghostToStart(s, 0, { x: 0, y: 0 })
    expect(next.ghosts[0]).toEqual({ x: 0, y: 0 })
  })

  it("tickVulnerable 倒计时", () => {
    const s = parseMap(MAP)
    const s2 = { ...s, vulnerable: 5 }
    expect(tickVulnerable(s2, 2).vulnerable).toBe(3)
    expect(tickVulnerable(s2, 10).vulnerable).toBe(0)
  })
})