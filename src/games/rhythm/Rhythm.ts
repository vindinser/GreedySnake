
import { GameLoop } from "../../core/loop"
import { InputManager } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  createGame,
  judgeTap,
  tickMisses,
  finish,
  scoreOf,
  isPassed,
  startPerform,
  nextLevel,
  MAX_LEVEL,
  Judgment,
  RhythmState
} from "./logic"
import mountRhythmConsole from "./template"

const BEST_KEY = "rhythm.best"
const LISTEN_TAIL = 1.2
const FEEDBACK_TIME = 0.8
const HIT_TIME = 0.4

export default class Rhythm {
  private container: HTMLElement
  private dotsEl!: HTMLElement
  private levelEl!: HTMLElement
  private scoreEl!: HTMLElement
  private feedbackEl!: HTMLElement
  private overlayEl!: HTMLElement
  private overlayTitle!: HTMLElement
  private overlayScore!: HTMLElement
  private nextBtn!: HTMLButtonElement

  private state!: RhythmState
  private total = 0
  private elapsed = 0
  private listenPointer = 0
  private performPointer = 0
  private hitDot: { index: number; judgment: Judgment; remaining: number } | null = null
  private feedbackRemaining = 0
  private feedbackText = ""
  private loop!: GameLoop
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement) {
    this.container = container
    mountRhythmConsole(container)
    this.cacheElements()
    this.newRun()
    this.bindInput()

    this.loop = new GameLoop({
      update: (dt) => this.update(dt)
    })
    this.loop.start()
  }

  private cacheElements(): void {
    this.dotsEl = this.container.querySelector(".rh-dots")!
    this.levelEl = this.container.querySelector(".rh-level strong")!
    this.scoreEl = this.container.querySelector(".rh-score strong")!
    this.feedbackEl = this.container.querySelector(".rh-feedback")!
    this.overlayEl = this.container.querySelector(".rh-overlay")!
    this.overlayTitle = this.container.querySelector(".rh-overlay h2")!
    this.overlayScore = this.container.querySelector(".rh-overlay strong")!
    this.nextBtn = this.container.querySelector(".rh-next")!
  }

  private bindInput(): void {
    const input = new InputManager(this.container)
    this.disposers.push(input.onAnyKey((event: KeyboardEvent) => {
      if (event.key === "a" || event.key === "A" || event.key === " ") this.tap()
    }))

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
    press('.cn-key[data-hold="a"]', () => this.tap())
    press('.cn-key[data-action="start"]', () => {
      if (this.state.phase === "done") this.continueRun()
      else this.newRun()
    })

    this.nextBtn.addEventListener("click", () => this.continueRun())
    this.disposers.push(() => this.nextBtn.removeEventListener("click", () => this.continueRun()))

    this.dotsEl.addEventListener("pointerdown", (event) => {
      event.preventDefault()
      this.tap()
    })
  }

  private newRun(): void {
    this.total = 0
    this.state = createGame(Math.random, 1)
    this.startListen()
  }

  private startListen(): void {
    this.elapsed = 0
    this.listenPointer = 0
    this.performPointer = 0
    this.hitDot = null
    this.feedbackRemaining = 0
    this.feedbackText = ""
    this.overlayEl.hidden = true
    this.buildDots()
    this.render()
  }

  private continueRun(): void {
    if (isPassed(this.state) && this.state.level < MAX_LEVEL) {
      this.state = nextLevel(this.state, Math.random)
    } else {
      this.total = 0
      this.state = createGame(Math.random, 1)
    }
    this.startListen()
  }

  private update(dt: number): void {
    if (this.hitDot) {
      this.hitDot.remaining -= dt
      if (this.hitDot.remaining <= 0) this.hitDot = null
    }
    if (this.feedbackRemaining > 0) {
      this.feedbackRemaining -= dt
      if (this.feedbackRemaining <= 0) {
        this.feedbackRemaining = 0
        this.feedbackText = ""
      }
    }
    if (this.state.phase === "done") {
      this.render()
      return
    }

    this.elapsed += dt
    if (this.state.phase === "listen") {
      while (this.listenPointer < this.state.beats.length && this.state.beats[this.listenPointer] <= this.elapsed) {
        audio.play("blip")
        this.listenPointer++
      }
      const last = this.state.beats[this.state.beats.length - 1]
      if (this.elapsed > last + LISTEN_TAIL) {
        this.state = startPerform(this.state)
        this.elapsed = 0
        this.performPointer = 0
      }
    } else {
      while (this.performPointer < this.state.beats.length && this.state.beats[this.performPointer] <= this.elapsed) {
        audio.play("click")
        this.performPointer++
      }
      this.state = tickMisses(this.state, this.elapsed)
      this.state = finish(this.state)
      if (this.state.phase === "done") this.resolve()
    }
    this.render()
  }

  private tap(): void {
    if (this.state.phase !== "perform") return
    const result = judgeTap(this.state, this.elapsed)
    this.state = result.state
    const judgment = result.judgment
    if (judgment === "perfect") {
      audio.play("coin")
      this.feedbackText = "完美!"
      this.hitDot = { index: this.state.cursor - 1, judgment, remaining: HIT_TIME }
    } else if (judgment === "good") {
      audio.play("select")
      this.feedbackText = "良好"
      this.hitDot = { index: this.state.cursor - 1, judgment, remaining: HIT_TIME }
    } else {
      audio.play("error")
      this.feedbackText = "错过"
    }
    this.feedbackRemaining = FEEDBACK_TIME
  }

  private resolve(): void {
    const passed = isPassed(this.state)
    if (passed) {
      this.total += scoreOf(this.state)
      audio.play("win")
    } else {
      audio.play("lose")
    }
    this.saveBest()
    this.overlayTitle.textContent = passed ? "通过!" : "失败"
    this.overlayTitle.classList.toggle("lose", !passed)
    this.overlayScore.textContent = String(this.total)
    this.nextBtn.textContent = passed && this.state.level < MAX_LEVEL ? "下一关" : "再来一局"
    this.overlayEl.hidden = false
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.total > best) storage.set(BEST_KEY, this.total)
  }

  private buildDots(): void {
    this.dotsEl.innerHTML = ""
    for (let i = 0; i < this.state.beats.length; i++) {
      const dot = document.createElement("div")
      dot.className = "rh-dot"
      this.dotsEl.appendChild(dot)
    }
  }

  private render(): void {
    this.levelEl.textContent = String(this.state.level)
    this.scoreEl.textContent = String(this.total + scoreOf(this.state))
    this.feedbackEl.textContent = this.feedbackText
    this.feedbackEl.className = "rh-feedback"
    if (this.feedbackRemaining > 0 && this.feedbackText) {
      this.feedbackEl.classList.add(this.feedbackText === "完美!" ? "perfect" : this.feedbackText === "良好" ? "good" : "miss")
    }
    const dots = this.dotsEl.querySelectorAll<HTMLElement>(".rh-dot")
    dots.forEach((dot, i) => {
      dot.className = "rh-dot"
      if (this.state.phase === "listen" && i < this.listenPointer) dot.classList.add("on")
      if (this.state.phase === "perform" && i < this.performPointer) dot.classList.add("on")
      if (this.hitDot && i === this.hitDot.index) dot.classList.add("hit-" + this.hitDot.judgment)
    })
  }

  destroy(): void {
    this.loop.stop()
    this.disposers.forEach((d) => d())
    this.disposers = []
    this.container.innerHTML = ""
  }
}
