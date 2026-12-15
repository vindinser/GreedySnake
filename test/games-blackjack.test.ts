import { describe, it, expect } from "vitest"
import {
  buildDeck,
  shuffleDeck,
  deal,
  cardRank,
  cardSuit,
  cardBaseValue,
  handTotal,
  isBust,
  isBlackjack,
  dealerShouldHit,
  resolveOutcome
} from "../src/games/blackjack/logic"

// 牌编号：花色 = n % 4，点数 = floor(n / 4)：0=A 1=2 … 8=9 9=10 10=J 11=Q 12=K
const A = 0
const TWO = 4
const FIVE = 16
const SIX = 20
const NINE = 32
const TEN = 36
const KING = 48

describe("21点 / buildDeck", () => {
  it("52 张且唯一", () => {
    const deck = buildDeck()
    expect(deck.length).toBe(52)
    expect(new Set(deck).size).toBe(52)
  })

  it("洗牌不改原数组（纯函数）", () => {
    const deck = buildDeck()
    const snapshot = deck.slice()
    shuffleDeck(deck)
    expect(deck).toEqual(snapshot)
  })

  it("洗牌保持牌集合不变", () => {
    const deck = buildDeck()
    const next = shuffleDeck(deck, () => 0.5)
    expect(next.slice().sort((a, b) => a - b)).toEqual(deck.slice().sort((a, b) => a - b))
  })

  it("发牌越界返回空", () => {
    expect(deal(buildDeck(), 52).length).toBe(52)
    expect(deal(buildDeck(), 53).length).toBe(52)
  })
})

describe("21点 / 点数与爆牌", () => {
  it("A 记 11（软 21：A + 10）", () => {
    expect(cardBaseValue(A)).toBe(11)
    expect(handTotal([A, TEN])).toEqual({ total: 21, soft: true })
  })

  it("A 爆 21 时降为 1（A+A+9 = 21 软）", () => {
    expect(handTotal([A, A, NINE])).toEqual({ total: 21, soft: true })
  })

  it("J/Q/K 记 10", () => {
    expect(cardBaseValue(TEN)).toBe(10)
    expect(cardBaseValue(KING)).toBe(10)
  })

  it("爆牌判定", () => {
    expect(isBust(22)).toBe(true)
    expect(isBust(21)).toBe(false)
  })

  it("Blackjack：A + 10 点牌", () => {
    expect(isBlackjack([A, TEN])).toBe(true)
    expect(isBlackjack([A, NINE])).toBe(false)
    expect(isBlackjack([A, TEN, TWO])).toBe(false)
  })
})

describe("21点 / 庄家规则", () => {
  it("软 16 必须要牌，17 停牌", () => {
    expect(dealerShouldHit([A, FIVE])).toBe(true)
    expect(dealerShouldHit([A, SIX])).toBe(false)
  })

  it("硬 16（10+5+1）必须要牌", () => {
    expect(dealerShouldHit([TEN, FIVE, A])).toBe(true)
  })
})

describe("21点 / 结算", () => {
  it("玩家爆牌直接输", () => {
    expect(resolveOutcome([A, NINE, NINE, NINE], [TEN, FIVE])).toBe("lose")
  })

  it("庄家爆牌玩家赢", () => {
    expect(resolveOutcome([TEN, FIVE], [A, NINE, NINE, NINE])).toBe("win")
  })

  it("点数大者赢", () => {
    expect(resolveOutcome([NINE, NINE], [TEN, FIVE])).toBe("win")
    expect(resolveOutcome([TEN, FIVE], [NINE, NINE])).toBe("lose")
  })

  it("平局：双方同为 15", () => {
    expect(resolveOutcome([NINE, SIX], [TEN, FIVE])).toBe("push")
  })

  it("牌面与花色解析", () => {
    expect(cardRank(A)).toBe("A")
    expect(cardRank(KING)).toBe("K")
    expect(cardSuit(A)).toBe("heart")
    expect(cardSuit(1)).toBe("spade")
  })
})