
// 推箱子纯逻辑：关卡解析 / 推动判定 / 胜负判定 / 撤销
// 关卡字符：# 墙 | @ 人(空地) | + 人(目标) | $ 箱(空地) | . 目标 | * 箱(目标)

export type Cell = "wall" | "floor" | "target"

export interface SokobanState {
  cols: number
  rows: number
  grid: Cell[][]
  player: { x: number; y: number }
  boxes: Set<string>
  goals: Set<string>
}

export interface MoveResult {
  state: SokobanState
  type: "move" | "push"
  boxFrom?: string
  boxTo?: string
}

function key(x: number, y: number): string {
  return x + "," + y
}

export function parseLevel(map: string[]): SokobanState {
  const rows = map.length
  const cols = Math.max(0, ...map.map((r) => r.length))
  const grid: Cell[][] = []
  const boxes = new Set<string>()
  const goals = new Set<string>()
  let player = { x: 0, y: 0 }

  for (let y = 0; y < rows; y++) {
    const row: Cell[] = []
    const line = map[y] || ""
    for (let x = 0; x < cols; x++) {
      const ch = line[x] || " "
      switch (ch) {
        case "#":
          row.push("wall")
          break
        case "@":
          row.push("floor")
          player = { x, y }
          break
        case "+":
          row.push("target")
          goals.add(key(x, y))
          player = { x, y }
          break
        case "$":
          row.push("floor")
          boxes.add(key(x, y))
          break
        case ".":
          row.push("target")
          goals.add(key(x, y))
          break
        case "*":
          row.push("target")
          goals.add(key(x, y))
          boxes.add(key(x, y))
          break
        default:
          row.push("floor")
      }
    }
    grid.push(row)
  }

  return { cols, rows, grid, player, boxes, goals }
}

export function isWall(state: SokobanState, x: number, y: number): boolean {
  if (y < 0 || y >= state.rows || x < 0 || x >= state.cols) return true
  return state.grid[y][x] === "wall"
}

export function checkWin(state: SokobanState): boolean {
  for (const box of state.boxes) {
    if (!state.goals.has(box)) return false
  }
  return true
}

export function move(state: SokobanState, dx: number, dy: number): MoveResult | null {
  const nx = state.player.x + dx
  const ny = state.player.y + dy

  if (isWall(state, nx, ny)) return null

  const boxKey = key(nx, ny)
  if (state.boxes.has(boxKey)) {
    const bx = nx + dx
    const by = ny + dy
    if (isWall(state, bx, by) || state.boxes.has(key(bx, by))) return null

    const newBoxes = new Set(state.boxes)
    newBoxes.delete(boxKey)
    newBoxes.add(key(bx, by))

    return {
      state: { ...state, player: { x: nx, y: ny }, boxes: newBoxes },
      type: "push",
      boxFrom: boxKey,
      boxTo: key(bx, by)
    }
  }

  return {
    state: { ...state, player: { x: nx, y: ny } },
    type: "move"
  }
}

export function cloneState(state: SokobanState): SokobanState {
  return {
    ...state,
    grid: state.grid.map((row) => [...row]),
    boxes: new Set(state.boxes)
  }
}
