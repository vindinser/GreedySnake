import { describe, it, expect } from 'vitest'
import {
  parseLevel,
  move,
  checkWin,
  cloneState,
  SokobanState,
  Cell
} from '../src/games/sokoban/logic'
import { LEVELS } from '../src/games/sokoban/levels'

function build(
  walls: Set<string>,
  targets: Set<string>,
  boxes: Set<string>,
  player: { x: number; y: number }
): SokobanState {
  const rows = 5
  const cols = 5
  const grid: Cell[][] = []
  for (let y = 0; y < rows; y++) {
    const row: Cell[] = []
    for (let x = 0; x < cols; x++) {
      if (walls.has(`${x},${y}`)) row.push('wall')
      else row.push('floor')
    }
    grid.push(row)
  }
  for (const t of targets) {
    const [x, y] = t.split(',').map(Number)
    grid[y][x] = 'target'
  }
  for (const b of boxes) {
    const [x, y] = b.split(',').map(Number)
    grid[y][x] = 'floor'
  }
  return { cols, rows, grid, player, boxes, goals: targets }
}

describe('推箱子 / parseLevel', () => {
  it('解析标准关卡：玩家、箱、目标', () => {
    const state = parseLevel([
      '#######',
      '#  .  #',
      '#  $  #',
      '#  @  #',
      '#######',
    ])
    expect(state.cols).toBe(7)
    expect(state.rows).toBe(5)
    expect(state.player).toEqual({ x: 3, y: 3 })
    expect(state.boxes.size).toBe(1)
    expect(state.goals.size).toBe(1)
    expect(state.boxes.has('3,2')).toBe(true)
    expect(state.goals.has('3,1')).toBe(true)
    // 验证：$ 是 floor（非 target），. 是 target
    expect(state.grid[2][3]).toBe('floor')
    expect(state.grid[1][3]).toBe('target')
  })

  it('* 是箱在目标上，+ 是人在目标上', () => {
    const state = parseLevel([
      '#####',
      '#+*$#',
      '#####',
    ])
    expect(state.player).toEqual({ x: 1, y: 1 })
    expect(state.boxes.has('2,1')).toBe(true)
    expect(state.goals.has('1,1')).toBe(true)
    expect(state.goals.has('2,1')).toBe(true)
    expect(state.grid[1][1]).toBe('target')
    expect(state.grid[1][2]).toBe('target')
    expect(state.grid[1][3]).toBe('floor')
  })

  it('空地图有 0 行', () => {
    const state = parseLevel([])
    expect(state.rows).toBe(0)
    expect(state.cols).toBe(0)
  })

  it('空地图有 0 行', () => {
    const state = parseLevel([])
    expect(state.rows).toBe(0)
  })

  it('每关都能解析出合理的尺寸', () => {
    for (const level of LEVELS) {
      const state = parseLevel(level)
      expect(state.rows).toBeGreaterThan(0)
      expect(state.cols).toBeGreaterThan(0)
      expect(state.boxes.size).toBeGreaterThan(0)
      expect(state.goals.size).toBeGreaterThan(0)
      let hasTarget = false
      for (let y = 0; y < state.rows; y++) {
        for (let x = 0; x < state.cols; x++) {
          if (state.grid[y][x] === 'target') hasTarget = true
        }
      }
      expect(hasTarget).toBe(true)
    }
  })
})

describe('推箱子 / move', () => {
  it('普通移动：人与格子交换位置', () => {
    const s = build(new Set(), new Set(), new Set(), { x: 1, y: 1 })
    const r = move(s, 1, 0)
    expect(r).not.toBeNull()
    expect(r!.type).toBe('move')
    expect(r!.state.player).toEqual({ x: 2, y: 1 })
  })

  it('普通移动撞墙：返回 null', () => {
    const s = build(new Set(['2,1']), new Set(), new Set(), { x: 1, y: 1 })
    expect(move(s, 1, 0)).toBeNull()
  })

  it('推动箱子：箱子移出原位', () => {
    const s = build(
      new Set(),
      new Set(['2,3']),
      new Set(['1,3']),
      { x: 0, y: 3 }
    )
    const r = move(s, 1, 0)
    expect(r).not.toBeNull()
    expect(r!.type).toBe('push')
    expect(r!.boxFrom).toBe('1,3')
    expect(r!.boxTo).toBe('2,3')
    expect(r!.state.boxes.has('2,3')).toBe(true)
    expect(r!.state.boxes.has('1,3')).toBe(false)
  })

  it('推不动：前方是墙', () => {
    const s = build(
      new Set(['2,3']),
      new Set(),
      new Set(['1,3']),
      { x: 0, y: 3 }
    )
    expect(move(s, 1, 0)).toBeNull()
  })

  it('推不动：前方有另一箱', () => {
    const s = build(
      new Set(),
      new Set(),
      new Set(['1,3', '2,3']),
      { x: 0, y: 3 }
    )
    expect(move(s, 1, 0)).toBeNull()
  })

  it('推箱子多次：连续推动', () => {
    const s = build(
      new Set(),
      new Set(['3,3']),
      new Set(['1,3']),
      { x: 0, y: 3 }
    )
    const r1 = move(s, 1, 0)
    expect(r1!.boxTo).toBe('2,3')
    const r2 = move(r1!.state, 1, 0)
    expect(r2!.boxTo).toBe('3,3')
    expect(checkWin(r2!.state)).toBe(true)
  })

  it('move 不修改原状态（纯函数）', () => {
    const s = build(
      new Set(),
      new Set(['2,3']),
      new Set(['1,3']),
      { x: 0, y: 3 }
    )
    const r = move(s, 1, 0)
    expect(r).not.toBeNull()
    expect(s.boxes.has('2,3')).toBe(false)
    expect(s.boxes.has('1,3')).toBe(true)
    expect(s.player).toEqual({ x: 0, y: 3 })
  })

  it('推箱子反向：往左推', () => {
    const s = build(
      new Set(),
      new Set(['0,3']),
      new Set(['1,3']),
      { x: 2, y: 3 }
    )
    const r = move(s, -1, 0)
    expect(r).not.toBeNull()
    expect(r!.type).toBe('push')
    expect(r!.boxFrom).toBe('1,3')
    expect(r!.boxTo).toBe('0,3')
  })
})

describe('推箱子 / checkWin', () => {
  it('全部箱子在目标上：胜利', () => {
    const state: SokobanState = {
      cols: 3, rows: 3,
      grid: [
        ['wall', 'floor', 'wall'],
        ['floor', 'target', 'floor'],
        ['wall', 'floor', 'wall'],
      ],
      player: { x: 1, y: 1 },
      boxes: new Set(['1,1']),
      goals: new Set(['1,1']),
    }
    expect(checkWin(state)).toBe(true)
  })

  it('部分箱子在目标上：未胜', () => {
    const state: SokobanState = {
      cols: 3, rows: 3,
      grid: [
        ['wall', 'floor', 'wall'],
        ['floor', 'target', 'floor'],
        ['wall', 'floor', 'wall'],
      ],
      player: { x: 1, y: 1 },
      boxes: new Set(['1,1', '0,0']),
      goals: new Set(['1,1']),
    }
    expect(checkWin(state)).toBe(false)
  })

  it('无箱子时也胜利（边界情况）', () => {
    const state: SokobanState = {
      cols: 3, rows: 3,
      grid: [
        ['wall', 'floor', 'wall'],
        ['floor', 'target', 'floor'],
        ['wall', 'floor', 'wall'],
      ],
      player: { x: 1, y: 1 },
      boxes: new Set(),
      goals: new Set(['1,1']),
    }
    expect(checkWin(state)).toBe(true)
  })
})

describe('推箱子 / cloneState', () => {
  it('深拷贝：修改不影响原状态', () => {
    const original = build(new Set(), new Set(), new Set(), { x: 1, y: 1 })
    const cloned = cloneState(original)
    cloned.boxes.add('9,9')
    expect(original.boxes.has('9,9')).toBe(false)
    expect(cloned.boxes.has('9,9')).toBe(true)
  })
})