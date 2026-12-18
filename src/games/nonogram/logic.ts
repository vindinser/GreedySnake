
// 数织：行列线索 / 填涂判定 / 胜利检查纯逻辑，不碰 DOM
// 格子状态：0 空 / 1 填 / 2 标记（X）

export const EMPTY = 0
export const FILLED = 1
export const MARKED = 2

export interface NonogramState {
  width: number
  height: number
  solution: number[][] // 1 填 / 0 空
  grid: number[][] // 玩家当前状态
  rowClues: number[][][]
  colClues: number[][][]
}

// 从解答推导行列线索
export function cluesFromLine(line: number[]): number[][] {
  const clues: number[][] = []
  let run = 0
  for (const cell of line) {
    if (cell === 1) run++
    else if (run > 0) { clues.push([run]); run = 0 }
  }
  if (run > 0) clues.push([run])
  if (clues.length === 0) clues.push([])
  return clues
}

export function cluesFromSolution(solution: number[][]): { rows: number[][][]; cols: number[][][] } {
  const rows = solution.map(cluesFromLine)
  const cols: number[][][] = []
  for (let c = 0; c < solution[0].length; c++) {
    const line = solution.map((row) => row[c])
    cols.push(cluesFromLine(line))
  }
  return { rows, cols }
}

export function createState(width: number, height: number, solution: number[][]): NonogramState {
  const grid: number[][] = []
  for (let r = 0; r < height; r++) grid.push(new Array(width).fill(EMPTY))
  const { rows, cols } = cluesFromSolution(solution)
  return { width, height, solution, grid, rowClues: rows, colClues: cols }
}

export function inBounds(state: NonogramState, x: number, y: number): boolean {
  return x >= 0 && x < state.width && y >= 0 && y < state.height
}

// 填涂（在界内且不是标记时填；已填则清空）
export function paintCell(state: NonogramState, x: number, y: number): NonogramState {
  if (!inBounds(state, x, y)) return state
  const grid = state.grid.map((row) => [...row])
  grid[y][x] = grid[y][x] === FILLED ? EMPTY : FILLED
  return { ...state, grid }
}

// 标记 X（切换）
export function markCell(state: NonogramState, x: number, y: number): NonogramState {
  if (!inBounds(state, x, y)) return state
  const grid = state.grid.map((row) => [...row])
  grid[y][x] = grid[y][x] === MARKED ? EMPTY : MARKED
  return { ...state, grid }
}

// 胜利：所有应填的格子已填，且没有错填
export function checkWin(state: NonogramState): boolean {
  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      const should = state.solution[y][x] === 1
      const is = state.grid[y][x] === FILLED
      if (should !== is) return false
    }
  }
  return true
}

// 行/列当前填涂线索（用于错误提示可选）
export function lineProgress(state: NonogramState, y: number): number[][] {
  return cluesFromLine(state.grid[y])
}

export function colProgress(state: NonogramState, x: number): number[][] {
  return cluesFromLine(state.grid.map((row) => row[x]))
}
