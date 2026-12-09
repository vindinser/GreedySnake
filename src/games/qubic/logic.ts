// 立体井字棋 Qubic：4×4×4 棋盘、76 条获胜线、胜负判定与带剪枝的 AI
export const SIZE = 4
export const CELL_COUNT = SIZE * SIZE * SIZE
export const HUMAN = 1
export const AI = 2

export type Cell3 = [number, number, number]

export function indexOf(x: number, y: number, z: number): number {
  return (x * SIZE + y) * SIZE + z
}

export function cellOf(index: number): Cell3 {
  const z = index % SIZE
  const y = Math.floor(index / SIZE) % SIZE
  const x = Math.floor(index / (SIZE * SIZE))
  return [x, y, z]
}

export function inside(x: number, y: number, z: number): boolean {
  return x >= 0 && x < SIZE && y >= 0 && y < SIZE && z >= 0 && z < SIZE
}

const DIRECTIONS: Cell3[] = []
for (let dx = -1; dx <= 1; dx++) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dz = -1; dz <= 1; dz++) {
      if (dx !== 0 || dy !== 0 || dz !== 0) DIRECTIONS.push([dx, dy, dz])
    }
  }
}

function buildLines(): number[][] {
  const lines: number[][] = []
  const seen = new Set<string>()
  for (const [dx, dy, dz] of DIRECTIONS) {
    for (let x = 0; x < SIZE; x++) {
      for (let y = 0; y < SIZE; y++) {
        for (let z = 0; z < SIZE; z++) {
          const line: number[] = []
          for (let step = 0; step < SIZE; step++) {
            const nx = x + dx * step
            const ny = y + dy * step
            const nz = z + dz * step
            if (!inside(nx, ny, nz)) break
            line.push(indexOf(nx, ny, nz))
          }
          if (line.length !== SIZE) continue
          line.sort((a, b) => a - b)
          const key = line.join(',')
          if (seen.has(key)) continue
          seen.add(key)
          lines.push(line)
        }
      }
    }
  }
  return lines
}

export const WIN_LINES: number[][] = buildLines()

const LINE_COUNT_BY_CELL = new Array(CELL_COUNT).fill(0)
for (const line of WIN_LINES) {
  for (const index of line) LINE_COUNT_BY_CELL[index]++
}

export function emptyBoard(): number[] {
  return new Array(CELL_COUNT).fill(0)
}

export function winner(board: number[]): number {
  for (const line of WIN_LINES) {
    const first = board[line[0]]
    if (!first) continue
    if (board[line[1]] === first && board[line[2]] === first && board[line[3]] === first) return first
  }
  return 0
}

export function winningLine(board: number[]): number[] | null {
  for (const line of WIN_LINES) {
    const first = board[line[0]]
    if (!first) continue
    if (board[line[1]] === first && board[line[2]] === first && board[line[3]] === first) return line
  }
  return null
}

export function availableCells(board: number[]): number[] {
  const cells: number[] = []
  for (let i = 0; i < CELL_COUNT; i++) if (board[i] === 0) cells.push(i)
  return cells
}

export function isFull(board: number[]): boolean {
  return board.every(value => value !== 0)
}

export function wouldWin(board: number[], index: number, player: number): boolean {
  if (board[index] !== 0) return false
  const next = board.slice()
  next[index] = player
  return winner(next) === player
}

function centerBonus(index: number): number {
  const [x, y, z] = cellOf(index)
  const distance = Math.abs(x - 1.5) + Math.abs(y - 1.5) + Math.abs(z - 1.5)
  return 3 - distance
}

export function evaluate(board: number[], aiPlayer: number): number {
  const humanPlayer = aiPlayer === AI ? HUMAN : AI
  let score = 0
  for (const line of WIN_LINES) {
    let ai = 0
    let human = 0
    for (const index of line) {
      if (board[index] === aiPlayer) ai++
      else if (board[index] === humanPlayer) human++
    }
    if (ai > 0 && human > 0) continue
    if (ai > 0) score += Math.pow(10, ai)
    else if (human > 0) score -= Math.pow(10, human)
  }
  for (let i = 0; i < CELL_COUNT; i++) {
    if (board[i] === aiPlayer) score += centerBonus(i)
    else if (board[i] === humanPlayer) score -= centerBonus(i)
  }
  return score
}

export function candidateMoves(board: number[], limit = 12): number[] {
  const occupied: number[] = []
  for (let i = 0; i < CELL_COUNT; i++) if (board[i] !== 0) occupied.push(i)
  if (occupied.length === 0) {
    const centers: number[] = []
    for (let x = 1; x <= 2; x++) for (let y = 1; y <= 2; y++) for (let z = 1; z <= 2; z++) centers.push(indexOf(x, y, z))
    return centers
  }
  const candidates: number[] = []
  for (let i = 0; i < CELL_COUNT; i++) {
    if (board[i] !== 0) continue
    const [x, y, z] = cellOf(i)
    let nearPiece = false
    for (const other of occupied) {
      const [ox, oy, oz] = cellOf(other)
      if (Math.max(Math.abs(x - ox), Math.abs(y - oy), Math.abs(z - oz)) <= 1) {
        nearPiece = true
        break
      }
    }
    if (nearPiece) candidates.push(i)
  }
  candidates.sort((a, b) => {
    const scoreA = LINE_COUNT_BY_CELL[a] + centerBonus(a)
    const scoreB = LINE_COUNT_BY_CELL[b] + centerBonus(b)
    return scoreB - scoreA
  })
  return candidates.slice(0, limit)
}

function other(player: number): number {
  return player === AI ? HUMAN : AI
}

function minimax(
  board: number[],
  depth: number,
  alpha: number,
  beta: number,
  turn: number,
  aiPlayer: number
): number {
  const won = winner(board)
  if (won === aiPlayer) return 100000 - depth
  if (won) return -100000 + depth
  if (depth === 0 || isFull(board)) return evaluate(board, aiPlayer)

  const moves = candidateMoves(board, 8)
  if (moves.length === 0) return evaluate(board, aiPlayer)

  if (turn === aiPlayer) {
    let value = -Infinity
    for (const move of moves) {
      const next = board.slice()
      next[move] = turn
      value = Math.max(value, minimax(next, depth - 1, alpha, beta, other(turn), aiPlayer))
      alpha = Math.max(alpha, value)
      if (beta <= alpha) break
    }
    return value
  }

  let value = Infinity
  for (const move of moves) {
    const next = board.slice()
    next[move] = turn
    value = Math.min(value, minimax(next, depth - 1, alpha, beta, other(turn), aiPlayer))
    beta = Math.min(beta, value)
    if (beta <= alpha) break
  }
  return value
}

export function bestMove(board: number[], player: number, depth = 2): number {
  const opponent = other(player)
  const empties = availableCells(board)
  if (empties.length === 0) return -1

  // 一步胜负必须在全部空格上检查，不能被候选剪枝漏掉
  for (const move of empties) {
    if (wouldWin(board, move, player)) return move
  }
  for (const move of empties) {
    if (wouldWin(board, move, opponent)) return move
  }

  const moves = candidateMoves(board, 12)
  if (moves.length === 0) return empties[0]
  if (moves.length === 1) return moves[0]

  let best = moves[0]
  let bestScore = -Infinity
  for (const move of moves) {
    const next = board.slice()
    next[move] = player
    const score = minimax(next, depth, -Infinity, Infinity, opponent, player)
    if (score > bestScore) {
      bestScore = score
      best = move
    }
  }
  return best
}