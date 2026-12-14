
import { InputManager, Direction } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import { parseLevel, move, checkWin, SokobanState, MoveResult } from "./logic"
import { LEVELS } from "./levels"
import mountConsole from "./template"

const BEST_KEY = "sokoban.best"

export default class Sokoban {
  private container: HTMLElement
  private shell: { dispose(): void } | null
  private gridEl!: HTMLElement
  private levelEl!: HTMLElement
  private movesEl!: HTMLElement
  private overlay!: HTMLElement
  private overlayMoves!: HTMLElement
  private nextBtn!: HTMLButtonElement
  private current: SokobanState
  private undoStack: MoveResult[] = []
  private levelIndex = 0
  private moveCount = 0
  private won = false
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement) {
    this.container = container
    this.shell = mountConsole(container)
    this.current = parseLevel(LEVELS[0])
    this.cacheElements()
    this.bindInput()
    this.render()
  }

  private cacheElements(): void {
    this.gridEl = this.container.querySelector(".sg-grid")!
    this.levelEl = this.container.querySelector(".sg-level strong")!
    this.movesEl = this.container.querySelector(".sg-moves strong")!
    this.overlay = this.container.querySelector(".sg-overlay")!
    this.overlayMoves = this.container.querySelector(".sg-overlay strong")!
    this.nextBtn = this.container.querySelector(".sg-next")!
  }

  private bindInput(): void {
    const input = new InputManager(this.container)
    this.disposers.push(input.onDirection((dir: Direction) => this.handleDirection(dir)))
    this.disposers.push(input.onSwipe(this.gridEl, (dir: Direction) => this.handleDirection(dir)))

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

    press('.cn-key[data-dir="up"]', () => this.handleDirection("up"))
    press('.cn-key[data-dir="down"]', () => this.handleDirection("down"))
    press('.cn-key[data-dir="left"]', () => this.handleDirection("left"))
    press('.cn-key[data-dir="right"]', () => this.handleDirection("right"))
    press('.cn-key[data-hold="undo"]', () => this.undo())
    press('.cn-key[data-hold="restart"]', () => this.restart())

    this.nextBtn.addEventListener("click", () => this.nextLevel())
    this.disposers.push(() => this.nextBtn.removeEventListener("click", () => this.nextLevel()))
  }

  private handleDirection(dir: Direction): void {
    if (this.won) return
    const delta: Record<Direction, [number, number]> = {
      up: [0, -1],
      down: [0, 1],
      left: [-1, 0],
      right: [1, 0]
    }
    const [dx, dy] = delta[dir]
    const result = move(this.current, dx, dy)
    if (!result) {
      audio.play("error")
      return
    }
    this.undoStack.push(result)
    this.current = result.state
    this.moveCount++
    audio.play("move")
    this.render()
    if (checkWin(this.current)) {
      this.won = true
      this.overlay.hidden = false
      this.overlayMoves.textContent = String(this.moveCount)
      this.saveBest()
      audio.play("coin")
    }
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.moveCount < best) {
      storage.set(BEST_KEY, this.moveCount)
    }
  }

  private undo(): void {
    if (this.won || this.undoStack.length === 0) return
    this.current = this.undoStack.pop()!.state
    this.moveCount--
    audio.play("click")
    this.render()
  }

  private restart(): void {
    this.undoStack = []
    this.moveCount = 0
    this.won = false
    this.current = parseLevel(LEVELS[this.levelIndex])
    this.render()
  }

  private nextLevel(): void {
    this.levelIndex = (this.levelIndex + 1) % LEVELS.length
    this.restart()
  }

  private render(): void {
    this.gridEl.style.gridTemplateColumns = "repeat(" + this.current.cols + ", 1fr)"
    this.gridEl.innerHTML = ""
    for (let y = 0; y < this.current.rows; y++) {
      for (let x = 0; x < this.current.cols; x++) {
        const cell = document.createElement("div")
        cell.className = "sg-cell"
        if (this.current.grid[y][x] === "wall") cell.classList.add("wall")
        if (this.current.grid[y][x] === "target") cell.classList.add("target")
        if (this.current.boxes.has(x + "," + y)) cell.classList.add("box")
        if (this.current.player.x === x && this.current.player.y === y) cell.classList.add("player")
        this.gridEl.appendChild(cell)
      }
    }
    this.levelEl.textContent = this.levelIndex + 1 + "/" + LEVELS.length
    this.movesEl.textContent = String(this.moveCount)
    this.overlay.hidden = !this.won
    if (this.won) this.overlayMoves.textContent = String(this.moveCount)
  }

  destroy(): void {
    this.disposers.forEach((d) => d())
    this.disposers = []
    this.shell?.dispose()
    this.container.innerHTML = ""
  }
}
