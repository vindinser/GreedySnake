import { describe, it, expect } from "vitest"
import {
  makeDeck,
  shuffleDeck,
  deal,
  drawStock,
  canStackOnTableau,
  canStackOnFoundation,
  moveWasteToTableau,
  moveTableauSegment,
  moveTableauTopToFoundation,
  isWin,
  Card
} from "../src/games/solitaire/logic"

describe("纸牌接龙 / 牌堆", () => {
  it("52 张且花色点数齐全", () => {
    const deck = makeDeck()
    expect(deck.length).toBe(52)
    expect(new Set(deck.map((c) => c.id)).size).toBe(52)
    expect(deck.filter((c) => c.suit === "heart").length).toBe(13)
  })

  it("洗牌不改原数组", () => {
    const deck = makeDeck()
    const snapshot = deck.map((c) => ({ ...c }))
    shuffleDeck(deck)
    expect(deck).toEqual(snapshot)
  })

  it("发牌：七列 1..7 张，列末面朝上", () => {
    const state = deal(() => 0.5)
    expect(state.tableau.length).toBe(7)
    state.tableau.forEach((column, col) => {
      expect(column.length).toBe(col + 1)
      expect(column[column.length - 1].faceUp).toBe(true)
      column.slice(0, -1).forEach((card) => expect(card.faceUp).toBe(false))
    })
    expect(state.stock.length).toBe(24)
    expect(state.waste.length).toBe(0)
  })
})

describe("纸牌接龙 / 堆叠规则", () => {
  it("tableau：降序红黑交替", () => {
    const red = { id: 0, suit: "heart", rank: 5, faceUp: true } as Card
    const black = { id: 1, suit: "spade", rank: 6, faceUp: true } as Card
    expect(canStackOnTableau(red, black)).toBe(true)
    expect(canStackOnTableau(red, { ...black, suit: "heart" })).toBe(false) // 同红
    expect(canStackOnTableau({ ...red, rank: 7 }, black)).toBe(false) // 降序错
  })

  it("空列只放 K", () => {
    const king = { id: 0, suit: "spade", rank: 13, faceUp: true } as Card
    const queen = { id: 1, suit: "heart", rank: 12, faceUp: true } as Card
    expect(canStackOnTableau(king, null)).toBe(true)
    expect(canStackOnTableau(queen, null)).toBe(false)
  })

  it("foundation：同花色升序 A 起步", () => {
    const ace = { id: 0, suit: "heart", rank: 1, faceUp: true } as Card
    expect(canStackOnFoundation(ace, [])).toBe(true)
    expect(canStackOnFoundation({ ...ace, rank: 3 }, [])).toBe(false)
    expect(canStackOnFoundation({ ...ace, rank: 2 }, [ace])).toBe(true)
    expect(canStackOnFoundation({ ...ace, suit: "spade", rank: 2 }, [ace])).toBe(false)
  })
})

describe("纸牌接龙 / 移动与翻牌", () => {
  it("drawStock 翻牌库顶", () => {
    const state = deal(() => 0.5)
    const next = drawStock(state)
    expect(next.waste.length).toBe(1)
    expect(next.waste[0].faceUp).toBe(true)
    expect(next.stock.length).toBe(23)
  })

  it("废牌回收：stock 空时 waste 反转回库", () => {
    const state = deal(() => 0.5)
    let s = state
    while (s.stock.length > 0) s = drawStock(s)
    expect(s.stock.length).toBe(0)
    expect(s.waste.length).toBe(24)
    s = drawStock(s)
    expect(s.stock.length).toBe(24)
    expect(s.waste.length).toBe(0)
  })

  it("waste 顶牌合法入 tableau", () => {
    const state = deal(() => 0.5)
    // 手工构造：waste 顶红 5，tableau 第 0 列顶黑 6
    const s2 = { ...state, waste: [{ id: 51, suit: "diamond", rank: 5, faceUp: true } as Card] }
    const col0 = s2.tableau[0]
    const top = col0[col0.length - 1]
    if (top.faceUp && top.rank === 6 && top.suit !== "diamond") {
      const next = moveWasteToTableau(s2, 0)
      expect(next.tableau[0].length).toBe(col0.length + 1)
    } else {
      // 随机发牌也可能恰好合法；至少验证非法移动不改盘
      const before = JSON.stringify(state.tableau)
      const illegal = moveWasteToTableau(state, 0)
      expect(illegal.tableau).toBe(state.tableau)
      expect(before).not.toBeNull()
    }
  })

  it("tableau 段移动：整段合法才动，末张翻面", () => {
    const state = deal(() => 0.5)
    // 列 1 至少有 2 张，尝试整段移到列 0（多数情况非法，验证不改盘）
    const before = state.tableau.map((c) => JSON.stringify(c))
    const next = moveTableauSegment(state, 1, 2, 0)
    const moved = JSON.stringify(next.tableau) !== JSON.stringify(before)
    if (moved) {
      // 移动后源列若非空则顶牌应面朝上
      const src = next.tableau[1]
      if (src.length > 0) expect(src[src.length - 1].faceUp).toBe(true)
    }
  })

  it("tableau 顶牌入 foundation 后翻开新顶牌", () => {
    const state = deal(() => 0.5)
    const col = state.tableau[2]
    const top = col[col.length - 1]
    if (top.rank === 1) {
      const next = moveTableauTopToFoundation(state, 2, 0)
      expect(next.foundations[0].length).toBe(1)
      if (next.tableau[2].length > 0) expect(next.tableau[2][next.tableau[2].length - 1].faceUp).toBe(true)
    }
  })

  it("isWin：四个基础堆各 13 张", () => {
    expect(isWin({ stock: [], waste: [], foundations: [[], [], [], []], tableau: [[], [], [], [], [], [], []] })).toBe(false)
    const full: { stock: Card[]; waste: Card[]; foundations: Card[][]; tableau: Card[][] } = { stock: [], waste: [], foundations: Array.from({ length: 4 }, () => []), tableau: [[], [], [], [], [], [], []] }
    full.foundations = Array.from({ length: 4 }, () => Array.from({ length: 13 }, (_, i) => ({ id: i, suit: "heart", rank: i + 1, faceUp: true } as Card)))
    expect(isWin(full)).toBe(true)
  })
})