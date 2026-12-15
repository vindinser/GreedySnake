
import { InputManager, Direction } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  createBoard,
  legalMoves,
  placeStone,
  isGameOver,
  countStones,
  winner,
  bestMove,
  BLACK,
  WHITE,
  BOARD_SIZE,
  Board,
  Position
} from "./logic"
import mountConsole from "./template"

const BEST_KEY = "reversi.best"

export default class Reversi {
  private container: HTMLElement
  private boardEl!: HTMLElement
  private scoreEl!: HTMLElement
  private turnEl!: HTMLElement
  private overlayEl!: HTMLElement
  private finalEl!: HTMLElement
  private againBtn!: HTMLButtonElement
  private cells: HTMLElement[][] = []
  private board: Board
  private cursor: Position = { row: 2, col: 2 }
  private legal: Position[] = []
  private turn: number = BLACK
  private over = false
  private thinking = false
  private timer: number | null = null
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement) {
    this.container = container
    mountConsole(container)
    this.board = createBoard()
    this.cacheElements()
    this.buildCells()
    this.bindInput()
    this.refresh()
  }

  private cacheElements(): void {
    this.boardEl = this.container.querySelector(".rv-board")!
    this.scoreEl = this.container.querySelector(".rv-score strong")!
    this.turnEl = this.container.querySelector(".rv-turn")!
    this.overlayEl = this.container.querySelector(".rv-overlay")!
    this.finalEl = this.container.querySelector(".rv-final")!
    this.againBtn = this.container.querySelector(".rv-again")!
  }

  private buildCells(): void {
    this.cells = []
    for (let r = 0; r < BOARD_SIZE; r++) {
      const row: HTMLElement[] = []
      for (let c = 0; c < BOARD_SIZE; c++) {
        const cell = document.createElement("div")
        cell.className = "rv-cell"
        cell.dataset.row = String(r)
        cell.dataset.col = String(c)
        cell.addEventListener("pointerdown", () => this.tapCell(r, c))
        this.boardEl.appendChild(cell)
        row.push(cell)
      }
      this.cells.push(row)
    }
  }

  private bindInput(): void {
    const input = new InputManager(this.container)
    this.disposers.push(input.onDirection((dir: Direction) => this.moveCursor(dir)))
    this.disposers.push(input.onKey("Enter", () => this.tryPlace()))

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

    press('.cn-key[data-dir="up"]', () => this.moveCursor("up"))
    press('.cn-key[data-dir="down"]', () => this.moveCursor("down"))
    press('.cn-key[data-dir="left"]', () => this.moveCursor("left"))
    press('.cn-key[data-dir="right"]', () => this.moveCursor("right"))
    press('.cn-key[data-hold="place"]', () => this.tryPlace())
    press('.cn-key[data-hold="restart"]', () => this.restart())

    this.againBtn.addEventListener("click", () => this.restart())
    this.disposers.push(() => this.againBtn.removeEventListener("click", () => this.restart()))
  }

  private moveCursor(dir: Direction): void {
    if (this.over) return
    const delta: Record<Direction, [number, number]> = {
      up: [-1, 0],
      down: [1, 0],
      left: [0, -1],
      right: [0, 1]
    }
    const [dr, dc] = delta[dir]
    this.cursor = {
      row: Math.max(0, Math.min(BOARD_SIZE - 1, this.cursor.row + dr)),
      col: Math.max(0, Math.min(BOARD_SIZE - 1, this.cursor.col + dc))
    }
    audio.play("move")
    this.renderCells()
  }

  private tapCell(row: number, col: number): void {
    if (this.over || this.thinking || this.turn !== BLACK) return
    this.cursor = { row, col }
    this.tryPlace()
  }

  private tryPlace(): void {
    if (this.over || this.thinking || this.turn !== BLACK) return
    const { row, col } = this.cursor
    if (this.legal.some((m) => m.row === row && m.col === col)) {
      this.applyMove(row, col, BLACK)
    } else {
      audio.play("error")
    }
  }

  private applyMove(row: number, col: number, player: number): void {
    this.board = placeStone(this.board, row, col, player)
    audio.play("place")
    this.afterMove(player)
  }

  // 一方落子后：换手；无子可下则跳过；双跳过则终局
  private afterMove(mover: number): void {
    this.turn = mover === BLACK ? WHITE : BLACK
    this.refresh()
    if (isGameOver(this.board)) {
      this.endGame()
      return
    }
    if (!legalMoves(this.board, this.turn).length) {
      // 无子可下：自动跳过
      audio.play("click")
      this.turn = mover
      this.refresh()
      if (isGameOver(this.board)) {
        this.endGame()
        return
      }
      if (this.turn === WHITE) this.scheduleAi()
      return
    }
    if (this.turn === WHITE) this.scheduleAi()
  }

  private scheduleAi(): void {
    this.thinking = true
    this.refresh()
    // 下一帧再算，先把"思考中"画出来
    this.timer = window.setTimeout(() => {
      this.timer = null
      const move = bestMove(this.board, WHITE)
      this.thinking = false
      if (move.row >= 0) {
        this.applyMove(move.row, move.col, WHITE)
      } else if (isGameOver(this.board)) {
        this.endGame()
      }
    }, 30)
  }

  private refresh(): void {
    this.legal = this.turn === BLACK ? legalMoves(this.board, BLACK) : []
    const black = countStones(this.board, BLACK)
    const white = countStones(this.board, WHITE)
    this.scoreEl.textContent = String(black)
    this.container.querySelectorAll(".rv-score strong")[1]!.textContent = String(white)
    this.turnEl.textContent = this.over
      ? "终局"
      : this.thinking
        ? "电脑思考中…"
        : this.turn === BLACK
          ? "你的回合"
          : "电脑回合"
    this.renderCells()
    this.overlayEl.hidden = !this.over
  }

  private renderCells(): void {
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const cell = this.cells[r][c]
        cell.className = "rv-cell"
        const value = this.board[r][c]
        if (value === BLACK) cell.classList.add("black")
        else if (value === WHITE) cell.classList.add("white")
        if (this.legal.some((m) => m.row === r && m.col === c)) cell.classList.add("hint")
        if (this.cursor.row === r && this.cursor.col === c) cell.classList.add("cursor")
      }
    }
  }

  private endGame(): void {
    this.over = true
    this.thinking = false
    const result = winner(this.board)
    const black = countStones(this.board, BLACK)
    const white = countStones(this.board, WHITE)
    this.finalEl.textContent = "黑 " + black + " : " + white + " 白" + (result === BLACK ? " · 你赢了!" : result === WHITE ? " · 电脑胜" : " · 平局")
    this.saveBest(black)
    audio.play(result === BLACK ? "win" : "lose")
    this.refresh()
  }

  private saveBest(black: number): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || black > best) storage.set(BEST_KEY, black)
  }

  private restart(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer)
      this.timer = null
    }
    this.board = createBoard()
    this.cursor = { row: 2, col: 2 }
    this.turn = BLACK
    this.over = false
    this.thinking = false
    this.refresh()
  }

  destroy(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer)
      this.timer = null
    }
    this.disposers.forEach((d) => d())
    this.disposers = []
    this.container.innerHTML = ""
  }
}
