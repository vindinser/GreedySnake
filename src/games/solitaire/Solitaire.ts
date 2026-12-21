
import { GameLoop } from "../../core/loop"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import { createCardFace, CARD_SUITS } from "../../ui/cardFace"
import {
  deal,
  drawStock,
  moveWasteToTableau,
  moveWasteToFoundation,
  moveTableauSegment,
  moveTableauTopToFoundation,
  autoFoundationMoves,
  isWin,
  flipTop,
  KlondikeState,
  Card
} from "./logic"
import mountConsole from "./template"

const BEST_KEY = "solitaire.best"

export default class Solitaire {
  private container: HTMLElement
  private topEl!: HTMLElement
  private boardEl!: HTMLElement
  private movesEl!: HTMLElement
  private timeEl!: HTMLElement
  private overlayEl!: HTMLElement
  private nextBtn!: HTMLButtonElement

  private state!: KlondikeState
  private moves = 0
  private elapsed = 0
  private over = false
  private loop!: GameLoop
  private disposers: (() => void)[] = []
  private drag: { source: "waste" | "tableau"; col: number; count: number } | null = null

  constructor(container: HTMLElement) {
    this.container = container
    mountConsole(container)
    this.cacheElements()
    this.newGame()
    this.bindInput()
    this.bindPointer()

    this.loop = new GameLoop({
      update: (dt) => this.update(dt)
    })
    this.loop.start()
  }

  private cacheElements(): void {
    this.topEl = this.container.querySelector(".st-top")!
    this.boardEl = this.container.querySelector(".st-board")!
    this.movesEl = this.container.querySelector(".st-moves strong")!
    this.timeEl = this.container.querySelector(".st-time")!
    this.overlayEl = this.container.querySelector(".st-overlay")!
    this.nextBtn = this.container.querySelector(".st-next")!
  }

  private newGame(): void {
    this.state = deal(Math.random)
    this.moves = 0
    this.elapsed = 0
    this.over = false
    this.overlayEl.hidden = true
    this.render()
  }

  private bindInput(): void {
    const press = (selector: string, fn: () => void) => {
      const key = this.container.querySelector<HTMLElement>(selector)
      if (!key) return
      const down = (event: Event) => {
        event.preventDefault()
        fn()
      }
      key.addEventListener("pointerdown", down)
      this.disposers.push(() => key.removeEventListener("pointerdown", down))
    }
    press('.cn-key[data-hold="draw"]', () => this.draw())
    press('.cn-key[data-hold="new"]', () => this.newGame())
    this.nextBtn.addEventListener("click", () => this.newGame())
    this.disposers.push(() => this.nextBtn.removeEventListener("click", () => this.newGame()))
  }

  private draw(): void {
    if (this.over) return
    this.state = drawStock(this.state)
    audio.play("flip")
    this.moves++
    this.autoCollect()
    this.render()
  }

  private autoCollect(): void {
    // 自动把可收的 tableau 顶牌收进 foundation
    let changed = true
    while (changed) {
      changed = false
      for (const move of autoFoundationMoves(this.state)) {
        this.state = moveTableauTopToFoundation(this.state, move.col, move.pile)
        changed = true
      }
    }
  }

  // pointer 拖拽：起点记录，抬起时按落点尝试移动
  private bindPointer(): void {
    const onDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement
      const cardEl = target.closest(".st-card") as HTMLElement | null
      if (!cardEl) return
      const source = cardEl.dataset.source as "waste" | "tableau" | null
      if (!source) return
      const col = source === "tableau" ? Number(cardEl.dataset.col || 0) : -1
      const count = source === "tableau" ? Number(cardEl.dataset.count || 1) : 1
      this.drag = { source, col, count }
      cardEl.classList.add("moving")
      event.preventDefault()
    }
    const onMove = (event: PointerEvent) => {
      // 拖动视觉跟随可后续扩展；当前简化处理
    }
    const onUp = (event: PointerEvent) => {
      const drag = this.drag
      this.drag = null
      if (!drag) return
      const target = document.elementFromPoint(event.clientX, event.clientY)
      const slot = target?.closest("[data-drop]") as HTMLElement | null
      if (!slot) return
      const drop = slot.dataset.drop || ""
      this.tryMove(drag, drop, Number(slot.dataset.col || 0), Number(slot.dataset.pile || 0))
    }
    this.container.addEventListener("pointerdown", onDown)
    this.container.addEventListener("pointerup", onUp)
    this.disposers.push(() => {
      this.container.removeEventListener("pointerdown", onDown)
      this.container.removeEventListener("pointerup", onUp)
    })
  }

  private tryMove(drag: { source: "waste" | "tableau"; col: number; count: number }, drop: string, col: number, pile: number): void {
    if (this.over) return
    let next = this.state
    if (drag.source === "waste") {
      if (drop === "tableau") next = moveWasteToTableau(next, col)
      else if (drop === "foundation") next = moveWasteToFoundation(next, pile)
    } else if (drag.source === "tableau") {
      if (drop === "tableau") next = moveTableauSegment(next, drag.col, drag.count, col)
      else if (drop === "foundation" && drag.count === 1) next = moveTableauTopToFoundation(next, drag.col, pile)
    }
    if (next === this.state) {
      audio.play("error")
      return
    }
    this.state = next
    this.moves++
    audio.play("place")
    this.autoCollect()
    if (isWin(this.state)) {
      this.over = true
      audio.play("win")
      this.saveBest()
      this.overlayEl.hidden = false
    }
    this.render()
  }

  private update(dt: number): void {
    if (!this.over) this.elapsed += dt
    this.timeEl.textContent = this.formatTime(this.elapsed)
  }

  private formatTime(seconds: number): string {
    const s = Math.floor(seconds)
    const m = Math.floor(s / 60)
    return (m < 10 ? "0" + m : m) + ":" + (s % 60 < 10 ? "0" + (s % 60) : s % 60)
  }

  private render(): void {
    this.movesEl.textContent = String(this.moves)
    this.renderTop()
    this.renderBoard()
  }

  private renderTop(): void {
    this.topEl.innerHTML = ""
    const left = document.createElement("div")
    left.className = "st-left"
    // stock
    const stockSlot = document.createElement("div")
    stockSlot.className = "st-slot stock"
    stockSlot.dataset.drop = "stock"
    stockSlot.addEventListener("pointerdown", (e) => { e.preventDefault(); this.draw() })
    if (this.state.stock.length > 0) {
      const back = document.createElement("div")
      back.className = "st-card back"
      stockSlot.appendChild(back)
    }
    left.appendChild(stockSlot)
    // waste
    const wasteSlot = document.createElement("div")
    wasteSlot.className = "st-slot"
    wasteSlot.dataset.drop = "waste"
    if (this.state.waste.length > 0) {
      const top = this.state.waste[this.state.waste.length - 1]
      const card = this.makeCard(top, "waste")
      wasteSlot.appendChild(card)
    } else {
      wasteSlot.classList.add("empty")
    }
    left.appendChild(wasteSlot)
    this.topEl.appendChild(left)

    const foundations = document.createElement("div")
    foundations.className = "st-foundations"
    for (let pile = 0; pile < 4; pile++) {
      const slot = document.createElement("div")
      slot.className = "st-slot foundation"
      slot.dataset.drop = "foundation"
      slot.dataset.pile = String(pile)
      const pileCards = this.state.foundations[pile]
      if (pileCards.length > 0) {
        const top = pileCards[pileCards.length - 1]
        const card = this.makeCard(top, "foundation")
        slot.appendChild(card)
      }
      foundations.appendChild(slot)
    }
    this.topEl.appendChild(foundations)
  }

  private renderBoard(): void {
    this.boardEl.innerHTML = ""
    for (let col = 0; col < 7; col++) {
      const column = document.createElement("div")
      column.className = "st-col"
      column.dataset.drop = "tableau"
      column.dataset.col = String(col)
      const cards = this.state.tableau[col]
      cards.forEach((card, i) => {
        const el = this.makeCard(card, "tableau")
        el.dataset.col = String(col)
        el.dataset.count = String(cards.length - i)
        el.style.marginTop = i === 0 ? "0" : "-58%"
        column.appendChild(el)
      })
      if (cards.length === 0) {
        const empty = document.createElement("div")
        empty.className = "st-slot"
        column.appendChild(empty)
      }
      this.boardEl.appendChild(column)
    }
  }

  private makeCard(card: Card, source: "waste" | "foundation" | "tableau"): HTMLElement {
    const suit = CARD_SUITS.find((s) => s.key === card.suit)!
    const face = createCardFace(suit, card.rank === 1 ? "A" : card.rank === 11 ? "J" : card.rank === 12 ? "Q" : card.rank === 13 ? "K" : String(card.rank), "st-card")
    if (!card.faceUp) face.classList.add("back")
    face.dataset.source = source
    face.dataset.ids = String(card.id)
    return face
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.moves < best) storage.set(BEST_KEY, this.moves)
  }

  destroy(): void {
    this.loop.stop()
    this.disposers.forEach((d) => d())
    this.disposers = []
    this.container.innerHTML = ""
  }
}
