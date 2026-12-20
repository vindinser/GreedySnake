
import { GameLoop } from "../../core/loop"
import { InputManager, Direction } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  makePuzzle,
  conflicts,
  isComplete,
  SIZE,
  BOX,
  Board,
  Difficulty
} from "./logic"
import mountConsole from "./template"

const BEST_KEY = "sudoku.best"
const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard", "expert"]
const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: "简单",
  medium: "中等",
  hard: "困难",
  expert: "大师"
}

export default class Sudoku {
  private container: HTMLElement
  private boardEl!: HTMLElement
  private padEl!: HTMLElement
  private diffEl!: HTMLElement
  private timerEl!: HTMLElement
  private overlayEl!: HTMLElement
  private timeEl!: HTMLElement
  private nextBtn!: HTMLButtonElement

  private puzzle!: Board
  private board!: Board
  private cursor = { r: 0, c: 0 }
  private diffIndex = 0
  private bad = new Set<string>()
  private over = false
  private elapsed = 0
  private loop!: GameLoop
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement) {
    this.container = container
    mountConsole(container)
    this.cacheElements()
    this.newPuzzle()
    this.bindInput()

    this.loop = new GameLoop({
      update: (dt) => this.update(dt)
    })
    this.loop.start()
  }

  private cacheElements(): void {
    this.boardEl = this.container.querySelector(".sd-board")!
    this.padEl = this.container.querySelector(".sd-pad")!
    this.diffEl = this.container.querySelector(".sd-diff strong")!
    this.timerEl = this.container.querySelector(".sd-timer")!
    this.overlayEl = this.container.querySelector(".sd-overlay")!
    this.timeEl = this.container.querySelector(".sd-time")!
    this.nextBtn = this.container.querySelector(".sd-next")!
  }

  private newPuzzle(): void {
    this.puzzle = makePuzzle(DIFFICULTIES[this.diffIndex], Math.random)
    this.board = this.puzzle.map((row) => [...row])
    this.cursor = { r: 0, c: 0 }
    this.bad = conflicts(this.board)
    this.over = false
    this.elapsed = 0
    this.overlayEl.hidden = true
    this.buildBoard()
    this.buildPad()
    this.render()
  }

  private buildBoard(): void {
    this.boardEl.innerHTML = ""
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = document.createElement("div")
        cell.className = "sd-cell"
        cell.dataset.r = String(r)
        cell.dataset.c = String(c)
        if ((c + 1) % BOX === 0 && c !== SIZE - 1) cell.classList.add("b-right")
        if ((r + 1) % BOX === 0 && r !== SIZE - 1) cell.classList.add("b-bottom")
        cell.addEventListener("pointerdown", (event) => {
          event.preventDefault()
          this.cursor = { r, c }
          this.renderCells()
        })
        this.boardEl.appendChild(cell)
      }
    }
  }

  private buildPad(): void {
    this.padEl.innerHTML = ""
    for (let n = 1; n <= 9; n++) {
      const btn = document.createElement("button")
      btn.className = "sd-num"
      btn.type = "button"
      btn.dataset.n = String(n)
      btn.innerHTML = n + '<span class="sd-left"></span>'
      btn.addEventListener("pointerdown", (event) => {
        event.preventDefault()
        this.place(n)
      })
      this.padEl.appendChild(btn)
    }
  }

  private bindInput(): void {
    const input = new InputManager(this.container)
    this.disposers.push(input.onDirection((dir: Direction) => this.moveCursor(dir)))
    this.disposers.push(input.onKey("1", () => this.place(1)))
    this.disposers.push(input.onKey("2", () => this.place(2)))
    this.disposers.push(input.onKey("3", () => this.place(3)))
    this.disposers.push(input.onKey("4", () => this.place(4)))
    this.disposers.push(input.onKey("5", () => this.place(5)))
    this.disposers.push(input.onKey("6", () => this.place(6)))
    this.disposers.push(input.onKey("7", () => this.place(7)))
    this.disposers.push(input.onKey("8", () => this.place(8)))
    this.disposers.push(input.onKey("9", () => this.place(9)))
    this.disposers.push(input.onKey("Backspace", () => this.erase()))
    this.disposers.push(input.onKey("Delete", () => this.erase()))
    this.disposers.push(input.onKey("0", () => this.erase()))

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
    press('.cn-key[data-hold="erase"]', () => this.erase())
    press('.cn-key[data-hold="new"]', () => this.newPuzzle())

    this.nextBtn.addEventListener("click", () => {
      this.diffIndex = (this.diffIndex + 1) % DIFFICULTIES.length
      this.newPuzzle()
    })
    this.disposers.push(() => this.nextBtn.removeEventListener("click", () => this.newPuzzle()))
  }

  private moveCursor(dir: Direction): void {
    const delta: Record<Direction, [number, number]> = {
      up: [-1, 0],
      down: [1, 0],
      left: [0, -1],
      right: [0, 1]
    }
    const [dr, dc] = delta[dir]
    this.cursor.r = Math.max(0, Math.min(SIZE - 1, this.cursor.r + dr))
    this.cursor.c = Math.max(0, Math.min(SIZE - 1, this.cursor.c + dc))
    audio.play("move")
    this.renderCells()
  }

  private place(n: number): void {
    if (this.over) return
    const { r, c } = this.cursor
    if (this.puzzle[r][c] !== 0) {
      audio.play("error")
      return
    }
    this.board[r][c] = n
    audio.play("place")
    this.afterChange()
  }

  private erase(): void {
    if (this.over) return
    const { r, c } = this.cursor
    if (this.puzzle[r][c] !== 0 || this.board[r][c] === 0) return
    this.board[r][c] = 0
    audio.play("click")
    this.afterChange()
  }

  private afterChange(): void {
    this.bad = conflicts(this.board)
    this.renderCells()
    this.renderPad()
    if (isComplete(this.board)) {
      this.over = true
      audio.play("coin")
      this.saveBest()
      this.timeEl.textContent = "用时 " + this.formatTime(this.elapsed)
      this.overlayEl.hidden = false
    }
  }

  private update(dt: number): void {
    if (!this.over) this.elapsed += dt
    this.timerEl.textContent = this.formatTime(this.elapsed)
  }

  private formatTime(seconds: number): string {
    const s = Math.floor(seconds)
    const m = Math.floor(s / 60)
    return (m < 10 ? "0" + m : m) + ":" + (s % 60 < 10 ? "0" + (s % 60) : s % 60)
  }

  private render(): void {
    this.diffEl.textContent = DIFFICULTY_LABEL[DIFFICULTIES[this.diffIndex]]
    this.renderCells()
    this.renderPad()
  }

  private renderCells(): void {
    const cells = this.boardEl.querySelectorAll<HTMLElement>(".sd-cell")
    cells.forEach((cell) => {
      const r = Number(cell.dataset.r)
      const c = Number(cell.dataset.c)
      cell.className = "sd-cell"
      const v = this.board[r][c]
      if (this.puzzle[r][c] !== 0) cell.classList.add("given")
      else if (v !== 0) cell.classList.add("filled")
      if (this.bad.has(r + "," + c)) cell.classList.add("conflict")
      if (this.cursor.r === r && this.cursor.c === c) cell.classList.add("cursor")
      cell.textContent = v === 0 ? "" : String(v)
    })
  }

  private renderPad(): void {
    const counts = new Array(10).fill(0)
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) counts[this.board[r][c]]++
    }
    const btns = this.padEl.querySelectorAll<HTMLElement>(".sd-num")
    btns.forEach((btn) => {
      const n = Number(btn.dataset.n)
      const left = 9 - counts[n]
      btn.querySelector(".sd-left")!.textContent = left > 0 ? String(left) : ""
      btn.classList.toggle("done", left === 0)
    })
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.elapsed < best) storage.set(BEST_KEY, Math.floor(this.elapsed))
  }

  destroy(): void {
    this.loop.stop()
    this.disposers.forEach((d) => d())
    this.disposers = []
    this.container.innerHTML = ""
  }
}
