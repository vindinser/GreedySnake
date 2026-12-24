
import { GameLoop } from "../../core/loop"
import { InputManager, Direction } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  createSolved,
  shuffle,
  slide,
  moveByDir,
  isSolved,
  emptyPos,
  SIZE,
  PuzzleState,
  Direction as PDir
} from "./logic"
import mountConsole from "./template"

const BEST_KEY = "sliding-puzzle.best"
const SHUFFLE_STEPS = 80

export default class SlidingPuzzle {
  private container: HTMLElement
  private boardEl!: HTMLElement
  private movesEl!: HTMLElement
  private timeEl!: HTMLElement
  private overlayEl!: HTMLElement
  private timeEl2!: HTMLElement
  private againBtn!: HTMLButtonElement

  private state!: PuzzleState
  private elapsed = 0
  private over = false
  private loop!: GameLoop
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement) {
    this.container = container
    mountConsole(container)
    this.cacheElements()
    this.buildBoard()
    this.newGame()
    this.bindInput()

    this.loop = new GameLoop({
      update: (dt) => this.update(dt)
    })
    this.loop.start()
  }

  private cacheElements(): void {
    this.boardEl = this.container.querySelector(".sp-board")!
    this.movesEl = this.container.querySelector(".sp-moves strong")!
    this.timeEl = this.container.querySelector(".sp-time")!
    this.overlayEl = this.container.querySelector(".sp-overlay")!
    this.timeEl2 = this.container.querySelector(".sp-overlay strong")!
    this.againBtn = this.container.querySelector(".sp-again")!
  }

  private buildBoard(): void {
    this.boardEl.innerHTML = ""
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const cell = document.createElement("div")
        cell.className = "sp-cell"
        cell.dataset.x = String(x)
        cell.dataset.y = String(y)
        cell.addEventListener("pointerdown", (event) => {
          event.preventDefault()
          this.tap(x, y)
        })
        this.boardEl.appendChild(cell)
      }
    }
  }

  private bindInput(): void {
    const input = new InputManager(this.container)
    this.disposers.push(input.onDirection((dir: Direction) => this.handleDir(dir as PDir)))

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
    press('.cn-key[data-action="start"]', () => this.newGame())

    this.againBtn.addEventListener("click", () => this.newGame())
    this.disposers.push(() => this.againBtn.removeEventListener("click", () => this.newGame()))
  }

  private newGame(): void {
    this.state = { grid: shuffle(createSolved(), Math.random, SHUFFLE_STEPS).grid, moves: 0 }
    this.elapsed = 0
    this.over = false
    this.overlayEl.hidden = true
    this.render()
  }

  private handleDir(dir: PDir): void {
    if (this.over) return
    const next = moveByDir(this.state, dir)
    if (next === this.state) {
      audio.play("error")
      return
    }
    this.state = next
    audio.play("place")
    this.checkWin()
    this.render()
  }

  private tap(x: number, y: number): void {
    if (this.over) return
    const next = slide(this.state, x, y)
    if (next === this.state) {
      audio.play("error")
      return
    }
    this.state = next
    audio.play("place")
    this.checkWin()
    this.render()
  }

  private checkWin(): void {
    if (isSolved(this.state)) {
      this.over = true
      audio.play("win")
      this.saveBest()
      this.timeEl2.textContent = String(this.state.moves)
      this.render()
    }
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
    this.movesEl.textContent = String(this.state.moves)
    this.timeEl2.textContent = String(this.state.moves)
    const cells = this.boardEl.querySelectorAll<HTMLElement>(".sp-cell")
    cells.forEach((cell) => {
      const x = Number(cell.dataset.x)
      const y = Number(cell.dataset.y)
      const v = this.state.grid[y][x]
      cell.className = "sp-cell"
      if (v === 0) {
        cell.classList.add("empty")
        cell.textContent = ""
      } else {
        cell.textContent = String(v)
      }
    })
    this.overlayEl.hidden = !this.over
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.state.moves < best) storage.set(BEST_KEY, this.state.moves)
  }

  destroy(): void {
    this.loop.stop()
    this.disposers.forEach((d) => d())
    this.disposers = []
    this.container.innerHTML = ""
  }
}
