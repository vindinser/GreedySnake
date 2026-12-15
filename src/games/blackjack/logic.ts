
// 21点：牌堆 / 点数 / 爆牌 / Blackjack / 庄家行为纯逻辑，不碰 DOM
// 牌用 0..51 的编号：花色 = n % 4（0 红桃 1 黑桃 2 梅花 3 方块），点数 = floor(n / 4)（0=A … 12=K）

export const SUIT_COUNT = 4;
export const RANK_COUNT = 13;
export const DECK_SIZE = SUIT_COUNT * RANK_COUNT;

export type Rng = () => number;

// 生成一副洗前的牌堆（0..51）
export function buildDeck(): number[] {
  const deck: number[] = []
  for (let n = 0; n < DECK_SIZE; n++) deck.push(n)
  return deck
}

// Fisher-Yates 洗牌（纯函数：不改原数组；rng 可注入便于测试）
export function shuffleDeck(deck: number[], rng: Rng = Math.random): number[] {
  const next = deck.slice()
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = next[i]
    next[i] = next[j]
    next[j] = tmp
  }
  return next
}

// 发 n 张（不越界；不够返回现有长度）
export function deal(deck: number[], n: number): number[] {
  const cards: number[] = []
  for (let i = 0; i < n && deck.length > 0; i++) cards.push(deck.shift()!)
  return cards
}

// 点数字符串 A~K
export function cardRank(card: number): string {
  return ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"][Math.floor(card / SUIT_COUNT)]
}

// 花色键
export function cardSuit(card: number): string {
  return ["heart", "spade", "club", "diamond"][card % SUIT_COUNT]
}

// 牌的基础点数（ Ace 记 11，由 handTotal 统一调整）
export function cardBaseValue(card: number): number {
  const rank = Math.floor(card / SUIT_COUNT)
  if (rank === 0) return 11
  if (rank >= 9) return 10
  return rank + 1
}

export interface HandTotal {
  total: number
  soft: boolean // 有一个 A 按 11 计
}

// 手牌点数：A 弹性（爆 21 时降为 1）
export function handTotal(cards: number[]): HandTotal {
  let total = 0
  let aces = 0
  for (const card of cards) {
    total += cardBaseValue(card)
    if (cardBaseValue(card) === 11) aces++
  }
  let soft = aces > 0
  while (total > 21 && aces > 0) {
    total -= 10
    aces--
  }
  if (aces === 0) soft = false
  return { total, soft }
}

export function isBust(total: number): boolean {
  return total > 21
}

// Blackjack：首两张即 21（A + 10 点牌）
export function isBlackjack(cards: number[]): boolean {
  return cards.length === 2 && handTotal(cards).total === 21
}

// 庄家规则：点数 < 17 必须要牌（软 17 也继续要）
export function dealerShouldHit(cards: number[]): boolean {
  return handTotal(cards).total < 17
}

export type Outcome = "blackjack" | "win" | "lose" | "push"

// 结算（在玩家停牌后调用；输入双方最后手牌）
export function resolveOutcome(player: number[], dealer: number[]): Outcome {
  const playerTotal = handTotal(player).total
  if (isBust(playerTotal)) return "lose"
  const dealerTotal = handTotal(dealer).total
  if (isBust(dealerTotal)) return "win"
  if (playerTotal > dealerTotal) return "win"
  if (playerTotal < dealerTotal) return "lose"
  return "push"
}
