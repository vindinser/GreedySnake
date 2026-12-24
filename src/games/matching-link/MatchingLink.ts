
import { GameLoop } from "../../core/loop"
import { InputManager, Direction } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  createGame,
  link,
  isCleared,
  hasMoves,
  findHint,
  shuffle,
  SYMBOLS,
  ML_ROWS,
  ML_COLS,
  Pt,
  LinkState
} from "./logic"
import mountMatchingLinkConsole from "./template"

const BEST_KEY = "matching-link.best"

export default class MatchingLink {
  private container: HTMLElement
  private boardEl!: HTMLElement
  private pairsEl!: HTMLElement
  private timeEl!: HTMLElement
  private overlayEl!: HTMLElement
  private timeEl2!: HTMLElement
  private againBtn!: HTMLButtonElement

  private state!: LinkState
  private cursor: Pt = { x: 3, y: 3 }
  private selected: Pt | null = null
  private hintPair: [Pt, Pt] | null = null
  private hintRemaining = 0
  private elapsed = 0
  private over = false
  private loop!: GameLoop
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement) {
    this.container = container
    mountMatchingLinkConsole(container)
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
    this.boardEl = this.container.querySelector(".ml-board")!
    this.pairsEl = this.container.querySelector(".ml-pairs strong")!
    this.timeEl = this.container.querySelector(".ml-time")!
    this.overlayEl = this.container.querySelector(".ml-overlay")!
    this.timeEl2 = this.container.querySelector(".ml-overlay strong")!
    this.againBtn = this.container.querySelector(".ml-again")!
  }

  private buildBoard(): void {
    this.boardEl.innerHTML = ""
    for (let y = 1; y <= ML_ROWS; y++) {
      for (let x = 1; x <= ML_COLS; x++) {
        const cell = document.createElement("div")
        cell.className = "ml-tile"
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
    press('.cn-key[data-hold="b"]', () => this.doHint())
    press('.cn-key[data-action="start"]', () => this.newGame())

    this.againBtn.addEventListener("click", () => this.newGame())
    this.disposers.push(() => this.againBtn.removeEventListener("click", () => this.newGame()))
  }

  private newGame(): void {
    this.state = createGame(Math.random)
    this.cursor = { x: Math.floor(this.state.cols / 2) + 1, y: Math.floor(this.state.rows / 2) + 1 }
    this.selected = null
    this.clearHint()
    this.elapsed = 0
    this.over = false
    this.overlayEl.hidden = true
    this.render()
  }

  private handleDir(dir: Direction): void {
    if (this.over) return
    const delta: Record<Direction, [number, number]> = {
      up: [0, -1],
      down: [0, 1],
      left: [-1, 0],
      right: [1, 0]
    }
    const [dx, dy] = delta[dir]
    const nx = Math.min(this.state.cols, Math.max(1, this.cursor.x + dx))
    const ny = Math.min(this.state.rows, Math.max(1, this.cursor.y + dy))
    if (nx === this.cursor.x && ny === this.cursor.y) return
    this.cursor = { x: nx, y: ny }
    audio.play("move")
    this.render()
  }

  private selectAtCursor(): void {
    if (this.over) return
    this.tap(this.cursor.x, this.cursor.y)
  }

  private tap(x: number, y: number): void {
    if (this.over) return
    if (this.state.grid[y][x] === 0) {
      this.clearHint()
      this.selected = null
      this.render()
      return
    }
    this.clearHint()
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
    const next = link(this.state, this.selected, { x, y })
    if (!next) {
      audio.play("error")
      this.selected = { x, y }
      this.render()
      return
    }
    this.state = next
    this.selected = null
    audio.play("clear")
    if (isCleared(this.state)) {
      this.win()
    } else if (!hasMoves(this.state)) {
      // 死局自救：重排剩余瓷砖
      this.state = shuffle(this.state, Math.random)
      audio.play("flip")
    }
    this.render()
  }

  private doHint(): void {
    if (this.over) return
    const pair = findHint(this.state)
    if (!pair) return
    this.hintPair = pair
    this.hintRemaining = 1.6
    audio.play("blip")
    this.render()
  }

  private clearHint(): void {
    this.hintPair = null
    this.hintRemaining = 0
  }

  private win(): void {
    this.over = true
    audio.play("win")
    this.saveBest()
    this.timeEl2.textContent = String(this.state.moves)
    this.render()
  }

  private update(dt: number): void {
    if (this.hintRemaining > 0) {
      this.hintRemaining -= dt
      if (this.hintRemaining <= 0) this.clearHint()
    }
    if (!this.over) this.elapsed += dt
    this.timeEl.textContent = this.formatTime(this.elapsed)
  }

  private formatTime(seconds: number): string {
    const s = Math.floor(seconds)
    const m = Math.floor(s / 60)
    return (m < 10 ? "0" + m : m) + ":" + (s % 60 < 10 ? "0" + (s % 60) : s % 60)
  }

  private render(): void {
    this.pairsEl.textContent = String(this.state.left)
    this.timeEl2.textContent = String(this.state.moves)
    const cells = this.boardEl.querySelectorAll<HTMLElement>(".ml-tile")
    cells.forEach((cell) => {
      const x = Number(cell.dataset.x)
      const y = Number(cell.dataset.y)
      const v = this.state.grid[y][x]
      cell.className = "ml-tile"
      if (v === 0) {
        cell.textContent = ""
      } else {
        cell.textContent = SYMBOLS[v - 1]
      }
      if (this.selected && this.selected.x === x && this.selected.y === y) cell.classList.add("selected")
      if (this.cursor.x === x && this.cursor.y === y) cell.classList.add("cursor")
      if (this.hintPair && ((this.hintPair[0].x === x && this.hintPair[0].y === y) || (this.hintPair[1].x === x && this.hintPair[1].y === y))) {
        cell.classList.add("hint")
      }
    })
    this.overlayEl.hidden = !this.over
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.state.moves < best) storage.set(BEST_KEY, this.state.moves)
  }

  destroy(): void {
    this.clearHint()
    this.loop.stop()
    this.disposers.forEach((d) => d())
    this.disposers = []
    this.container.innerHTML = ""
  }
}
