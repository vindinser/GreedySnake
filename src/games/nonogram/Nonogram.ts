
import { InputManager, Direction } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import { createState, paintCell, markCell, checkWin, cluesFromLine, EMPTY, FILLED, MARKED, NonogramState } from "./logic"
import { LEVELS } from "./levels"
import mountConsole from "./template"

const BEST_KEY = "nonogram.best"

export default class Nonogram {
  private container: HTMLElement
  private boardEl!: HTMLElement
  private colCluesEl!: HTMLElement
  private rowCluesEl!: HTMLElement
  private cellsEl!: HTMLElement
  private levelEl!: HTMLElement
  private statusEl!: HTMLElement
  private overlayEl!: HTMLElement
  private nextBtn!: HTMLButtonElement
  private state!: NonogramState
  private cursor = { x: 0, y: 0 }
  private levelIndex = 0
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement) {
    this.container = container
    mountConsole(container)
    this.state = createState(LEVELS[0].width, LEVELS[0].height, LEVELS[0].solution)
    this.cacheElements()
    this.buildBoard()
    this.bindInput()
    this.render()
  }

  private cacheElements(): void {
    this.boardEl = this.container.querySelector(".ng-board")!
    this.colCluesEl = this.container.querySelector(".ng-col-clues")!
    this.rowCluesEl = this.container.querySelector(".ng-row-clues")!
    this.cellsEl = this.container.querySelector(".ng-cells")!
    this.levelEl = this.container.querySelector(".ng-level strong")!
    this.statusEl = this.container.querySelector(".ng-status")!
    this.overlayEl = this.container.querySelector(".ng-overlay")!
    this.nextBtn = this.container.querySelector(".ng-next")!
  }

  private buildBoard(): void {
    this.colCluesEl.innerHTML = ""
    this.rowCluesEl.innerHTML = ""
    this.cellsEl.innerHTML = ""
    this.cellsEl.style.gridTemplateColumns = "repeat(" + this.state.width + ", 1fr)"
    this.colCluesEl.style.gridTemplateColumns = "repeat(" + this.state.width + ", 1fr)"
    this.rowCluesEl.style.gridTemplateRows = "repeat(" + this.state.height + ", 1fr)"
    for (let x = 0; x < this.state.width; x++) {
      const box = document.createElement("div")
      box.className = "ng-clue"
      box.dataset.col = String(x)
      box.innerHTML = this.state.colClues[x].map((run) => run.map((n) => "<span>" + n + "</span>").join("")).join("<br>")
      this.colCluesEl.appendChild(box)
    }
    for (let y = 0; y < this.state.height; y++) {
      const box = document.createElement("div")
      box.className = "ng-clue"
      box.dataset.row = String(y)
      box.innerHTML = this.state.rowClues[y].map((run) => run.map((n) => "<span>" + n + "</span>").join("")).join("<br>")
      this.rowCluesEl.appendChild(box)
    }
    for (let y = 0; y < this.state.height; y++) {
      for (let x = 0; x < this.state.width; x++) {
          const cell = document.createElement("div")
          cell.className = "ng-cell"
          cell.dataset.x = String(x)
          cell.dataset.y = String(y)
          cell.addEventListener("pointerdown", (event) => {
            event.preventDefault()
            this.tapCell(x, y)
          })
          this.cellsEl.appendChild(cell)
        }
    }
  }

  private bindInput(): void {
    const input = new InputManager(this.container)
    this.disposers.push(input.onDirection((dir: Direction) => this.moveCursor(dir)))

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

    press('.cn-key[data-hold="paint"]', () => this.paintAtCursor())
    press('.cn-key[data-hold="mark"]', () => this.markAtCursor())
    press('.cn-key[data-action="start"]', () => this.restart())

    this.nextBtn.addEventListener("click", () => this.nextLevel())
    this.disposers.push(() => this.nextBtn.removeEventListener("click", () => this.nextLevel()))
  }

  private moveCursor(dir: Direction): void {
    const delta: Record<Direction, [number, number]> = {
      up: [0, -1],
      down: [0, 1],
      left: [-1, 0],
      right: [1, 0]
    }
    const [dx, dy] = delta[dir]
    this.cursor.x = Math.max(0, Math.min(this.state.width - 1, this.cursor.x + dx))
    this.cursor.y = Math.max(0, Math.min(this.state.height - 1, this.cursor.y + dy))
    audio.play("move")
    this.renderCells()
  }

  private tapCell(x: number, y: number): void {
    this.cursor = { x, y }
    this.state = paintCell(this.state, x, y)
    audio.play("place")
    this.renderCells()
    this.checkWin()
  }

  private paintAtCursor(): void {
    this.state = paintCell(this.state, this.cursor.x, this.cursor.y)
    audio.play("place")
    this.renderCells()
    this.checkWin()
  }

  private markAtCursor(): void {
    this.state = markCell(this.state, this.cursor.x, this.cursor.y)
    audio.play("click")
    this.renderCells()
  }

  private checkWin(): void {
    if (checkWin(this.state)) {
      audio.play("coin")
      this.saveBest()
      this.overlayEl.hidden = false
    }
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.levelIndex + 1 > best) storage.set(BEST_KEY, this.levelIndex + 1)
  }

  private restart(): void {
    this.levelIndex = 0
    this.cursor = { x: 0, y: 0 }
    this.loadLevel()
  }

  private nextLevel(): void {
    this.levelIndex = (this.levelIndex + 1) % LEVELS.length
    this.loadLevel()
  }

  private loadLevel(): void {
    const level = LEVELS[this.levelIndex]
    this.state = createState(level.width, level.height, level.solution)
    this.cursor = { x: 0, y: 0 }
    this.overlayEl.hidden = true
    this.buildBoard()
    this.render()
  }

  private render(): void {
    this.levelEl.textContent = (this.levelIndex + 1) + "/" + LEVELS.length
    this.renderCells()
  }

  private renderClueState(): void {
    const colBoxes = this.colCluesEl.querySelectorAll<HTMLElement>(".ng-clue")
    colBoxes.forEach((box) => {
      const x = Number(box.dataset.col)
      box.classList.toggle("done", this.lineDone(this.state.grid.map((row) => row[x]), this.state.colClues[x]))
    })
    const rowBoxes = this.rowCluesEl.querySelectorAll<HTMLElement>(".ng-clue")
    rowBoxes.forEach((box) => {
      const y = Number(box.dataset.row)
      box.classList.toggle("done", this.lineDone(this.state.grid[y], this.state.rowClues[y]))
    })
  }

  private lineDone(line: number[], target: number[][]): boolean {
    return JSON.stringify(cluesFromLine(line)) === JSON.stringify(target)
  }

  private renderCells(): void {
    const cells = this.cellsEl.querySelectorAll<HTMLElement>(".ng-cell")
    cells.forEach((cell) => {
      const x = Number(cell.dataset.x)
      const y = Number(cell.dataset.y)
      cell.className = "ng-cell"
      const v = this.state.grid[y][x]
      if (v === FILLED) cell.classList.add("filled")
      else if (v === MARKED) cell.classList.add("marked")
      if (this.cursor.x === x && this.cursor.y === y) cell.classList.add("cursor")
    })
    this.renderClueState()
  }

  destroy(): void {
    this.disposers.forEach((d) => d())
    this.disposers = []
    this.container.innerHTML = ""
  }
}
