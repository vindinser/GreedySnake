
import { GameLoop } from "../../core/loop"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  createState,
  step,
  spawnMole,
  hitMole,
  nextSpawnInterval,
  isOver,
  WhackState
} from "./logic"
import mountConsole from "./template"

const BEST_KEY = "whack.best"

export default class Whack {
  private container: HTMLElement
  private gridEl!: HTMLElement
  private scoreEl!: HTMLElement
  private comboEl!: HTMLElement
  private timeEl!: HTMLElement
  private overlayEl!: HTMLElement
  private finalEl!: HTMLElement
  private againBtn!: HTMLButtonElement

  private state: WhackState = createState(Math.random)
  private spawnTimer = 0.6
  private loop!: GameLoop
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement) {
    this.container = container
    mountConsole(container)
    this.cacheElements()
    this.buildGrid()
    this.bindInput()
    this.render()

    this.loop = new GameLoop({
      update: (dt) => this.update(dt)
    })
    this.loop.start()
  }

  private cacheElements(): void {
    this.gridEl = this.container.querySelector(".wh-grid")!
    this.scoreEl = this.container.querySelector(".wh-score strong")!
    this.comboEl = this.container.querySelector(".wh-combo")!
    this.timeEl = this.container.querySelector(".wh-time")!
    this.overlayEl = this.container.querySelector(".wh-overlay")!
    this.finalEl = this.container.querySelector(".wh-overlay strong")!
    this.againBtn = this.container.querySelector(".wh-again")!
  }

  private buildGrid(): void {
    this.gridEl.innerHTML = ""
    for (let i = 0; i < 9; i++) {
      const hole = document.createElement("div")
      hole.className = "wh-hole"
      hole.dataset.id = String(i)
      hole.innerHTML = '<div class="wh-mole"><div class="wh-mole-body"></div></div>'
      hole.addEventListener("pointerdown", (event) => {
        event.preventDefault()
        this.tap(i)
      })
      this.gridEl.appendChild(hole)
    }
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
    press('.cn-key[data-hold="start"]', () => this.start())
    this.againBtn.addEventListener("click", () => this.start())
    this.disposers.push(() => this.againBtn.removeEventListener("click", () => this.start()))
  }

  private start(): void {
    this.state = createState(Math.random)
    this.spawnTimer = 0.6
    this.overlayEl.hidden = true
    this.render()
  }

  private tap(id: number): void {
    if (this.state.over) return
    const before = this.state.holes[id].mole
    const next = hitMole(this.state, id)
    if (next !== this.state) {
      audio.play("place")
      this.state = next
      this.render()
      this.saveBest()
    } else if (before) {
      // 点了没有地鼠的洞：轻微提示
      audio.play("error")
    }
  }

  private update(dt: number): void {
    // 计时
    const next = step(this.state, dt)
    if (next !== this.state) {
      this.state = next
      this.render()
    }
    // 出地鼠
    if (!this.state.over) {
      this.spawnTimer -= dt
      if (this.spawnTimer <= 0) {
        this.state = spawnMole(this.state, Math.random)
        this.spawnTimer = nextSpawnInterval(this.state)
      }
      this.renderGrid()
    }
    // 终局
    if (isOver(this.state) && !this.state.over) {
      this.state = { ...this.state, over: true }
      audio.play("lose")
      this.finalEl.textContent = String(this.state.score)
      this.overlayEl.hidden = false
    }
  }

  private render(): void {
    this.scoreEl.textContent = String(this.state.score)
    this.comboEl.textContent = this.state.combo > 1 ? this.state.combo + " 连击" : ""
    this.timeEl.textContent = Math.ceil(this.state.timeLeft) + "s"
    this.renderGrid()
  }

  private renderGrid(): void {
    const holes = this.gridEl.querySelectorAll<HTMLElement>(".wh-hole")
    holes.forEach((hole) => {
      const id = Number(hole.dataset.id)
      hole.classList.toggle("up", this.state.holes[id].mole)
    })
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.state.score > best) storage.set(BEST_KEY, this.state.score)
  }

  destroy(): void {
    this.loop.stop()
    this.disposers.forEach((d) => d())
    this.disposers = []
    this.container.innerHTML = ""
  }
}
