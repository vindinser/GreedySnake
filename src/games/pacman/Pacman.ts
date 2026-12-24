
import { GameLoop } from "../../core/loop"
import { InputManager, Direction } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  parseMap,
  movePlayer,
  eatAt,
  dotCount,
  isWin,
  isLose,
  stepGhost,
  ghostToStart,
  tickVulnerable,
  PacmanState,
  Direction as PDir
} from "./logic"
import { LEVELS } from "./levels"
import mountConsole from "./template"

const BEST_KEY = "pacman.best"
const GHOST_INTERVAL = 0.42 // 幽灵每 0.42 秒走一格

export default class Pacman {
  private container: HTMLElement
  private boardEl!: HTMLElement
  private scoreEl!: HTMLElement
  private dotsEl!: HTMLElement
  private overlayEl!: HTMLElement
  private againBtn!: HTMLButtonElement

  private state!: PacmanState
  private ghostTimer = 0
  private ghostStarts: { x: number; y: number }[] = []
  private loop!: GameLoop
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement) {
    this.container = container
    mountConsole(container)
    this.newGame()
    this.bindInput()

    this.loop = new GameLoop({
      update: (dt) => this.update(dt)
    })
    this.loop.start()
  }

  private newGame(): void {
    this.state = parseMap(LEVELS[0])
    this.ghostStarts = this.state.ghosts.map((g) => ({ ...g }))
    this.ghostTimer = 0
    this.buildBoard()
    this.render()
    const overlay = this.root_overlay()
    if (overlay) overlay.hidden = true
  }

  private root_overlay(): HTMLElement | null {
    return this.container.querySelector(".pc-overlay") as HTMLElement | null
  }

  private buildBoard(): void {
    this.boardEl = this.container.querySelector(".pc-board")!
    this.boardEl.innerHTML = ""
    this.boardEl.style.gridTemplateColumns = "repeat(" + this.state.cols + ", 1fr)"
    for (let y = 0; y < this.state.rows; y++) {
      for (let x = 0; x < this.state.cols; x++) {
        const cell = document.createElement("div")
        cell.className = "pc-cell"
        cell.dataset.x = String(x)
        cell.dataset.y = String(y)
        this.boardEl.appendChild(cell)
      }
    }
  }

  private bindInput(): void {
    const input = new InputManager(this.container)
    this.disposers.push(input.onDirection((dir: Direction) => this.handleMove(dir as PDir)))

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
    press('.cn-key[data-action="start"]', () => this.newGame())
    press('.cn-key[data-dir="up"]', () => this.handleMove("up"))
    press('.cn-key[data-dir="down"]', () => this.handleMove("down"))
    press('.cn-key[data-dir="left"]', () => this.handleMove("left"))
    press('.cn-key[data-dir="right"]', () => this.handleMove("right"))

    this.againBtn = this.container.querySelector(".pc-again")!
    this.againBtn.addEventListener("click", () => this.newGame())
    this.disposers.push(() => this.againBtn.removeEventListener("click", () => this.newGame()))
  }

  private handleMove(dir: PDir): void {
    if (this.state.over) return
    const next = movePlayer(this.state, dir)
    if (!next) {
      audio.play("error")
      return
    }
    const eaten = eatAt(next, next.player.x, next.player.y)
    let state = eaten.state
    if (eaten.gained > 0) {
      audio.play("coin")
    } else {
      audio.play("move")
    }
    // 抓幽灵（无敌时）
    if (state.vulnerable > 0) {
      for (let i = 0; i < state.ghosts.length; i++) {
        const ghost = state.ghosts[i]
        if (ghost.x === state.player.x && ghost.y === state.player.y) {
          state = ghostToStart(state, i, this.ghostStarts[i])
          state = { ...state, score: state.score + 200 }
          audio.play("win")
        }
      }
    }
    this.state = state
    if (isWin(this.state)) {
      this.state = { ...this.state, over: true, won: true }
      audio.play("win")
      this.saveBest()
    }
    this.render()
  }

  private update(dt: number): void {
    if (this.state.over) {
      this.stage_render()
      return
    }
    // 无敌时间
    const vuln = tickVulnerable(this.state, dt)
    if (vuln !== this.state) {
      this.state = vuln
      this.render()
    }
    // 幽灵步进
    this.ghostTimer += dt
    if (this.ghostTimer >= GHOST_INTERVAL) {
      this.ghostTimer = 0
      let state = this.state
      for (let i = 0; i < state.ghosts.length; i++) {
        state = stepGhost(state, i, Math.random)
      }
      this.state = state
      // 幽灵抓玩家
      if (isLose(this.state)) {
        this.state = { ...this.state, over: true, won: false }
        audio.play("lose")
      }
      this.render()
    }
    this.stage_render()
  }

  private stage_render(): void {
    // 渲染放到 render() 中统一处理，这里仅占位（loop 驱动渲染）
    this.renderCells()
  }

  private render(): void {
    const score = this.container.querySelector(".pc-score strong")
    if (score) score.textContent = String(this.state.score)
    const dots = this.container.querySelector(".pc-dots strong")
    if (dots) dots.textContent = String(dotCount(this.state))
    this.renderCells()
    const overlay = this.root_overlay()
    if (overlay) {
      overlay.hidden = !this.state.over
      if (this.state.over) {
        const h2 = overlay.querySelector("h2")
        if (h2) h2.textContent = this.state.won ? "通关!" : "被抓住了!"
        const p = overlay.querySelector("p")
        if (p) p.textContent = this.state.won ? "豆全部吃完" : "得分 " + this.state.score
      }
    }
  }

  private renderCells(): void {
    const cells = this.boardEl.querySelectorAll<HTMLElement>(".pc-cell")
    cells.forEach((cell) => {
      const x = Number(cell.dataset.x)
      const y = Number(cell.dataset.y)
      cell.className = "pc-cell"
      const v = this.state.grid[y][x]
      if (v === "#") cell.classList.add("wall")
      else if (v === ".") cell.classList.add("dot")
      else if (v === "o") cell.classList.add("big")
      else cell.classList.add("empty")
      if (this.state.player.x === x && this.state.player.y === y) cell.classList.add("player")
      this.state.ghosts.forEach((g) => {
        if (g.x === x && g.y === y) {
          cell.classList.add("ghost")
          if (this.state.vulnerable > 0) cell.classList.add("scared")
        }
      })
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
