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
  MOLE_LIFE_SECONDS,
  MOLE_RISE_SECONDS
} from "../src/games/whack3d/logic"

describe("3D打地鼠 / 状态与出洞", () => {
  it("初始 9 个洞都空、60 秒、未结束", () => {
    const s = createState()
    expect(s.holes.length).toBe(HOLE_COUNT)
    expect(s.holes.every((h) => !h.mole)).toBe(true)
    expect(s.timeLeft).toBe(GAME_SECONDS)
    expect(s.over).toBe(false)
  })

  it("spawnMole 选空洞放地鼠，冒头进度为 0", () => {
    const s = createState()
    const next = spawnMole(s, () => 0.5)
    const active = next.holes.filter((h) => h.mole)
    expect(active.length).toBe(1)
    expect(active[0].rise).toBe(0)
    expect(active[0].remaining).toBe(MOLE_LIFE_SECONDS)
    expect(s.holes.every((h) => !h.mole)).toBe(true)
  })

  it("冒头动画在 MOLE_RISE_SECONDS 内完成", () => {
    let s = createState()
    s = spawnMole(s, () => 0.5)
    const idx = s.holes.findIndex((h) => h.mole)
    const aged = step(s, MOLE_RISE_SECONDS)
    expect(aged.holes[idx].rise).toBe(1)
  })
})

describe("3D打地鼠 / 命中与连击", () => {
  it("命中地鼠得分并退场", () => {
    let s = createState()
    s = spawnMole(s, () => 0.5)
    const idx = s.holes.findIndex((h) => h.mole)
    const hit = hitMole(s, idx)
    expect(hit.score).toBe(10)
    expect(hit.holes[idx].mole).toBe(false)
    expect(hit.combo).toBe(1)
  })

  it("空洞不计分", () => {
    const s = createState()
    expect(hitMole(s, 0) === s).toBe(true)
  })

  it("连击窗口内倍率递增", () => {
    let s = createState()
    s = spawnMole(s, () => 0.5)
    const a1 = s.holes.findIndex((h) => h.mole)
    let hit = hitMole(s, a1)
    s = { ...hit, comboTimer: 0.5 }
    s = spawnMole(s, () => 0.5)
    const a2 = s.holes.findIndex((h) => h.mole)
    const h2 = hitMole(s, a2)
    expect(h2.combo).toBe(2)
    expect(h2.score).toBe(30)
  })
})

describe("3D打地鼠 / 计时与节奏", () => {
  it("地鼠停留时间到自动退场", () => {
    let s = createState()
    s = spawnMole(s, () => 0.5)
    const aged = step(s, MOLE_LIFE_SECONDS + 0.1)
    expect(aged.holes.every((h) => !h.mole)).toBe(true)
  })

  it("倒计时归零结束", () => {
    const s = createState()
    const ended = step(s, GAME_SECONDS + 1)
    expect(ended.over).toBe(true)
    expect(ended.timeLeft).toBe(0)
  })

  it("出洞间隔随时间收紧", () => {
    const s = createState()
    const early = nextSpawnInterval(s)
    const late = nextSpawnInterval({ ...s, timeLeft: 1 })
    expect(late).toBeLessThan(early)
  })

  it("isOver 判定", () => {
    const s = createState()
    expect(isOver(s)).toBe(false)
    expect(isOver({ ...s, over: true })).toBe(true)
  })
})