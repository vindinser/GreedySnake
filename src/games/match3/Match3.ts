
import { InputManager, Direction } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  GR,
  GC,
  applySwap,
  createGame,
  hasMoves,
  isTargetReached,
  nextLevel,
  shuffleBoard,
  Pt,
  Match3State
} from "./logic"
import mountMatch3Console from "./template"

const BEST_KEY = "match3.best"

// 宝石符号（与样式 .t1..t5 对应）
const GEM_SYMBOLS = ["◆", "★", "●", "▲", "■"]

export default class Match3 {
  private container: HTMLElement
  private boardEl!: HTMLElement
  private scoreEl!: HTMLElement
  private targetEl!: HTMLElement
  private levelEl!: HTMLElement
  private overlayEl!: HTMLElement
  private overlayScoreEl!: HTMLElement
  private nextBtn!: HTMLButtonElement

  private state!: Match3State
  private cursor: Pt = { x: 3, y: 3 }
  private selected: Pt | null = null
  private popCells: Pt[] = []
  private popTimer: ReturnType<typeof setTimeout> | null = null
  private over = false
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement) {
    this.container = container
    mountMatch3Console(container)
    this.cacheElements()
    this.buildBoard()
    this.newGame()
    this.bindInput()
  }

  private cacheElements(): void {
    this.boardEl = this.container.querySelector(".m3-board")!
    this.scoreEl = this.container.querySelector(".m3-score strong")!
    this.targetEl = this.container.querySelector(".m3-target strong")!
    this.levelEl = this.container.querySelector(".m3-level strong")!
    this.overlayEl = this.container.querySelector(".m3-overlay")!
    this.overlayScoreEl = this.container.querySelector(".m3-overlay strong")!
    this.nextBtn = this.container.querySelector(".m3-next")!
  }

  private buildBoard(): void {
    this.boardEl.innerHTML = ""
    for (let y = 0; y < GR; y++) {
      for (let x = 0; x < GC; x++) {
        const gem = document.createElement("div")
        gem.className = "m3-gem"
        gem.dataset.x = String(x)
        gem.dataset.y = String(y)
        gem.addEventListener("pointerdown", (event) => {
          event.preventDefault()
          this.tap(x, y)
        })
        this.boardEl.appendChild(gem)
      }
    }
  }

  private bindInput(): void {
    const input = new InputManager(this.container)
    this.disposers.push(input.onDirection((dir: Direction) => this.handleDir(dir)))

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
    press('.cn-key[data-dir="up"]', () => this.handleDir("up"))
    press('.cn-key[data-dir="down"]', () => this.handleDir("down"))
    press('.cn-key[data-dir="left"]', () => this.handleDir("left"))
    press('.cn-key[data-dir="right"]', () => this.handleDir("right"))
    press('.cn-key[data-hold="a"]', () => this.selectAtCursor())
    press('.cn-key[data-action="start"]', () => this.newGame())

    this.nextBtn.addEventListener("click", () => this.continueRun())
    this.disposers.push(() => this.nextBtn.removeEventListener("click", () => this.continueRun()))
  }

  private newGame(): void {
    this.state = createGame(Math.random, 1)
    this.clearPop()
    this.cursor = { x: 3, y: 3 }
    this.selected = null
    this.over = false
    this.overlayEl.hidden = true
    this.render()
  }

  private continueRun(): void {
    this.state = nextLevel(this.state, Math.random)
    this.clearPop()
    this.cursor = { x: 3, y: 3 }
    this.selected = null
    this.over = false
    this.overlayEl.hidden = true
    this.render()
  }

  private handleDir(dir: Direction): void {
    const delta: Record<Direction, [number, number]> = {
      up: [0, -1],
      down: [0, 1],
      left: [-1, 0],
      right: [1, 0]
    }
    const [dx, dy] = delta[dir]
    const nx = Math.min(GC - 1, Math.max(0, this.cursor.x + dx))
    const ny = Math.min(GR - 1, Math.max(0, this.cursor.y + dy))
    if (nx === this.cursor.x && ny === this.cursor.y) return
    this.cursor = { x: nx, y: ny }
    audio.play("move")
    this.render()
  }

  private selectAtCursor(): void {
    this.tap(this.cursor.x, this.cursor.y)
  }

  private tap(x: number, y: number): void {
    if (this.over) return
    if (!this.selected) {
      this.selected = { x, y }
      audio.play("select")
      this.render()
      return
    }
    if (this.selected.x === x && this.selected.y === y) {
      this.selected = null
      this.render()
      return
    }
    const result = applySwap(this.state, this.selected, { x, y }, Math.random)
    this.selected = null
    if (!result) {
      audio.play("error")
      this.render()
      return
    }
    this.state = result.state
    if (result.cascade > 1) audio.play("coin")
    else audio.play("clear")
    this.popCells = result.cells
    if (this.popTimer !== null) clearTimeout(this.popTimer)
    this.popTimer = setTimeout(() => this.clearPop(), 240)
    this.render()
    // 死局自救：无可消交换时自动重排
    if (!hasMoves(this.state)) {
      this.state = shuffleBoard(this.state, Math.random)
      audio.play("flip")
      this.render()
    }
    if (isTargetReached(this.state)) this.win()
  }

  private win(): void {
    this.over = true
    audio.play("win")
    this.saveBest()
    this.overlayScoreEl.textContent = String(this.state.score)
    this.overlayEl.hidden = false
  }

  private clearPop(): void {
    if (this.popTimer !== null) {
      clearTimeout(this.popTimer)
      this.popTimer = null
    }
    this.popCells = []
    if (this.state) this.render()
  }

  private render(): void {
    this.scoreEl.textContent = String(this.state.score)
    this.targetEl.textContent = String(this.state.target)
    this.levelEl.textContent = String(this.state.level)
    const gems = this.boardEl.querySelectorAll<HTMLElement>(".m3-gem")
    gems.forEach((gem) => {
      const x = Number(gem.dataset.x)
      const y = Number(gem.dataset.y)
      const v = this.state.grid[y][x]
      gem.className = "m3-gem"
      if (v > 0) {
        gem.classList.add("t" + v)
        gem.textContent = GEM_SYMBOLS[v - 1]
      } else {
        gem.textContent = ""
      }
      if (this.selected && this.selected.x === x && this.selected.y === y) gem.classList.add("selected")
      if (this.cursor.x === x && this.cursor.y === y) gem.classList.add("cursor")
      if (this.popCells.some((p) => p.x === x && p.y === y)) gem.classList.add("pop")
    })
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.state.score > best) storage.set(BEST_KEY, this.state.score)
  }

  destroy(): void {
    this.clearPop()
    this.disposers.forEach((d) => d())
    this.disposers = []
    this.container.innerHTML = ""
  }
}
