import { describe, it, expect } from "vitest"
import {
  createState,
  spawnMole,
  hitMole,
  step,
  nextSpawnInterval,
  isOver,
  HOLE_COUNT,
  GAME_SECONDS,
  MOLE_LIFE_SECONDS
} from "../src/games/whack/logic"

describe("打地鼠 / 状态与出洞", () => {
  it("初始 9 个洞都空、60 秒、未结束", () => {
    const s = createState(Math.random)
    expect(s.holes.length).toBe(HOLE_COUNT)
    expect(s.holes.every((h) => !h.mole)).toBe(true)
    expect(s.timeLeft).toBe(GAME_SECONDS)
    expect(s.over).toBe(false)
  })

  it("spawnMole 选空洞放地鼠（停留时间固定）", () => {
    const s = createState(Math.random)
    const next = spawnMole(s, Math.random)
    const active = next.holes.filter((h) => h.mole)
    expect(active.length).toBe(1)
    expect(active[0].remaining).toBe(MOLE_LIFE_SECONDS)
    expect(s.holes.every((h) => !h.mole)).toBe(true) // 原盘不变
  })

  it("全满时不再出地鼠", () => {
    const s = createState(() => 0.5)
    let state = s
    for (let i = 0; i < 9; i++) state = spawnMole(state, () => 0.5)
    expect(state.holes.filter((h) => h.mole).length).toBe(9)
    const again = spawnMole(state, () => 0.5)
    expect(again === state).toBe(true)
  })
})

describe("打地鼠 / 命中计分", () => {
  it("命中地鼠得分并让地鼠退场", () => {
    const s = createState(Math.random)
    const next = spawnMole(s, () => 0.5)
    const active = next.holes.findIndex((h) => h.mole)
    const hit = hitMole(next, active)
    expect(hit.score).toBe(10)
    expect(hit.holes[active].mole).toBe(false)
    expect(hit.combo).toBe(1)
  })

  it("空洞不计分", () => {
    const s = createState(Math.random)
    const hit = hitMole(s, 0)
    expect(hit === s).toBe(true)
  })

  it("连击窗口内连击倍率递增", () => {
    let s = createState(Math.random)
    s = spawnMole(s, () => 0.5)
    const a1 = s.holes.findIndex((h) => h.mole)
    const h1 = hitMole(s, a1)
    s = { ...h1, comboTimer: 0.5 }
    s = spawnMole(s, () => 0.5)
    const active = s.holes.findIndex((h) => h.mole)
    const h2 = hitMole(s, active)
    expect(h2.combo).toBe(2)
    expect(h2.score).toBe(30)
  })

  it("超窗口连击重置", () => {
    let s = createState(Math.random)
    s = spawnMole(s, () => 0.5)
    let hit = hitMole(s, 0)
    const aged = step({ ...hit, comboTimer: 2 }, 3)
    expect(aged.comboTimer).toBe(0)
    aged.holes.forEach((h) => (h.mole = false))
    const fresh = spawnMole(aged, () => 0.5)
    const active = fresh.holes.findIndex((h) => h.mole)
    const h2 = hitMole(fresh, active)
    expect(h2.combo).toBe(1)
  })
})

describe("打地鼠 / 计时与节奏", () => {
  it("倒计时归零结束游戏", () => {
    const s = createState(Math.random)
    const aged = step(s, 2)
    expect(aged.timeLeft).toBe(GAME_SECONDS - 2)
    const ended = step(s, GAME_SECONDS + 1)
    expect(ended.over).toBe(true)
    expect(ended.timeLeft).toBe(0)
  })

  it("地鼠停留时间到自动退场", () => {
    let s = createState(Math.random)
    s = spawnMole(s, () => 0.5)
    const aged = step(s, MOLE_LIFE_SECONDS + 0.1)
    expect(aged.holes.every((h) => !h.mole)).toBe(true)
  })

  it("出洞间隔随时间收紧", () => {
    const s = createState(Math.random)
    const early = nextSpawnInterval(s)
    const late = nextSpawnInterval({ ...s, timeLeft: 1 })
    expect(late).toBeLessThan(early)
    expect(nextSpawnInterval(s)).toBeGreaterThan(0.4)
  })

  it("isOver 判定", () => {
    const s = createState(Math.random)
    expect(isOver(s)).toBe(false)
    expect(isOver({ ...s, over: true })).toBe(true)
  })
})