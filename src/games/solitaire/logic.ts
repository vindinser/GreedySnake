
// 纸牌接龙（Klondike）：发牌 / 移动规则 / 胜利判定纯逻辑，不碰 DOM
// 牌编号 0..51：花色 = n % 4（0 红桃 1 黑桃 2 梅花 3 方块），点数 = floor(n / 4) + 1（1=A）

export const SUIT_COUNT = 4
export const RANK_COUNT = 13

export type SuitKey = "heart" | "spade" | "club" | "diamond"

export interface Card {
  id: number
  suit: SuitKey
  rank: number // 1=A .. 13=K
  faceUp: boolean
}

export interface KlondikeState {
  stock: Card[] // 牌库（面朝下）
  waste: Card[] // 翻牌区
  foundations: Card[][] // 四个基础堆
  tableau: Card[][] // 七列
}

export function cardSuit(card: number): SuitKey {
  return (["heart", "spade", "club", "diamond"] as SuitKey[])[card % SUIT_COUNT]
}

export function isRed(suit: SuitKey): boolean {
  return suit === "heart" || suit === "diamond"
}

export function makeDeck(): Card[] {
  const deck: Card[] = []
  for (let n = 0; n < 52; n++) {
    deck.push({ id: n, suit: cardSuit(n), rank: Math.floor(n / SUIT_COUNT) + 1, faceUp: false })
  }
  return deck
}

export type Rng = () => number

export function shuffleDeck(deck: Card[], rng: Rng = Math.random): Card[] {
  const next = deck.slice()
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = next[i]
    next[i] = next[j]
    next[j] = tmp
  }
  return next
}

export function deal(rng: Rng): KlondikeState {
  const deck = shuffleDeck(makeDeck(), rng)
  const tableau: Card[][] = []
  let idx = 0
  for (let col = 0; col < 7; col++) {
    const column: Card[] = []
    for (let row = 0; row <= col; row++) {
      const card = { ...deck[idx], faceUp: row === col }
      idx++
      column.push(card)
    }
    tableau.push(column)
  }
  const stock = deck.slice(idx).map((c) => ({ ...c, faceUp: false }))
  return {
    stock,
    waste: [],
    foundations: [[], [], [], []],
    tableau
  }
}

export function cloneState(state: KlondikeState): KlondikeState {
  return {
    stock: state.stock.map((c) => ({ ...c })),
    waste: state.waste.map((c) => ({ ...c })),
    foundations: state.foundations.map((pile) => pile.map((c) => ({ ...c }))),
    tableau: state.tableau.map((column) => column.map((c) => ({ ...c })))
  }
}

// 翻牌库顶一张到 waste
export function drawStock(state: KlondikeState): KlondikeState {
  if (state.stock.length === 0) {
    // 废牌回收（保持顺序）
    if (state.waste.length === 0) return state
    const stock = state.waste.slice().reverse().map((c) => ({ ...c, faceUp: false }))
    return { ...state, stock, waste: [] }
  }
  const stock = state.stock.slice(0, -1)
  const waste = [...state.waste, { ...state.stock[state.stock.length - 1], faceUp: true }]
  return { ...state, stock, waste }
}

// tableau 堆叠：降序 + 红黑交替
export function canStackOnTableau(moving: Card, target: Card | null): boolean {
  if (!target) return moving.rank === 13 // 空列只放 K
  if (!target.faceUp) return false
  if (moving.rank !== target.rank - 1) return false
  return isRed(moving.suit) !== isRed(target.suit)
}

// foundation 收牌：同花色升序 A 起步
export function canStackOnFoundation(card: Card, pile: Card[]): boolean {
  if (pile.length === 0) return card.rank === 1
  const top = pile[pile.length - 1]
  return card.suit === top.suit && card.rank === top.rank + 1
}

// waste 顶牌 → tableau
export function moveWasteToTableau(state: KlondikeState, col: number): KlondikeState {
  if (state.waste.length === 0) return state
  const card = state.waste[state.waste.length - 1]
  const column = state.tableau[col]
  if (!canStackOnTableau(card, column.length ? column[column.length - 1] : null)) return state
  const next = cloneState(state)
  next.waste = next.waste.slice(0, -1)
  next.tableau[col] = [...next.tableau[col], card]
  flipTop(next.tableau[col])
  return next
}

// waste 顶牌 → foundation
export function moveWasteToFoundation(state: KlondikeState, pile: number): KlondikeState {
  if (state.waste.length === 0) return state
  const card = state.waste[state.waste.length - 1]
  if (!canStackOnFoundation(card, state.foundations[pile])) return state
  const next = cloneState(state)
  next.waste = next.waste.slice(0, -1)
  next.foundations[pile] = [...next.foundations[pile], card]
  return next
}

// tableau 段移动（sourceCol 顶若干张 → targetCol）
export function moveTableauSegment(state: KlondikeState, sourceCol: number, count: number, targetCol: number): KlondikeState {
  const source = state.tableau[sourceCol]
  if (count < 1 || count > source.length) return state
  const segment = source.slice(-count)
  // 段内必须合法堆叠且全部面朝上
  for (let i = 1; i < segment.length; i++) {
    if (!segment[i].faceUp || !canStackOnTableau(segment[i], segment[i - 1])) return state
  }
  const target = state.tableau[targetCol]
  const anchor = target.length ? target[target.length - 1] : null
  if (!canStackOnTableau(segment[0], anchor)) return state
  if (sourceCol === targetCol) return state
  const next = cloneState(state)
  next.tableau[sourceCol] = next.tableau[sourceCol].slice(0, -count)
  next.tableau[targetCol] = [...next.tableau[targetCol], ...segment]
  flipTop(next.tableau[sourceCol])
  return next
}

// tableau 顶牌 → foundation
export function moveTableauTopToFoundation(state: KlondikeState, col: number, pile: number): KlondikeState {
  const column = state.tableau[col]
  if (column.length === 0) return state
  const card = column[column.length - 1]
  if (!card.faceUp || !canStackOnFoundation(card, state.foundations[pile])) return state
  const next = cloneState(state)
  next.tableau[col] = next.tableau[col].slice(0, -1)
  next.foundations[pile] = [...next.foundations[pile], card]
  flipTop(next.tableau[col])
  return next
}

// 翻开 tableau 列的新顶牌
export function flipTop(column: Card[]): void {
  if (column.length > 0 && !column[column.length - 1].faceUp) {
    column[column.length - 1].faceUp = true
  }
}

// 胜利：四个基础堆都到 K
export function isWin(state: KlondikeState): boolean {
  return state.foundations.every((pile) => pile.length === 13)
}

// 可自动收进 foundation 的 tableau 顶牌
export function autoFoundationMoves(state: KlondikeState): { col: number; pile: number }[] {
  const moves: { col: number; pile: number }[] = []
  for (let col = 0; col < 7; col++) {
    const column = state.tableau[col]
    if (column.length === 0) continue
    const card = column[column.length - 1]
    if (!card.faceUp) continue
    for (let pile = 0; pile < 4; pile++) {
      if (canStackOnFoundation(card, state.foundations[pile])) {
        moves.push({ col, pile })
        break
      }
    }
  }
  return moves
}
