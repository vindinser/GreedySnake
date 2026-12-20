
// 数独：求解 / 唯一解生成 / 冲突检测纯逻辑，不碰 DOM
// 格子：0 空 / 1-9 数字

export const SIZE = 9
export const BOX = 3

export type Rng = () => number

export type Board = number[][]

export function emptyBoard(): Board {
  return Array.from({ length: SIZE }, () => new Array<number>(SIZE).fill(0))
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => [...row])
}

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < SIZE && c >= 0 && c < SIZE
}

// 放置合法性：行/列/宫无重复
export function canPlace(board: Board, r: number, c: number, n: number): boolean {
  if (!inBounds(r, c) || n < 1 || n > 9) return false
  if (board[r][c] !== 0) return false
  for (let i = 0; i < SIZE; i++) {
    if (board[r][i] === n) return false
    if (board[i][c] === n) return false
  }
  const br = Math.floor(r / BOX) * BOX
  const bc = Math.floor(c / BOX) * BOX
  for (let y = 0; y < BOX; y++) {
    for (let x = 0; x < BOX; x++) {
      if (board[br + y][bc + x] === n) return false
    }
  }
  return true
}

// 初始盘面合法性（不含待放数字）
export function isValidBoard(board: Board): boolean {
  const seen = new Set<string>()
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const n = board[r][c]
      if (n === 0) continue
      if (n < 1 || n > 9) return false
      for (let i = 0; i < SIZE; i++) {
        if (i !== c && board[r][i] === n) return false
        if (i !== r && board[i][c] === n) return false
      }
      const br = Math.floor(r / BOX) * BOX
      const bc = Math.floor(c / BOX) * BOX
      for (let y = 0; y < BOX; y++) {
        for (let x = 0; x < BOX; x++) {
          const rr = br + y
          const cc = bc + x
          if ((rr !== r || cc !== c) && board[rr][cc] === n) return false
        }
      }
    }
  }
  return true
}

// 冲突格集合（玩家可看到哪里错了）
export function conflicts(board: Board): Set<string> {
  const bad = new Set<string>()
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const n = board[r][c]
      if (n === 0) continue
      for (let i = 0; i < SIZE; i++) {
        if (i !== c && board[r][i] === n) {
          bad.add(r + "," + c)
          bad.add(r + "," + i)
        }
        if (i !== r && board[i][c] === n) {
          bad.add(r + "," + c)
          bad.add(i + "," + c)
        }
      }
    }
  }
  for (let br = 0; br < SIZE; br += BOX) {
    for (let bc = 0; bc < SIZE; bc += BOX) {
      const seen = new Map<number, [number, number][]>()
      for (let y = 0; y < BOX; y++) {
        for (let x = 0; x < BOX; x++) {
          const n = board[br + y][bc + x]
          if (n === 0) continue
          if (!seen.has(n)) seen.set(n, [])
          seen.get(n)!.push([br + y, bc + x])
        }
      }
      seen.forEach((cells) => {
        if (cells.length > 1) cells.forEach(([r, c]) => bad.add(r + "," + c))
      })
    }
  }
  return bad
}

export function isComplete(board: Board): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] === 0) return false
    }
  }
  return isValidBoard(board)
}

// 候选数（排除行/列/宫已用）
export function candidates(board: Board, r: number, c: number): number[] {
  if (board[r][c] !== 0) return []
  const used = new Set<number>()
  for (let i = 0; i < SIZE; i++) {
    used.add(board[r][i])
    used.add(board[i][c])
  }
  const br = Math.floor(r / BOX) * BOX
  const bc = Math.floor(c / BOX) * BOX
  for (let y = 0; y < BOX; y++) {
    for (let x = 0; x < BOX; x++) used.add(board[br + y][bc + x])
  }
  const list: number[] = []
  for (let n = 1; n <= 9; n++) if (!used.has(n)) list.push(n)
  return list
}

// 回溯求解（返回第一个解或 null）
export function solve(board: Board): Board | null {
  const next = cloneBoard(board)
  if (!isValidBoard(next)) return null
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (next[r][c] !== 0) continue
      for (let n = 1; n <= 9; n++) {
        if (canPlace(next, r, c, n)) {
          next[r][c] = n
          const result = solve(next)
          if (result) return result
          next[r][c] = 0
        }
      }
      return null
    }
  }
  return next
}

// 解数量（上限截断，用于唯一解校验）
export function countSolutions(board: Board, limit: number): number {
  const next = cloneBoard(board)
  // 计数：找到 limit 个即停
  const found = { n: 0 }
  const countWalk = (): boolean => {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (next[r][c] !== 0) continue
        for (let n = 1; n <= 9; n++) {
          if (canPlace(next, r, c, n)) {
            next[r][c] = n
            if (countWalk()) found.n++
            next[r][c] = 0
            if (found.n >= limit) return true
          }
        }
        return false
      }
    }
    found.n++
    return found.n >= limit
  }
  countWalk()
  return found.n
}

// 生成：洗牌求解得完整解，再按难度挖洞并保证唯一解
export function generateSolved(rng: Rng): Board {
  const board = emptyBoard()
  const shuffle = <T>(arr: T[]): T[] => {
    const next = [...arr]
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      const tmp = next[i]
      next[i] = next[j]
      next[j] = tmp
    }
    return next
  }
  const fill = (): boolean => {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (board[r][c] !== 0) continue
        for (const n of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
          if (canPlace(board, r, c, n)) {
            board[r][c] = n
            if (fill()) return true
            board[r][c] = 0
          }
        }
        return false
      }
    }
    return true
  }
  fill()
  return board
}

export type Difficulty = "easy" | "medium" | "hard" | "expert"

const EMPTY_TARGET: Record<Difficulty, number> = {
  easy: 38,
  medium: 46,
  hard: 52,
  expert: 56
}

// 挖洞：随机顺序，每挖一格验证仍唯一解
export function makePuzzle(difficulty: Difficulty, rng: Rng): Board {
  const solved = generateSolved(rng)
  const puzzle = cloneBoard(solved)
  const order: [number, number][] = []
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) order.push([r, c])
  }
  // 洗牌顺序
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = order[i]
    order[i] = order[j]
    order[j] = tmp
  }
  let removed = 0
  const target = EMPTY_TARGET[difficulty]
  for (const [r, c] of order) {
    if (removed >= target) break
    const backup = puzzle[r][c]
    if (backup === 0) continue
    puzzle[r][c] = 0
    if (countSolutions(puzzle, 2) !== 1) {
      puzzle[r][c] = backup // 挖掉会多解，回填
    } else {
      removed++
    }
  }
  return puzzle
}
