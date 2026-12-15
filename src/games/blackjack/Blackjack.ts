
import { InputManager } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import { createCardFace, CARD_SUITS } from "../../ui/cardFace"
import {
  buildDeck,
  shuffleDeck,
  deal,
  cardRank,
  cardSuit,
  handTotal,
  isBust,
  isBlackjack,
  dealerShouldHit,
  resolveOutcome,
  Outcome
} from "./logic"
import mountConsole from "./template"

const BEST_KEY = "blackjack.best"
const START_CHIPS = 1000
const BET = 100

export default class Blackjack {
  private container: HTMLElement
  private dealerEl!: HTMLElement
  private playerEl!: HTMLElement
  private chipsEl!: HTMLElement
  private messageEl!: HTMLElement
  private deck: number[] = []
  private playerHand: number[] = []
  private dealerHand: number[] = []
  private dealerRevealed = true
  private phase: "bet" | "playing" | "over" = "bet"
  private chips = START_CHIPS
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement) {
    this.container = container
    mountConsole(container)
    this.cacheElements()
    this.bindInput()
    this.render()
  }

  private cacheElements(): void {
    this.dealerEl = this.container.querySelector(".bj-dealer")!
    this.playerEl = this.container.querySelector(".bj-player")!
    this.chipsEl = this.container.querySelector(".bj-chips strong")!
    this.messageEl = this.container.querySelector(".bj-message")!
  }

  private bindInput(): void {
    const input = new InputManager(this.container)
    this.disposers.push(input.onKey("Enter", () => this.startRound()))
    this.disposers.push(input.onKey("h", () => this.hit()))
    this.disposers.push(input.onKey("H", () => this.hit()))
    this.disposers.push(input.onKey("s", () => this.stand()))
    this.disposers.push(input.onKey("S", () => this.stand()))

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

    press('.cn-key[data-action="start"]', () => this.startRound())
    press('.cn-key[data-hold="hit"]', () => this.hit())
    press('.cn-key[data-hold="stand"]', () => this.stand())
  }

  private startRound(): void {
    if (this.phase !== "bet" && this.phase !== "over") return
    if (this.chips < BET) {
      this.messageEl.textContent = "筹码不足，重置中…"
      this.chips = START_CHIPS
      this.saveBest()
      this.render()
      return
    }
    this.chips -= BET
    this.deck = shuffleDeck(buildDeck())
    this.playerHand = deal(this.deck, 2)
    this.dealerHand = deal(this.deck, 2)
    this.dealerRevealed = false
    this.phase = "playing"
    audio.play("coin")
    this.render()

    // 开局 Blackjack 判定
    if (isBlackjack(this.playerHand) || isBlackjack(this.dealerHand)) {
      this.dealerRevealed = true
      this.finish()
    }
  }

  private hit(): void {
    if (this.phase !== "playing") return
    this.playerHand = [...this.playerHand, ...deal(this.deck, 1)]
    audio.play("flip")
    this.render()
    if (isBust(handTotal(this.playerHand).total)) {
      this.dealerRevealed = true
      this.finish()
    }
  }

  private stand(): void {
    if (this.phase !== "playing") return
    this.dealerPlay()
  }

  // 庄家要牌直到 >= 17
  private dealerPlay(): void {
    this.dealerRevealed = true
    const step = () => {
      if (dealerShouldHit(this.dealerHand)) {
        this.dealerHand = [...this.dealerHand, ...deal(this.deck, 1)]
        audio.play("flip")
        this.render()
        window.setTimeout(step, 420)
      } else {
        this.finish()
      }
    }
    step()
  }

  private finish(): void {
    this.phase = "over"
    const outcome: Outcome = resolveOutcome(this.playerHand, this.dealerHand)
    const playerTotal = handTotal(this.playerHand).total
    const dealerTotal = handTotal(this.dealerHand).total
    let title = ""
    let line = "你 " + playerTotal + " · 庄家 " + dealerTotal
    if (outcome === "blackjack") {
      title = "Blackjack!"
      line += " · 1.5 倍赔付"
      this.chips += Math.floor(BET * 2.5)
    } else if (outcome === "win") {
      title = "你赢了!"
      this.chips += BET * 2
    } else if (outcome === "push") {
      title = "平局"
      this.chips += BET
    } else {
      title = "庄家胜"
    }
    audio.play(outcome === "lose" ? "lose" : "win")
    this.saveBest()
    this.messageEl.textContent = title + " · 按 START 下一局"
    this.showResult(title, line)
    this.render()
  }

  private showResult(title: string, line: string): void {
    const screen = this.container.querySelector(".cn-screen")!
    const old = screen.querySelector(".bj-result")
    if (old) old.remove()
    const overlay = document.createElement("div")
    overlay.className = "bj-result"
    overlay.innerHTML =
      '<div class="bj-result-content">' +
      "<h2>" + title + "</h2>" +
      "<p>" + line + "</p>" +
      '<button class="bj-btn" type="button">下一局</button>' +
      "</div>"
    screen.insertBefore(overlay, this.container.querySelector(".cn-stage"))
    overlay.querySelector("button")!.addEventListener("click", () => {
      overlay.remove()
      this.phase = "bet"
      this.messageEl.textContent = "下注 100 筹码，按 START 开局"
      this.render()
    })
    this.disposers.push(() => overlay.remove())
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.chips > best) storage.set(BEST_KEY, this.chips)
  }

  private render(): void {
    this.chipsEl.textContent = String(this.chips)
    this.renderHand(this.dealerEl, this.dealerHand, !this.dealerRevealed)
    this.renderHand(this.playerEl, this.playerHand, false)
    if (this.phase === "bet") this.messageEl.textContent = "下注 100 筹码，按 START 开局"
    if (this.phase === "playing") {
      const total = handTotal(this.playerHand).total
      this.messageEl.textContent = isBust(total) ? "爆牌! 按 START 下一局" : "你 " + total + " · A 要牌 B 停牌"
    }
  }

  private renderHand(el: HTMLElement, cards: number[], hideFirst: boolean): void {
    el.innerHTML = ""
    cards.forEach((card, i) => {
      const suit = CARD_SUITS[card % 4]
      const face = createCardFace(suit, cardRank(card), "bj-card")
      if (hideFirst && i === 0) face.classList.add("back")
      el.appendChild(face)
    })
  }

  destroy(): void {
    this.disposers.forEach((d) => d())
    this.disposers = []
    this.container.innerHTML = ""
  }
}
