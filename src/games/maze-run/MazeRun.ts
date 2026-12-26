
import { GameLoop } from "../../core/loop"
import { InputManager } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  COLS,
  ROWS,
  createGame,
  hasFreeMove,
  isGoalReached,
  moveBall,
  resetBall,
  MazeState
} from "./logic"
import mountMazeRunConsole from "./template"

const BEST_KEY = "maze-run.best"

export default class MazeRun {
  private container: HTMLElement
  private boardEl!: HTMLElement
  private movesEl!: HTMLElement
  private bestEl!: HTMLElement
  private overlayEl!: HTMLElement
  private overlayScoreEl!: HTMLElement
  private againBtn!: HTMLButtonElement

  private state!: MazeState
  private best = 0
  private over = false
  private loop!: GameLoop
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement) {
    this.container = container
    mountMazeRunConsole(container)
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
    this.boardEl = this.container.querySelector(".mr-board")!
    this.movesEl = this.container.querySelector(".mr-moves strong")!
    this.bestEl = this.container.querySelector(".mr-best strong")!
    this.overlayEl = this.container.querySelector(".mr-overlay")!
    this.overlayScoreEl = this.container.querySelector(".mr-overlay strong")!
    this.againBtn = this.container.querySelector(".mr-again")!
  }

  private buildBoard(): void {
    this.boardEl.innerHTML = ""
    for (let y = 0; y <= ROWS + 1; y++) {
      for (let x = 0; x <= COLS + 1; x++) {
        const cell = document.createElement("div")
        cell.className = "mr-cell"
        cell.dataset.x = String(x)
        cell.dataset.y = String(y)
        this.boardEl.appendChild(cell)
      }
    }
  }

  private bindInput(): void {
    const input = new InputManager(this.container)
    this.disposers.push(input.onDirection((dir) => this.handleDir(dir)))
    this.disposers.push(input.onSwipe(this.container.querySelector<HTMLElement>(".mr-board")!, (dir) => {
      if (this.over) return
      if (dir === "up" || dir === "down") this.handleDir(dir)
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
    press('.cn-key[data-dir="up"]', () => this.handleDir("up"))
    press('.cn-key[data-dir="down"]', () => this.handleDir("down"))
    press('.cn-key[data-dir="left"]', () => this.handleDir("left"))
    press('.cn-key[data-dir="right"]', () => this.handleDir("right"))
    press('.cn-key[data-action="start"]', () => this.newGame())

    this.againBtn.addEventListener("click", () => this.newGame())
    this.disposers.push(() => this.againBtn.removeEventListener("click", () => this.newGame()))
  }

  private newGame(): void {
    this.state = createGame()
    this.best = 0
    this.over = false
    this.overlayEl.hidden = true
    this.render()
  }

  private handleDir(dir: string): void {
    if (this.over) return
    const moveDelta: Record<string, [number, number]> = {
      up: [0, -1],
      down: [0, 1],
      left: [-1, 0],
      right: [1, 0]
    }
    const [dx, dy] = moveDelta[dir]
    this.state = moveBall(this.state, dx, dy)
    if (isGoalReached(this.state)) this.win()
    else if (!hasFreeMove(this.state)) this.respawn()
    this.render()
  }

  private respawn(): void {
    audio.play("flip")
    this.state = resetBall(this.state)
    this.render()
  }

  private update(dt: number): void {
    this.render()
  }

  private win(): void {
    this.over = true
    audio.play("win")
    this.saveBest()
    this.overlayScoreEl.textContent = String(this.state.moves)
    this.overlayEl.hidden = false
  }

  private saveBest(): void {
    if (this.state.moves > this.best) {
      this.best = this.state.moves
      storage.set(BEST_KEY, this.best)
    }
  }

  private render(): void {
    const cells = this.boardEl.querySelectorAll<HTMLElement>(".mr-cell")
    cells.forEach((cell) => {
      const x = Number(cell.dataset.x)
      const y = Number(cell.dataset.y)
      cell.className = "mr-cell"
      const v = this.state.grid[y][x]
      if (v === 1) cell.classList.add("wall")
      else if (v === 0) cell.classList.add("floor")
      if (x === 1 && y === 1) cell.classList.add("entrance")
      if (x === COLS && y === ROWS) cell.classList.add("goal")
      if (x === this.state.ball.x && y === this.state.ball.y) cell.classList.add("ball")
    })
    this.movesEl.textContent = String(this.state.moves)
    this.bestEl.textContent = String(this.best)
  }

  destroy(): void {
    this.loop.stop()
    this.disposers.forEach((d) => d())
    this.disposers = []
    this.container.innerHTML = ""
  }
}
