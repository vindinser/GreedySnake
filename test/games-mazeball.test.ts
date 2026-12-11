import { describe, it, expect } from 'vitest'
import {
  BALL_RADIUS,
  HOLE_RADIUS,
  MAX_SPEED,
  cellCenter,
  generateMaze,
  solvePath,
  stepBall
} from '../src/games/mazeball/logic'

function seededMaze(size = 9, seed = 1) {
  return generateMaze(size, seed)
}

describe('重力迷宫 / 迷宫生成', () => {
  it('尺寸为奇数且四周是墙', () => {
    const maze = seededMaze(9, 1)
    expect(maze.width).toBe(9)
    expect(maze.height).toBe(9)
    for (let i = 0; i < maze.width; i++) {
      expect(maze.walls[0][i]).toBe(true)
      expect(maze.walls[maze.height - 1][i]).toBe(true)
      expect(maze.walls[i][0]).toBe(true)
      expect(maze.walls[i][maze.width - 1]).toBe(true)
    }
  })

  it('起点和终点都是通路', () => {
    const maze = seededMaze(11, 2)
    expect(maze.walls[maze.start[1]][maze.start[0]]).toBe(false)
    expect(maze.walls[maze.exit[1]][maze.exit[0]]).toBe(false)
  })

  it('存在从起点到终点的路径', () => {
    const maze = seededMaze(11, 3)
    const path = solvePath(maze)
    expect(path.length).toBeGreaterThan(0)
    expect(path[0]).toEqual(maze.start)
    expect(path[path.length - 1]).toEqual(maze.exit)
    for (let i = 1; i < path.length; i++) {
      const dx = Math.abs(path[i][0] - path[i - 1][0])
      const dz = Math.abs(path[i][1] - path[i - 1][1])
      expect(dx + dz).toBe(1)
    }
  })

  it('洞不会落在唯一解路径上', () => {
    const maze = seededMaze(13, 4)
    const onPath = new Set(maze.path.map(([col, row]) => `${col}:${row}`))
    for (const hole of maze.holes) {
      expect(onPath.has(`${hole[0]}:${hole[1]}`)).toBe(false)
    }
  })

  it('相同种子生成相同迷宫', () => {
    expect(generateMaze(9, 7)).toEqual(generateMaze(9, 7))
  })
})

describe('重力迷宫 / 坐标', () => {
  it('迷宫中心与角落坐标', () => {
    const maze = seededMaze(9, 1)
    expect(cellCenter(maze, [4, 4])).toEqual({ x: 0, z: 0 })
    expect(cellCenter(maze, [1, 1])).toEqual({ x: -3, z: -3 })
  })
})

describe('重力迷宫 / 滚球', () => {
  it('倾斜会给球加速度', () => {
    const maze = seededMaze(9, 1)
    const start = cellCenter(maze, maze.start)
    const result = stepBall({ x: start.x, z: start.z, vx: 0, vz: 0 }, 1, 0, 0.1, maze)
    expect(result.ball.vx).toBeGreaterThan(0)
    expect(result.fell).toBe(false)
  })

  it('速度有上限', () => {
    const maze = seededMaze(9, 1)
    const start = cellCenter(maze, maze.start)
    const result = stepBall({ x: start.x, z: start.z, vx: 100, vz: 100 }, 0, 0, 0.01, maze)
    expect(Math.hypot(result.ball.vx, result.ball.vz)).toBeLessThanOrEqual(MAX_SPEED + 1e-6)
  })

  it('不倾斜时速度会衰减', () => {
    const maze = seededMaze(9, 1)
    const start = cellCenter(maze, maze.start)
    const result = stepBall({ x: start.x, z: start.z, vx: 4, vz: 0 }, 0, 0, 0.5, maze)
    expect(Math.abs(result.ball.vx)).toBeLessThan(4)
  })

  it('撞墙会反弹', () => {
    const maze = seededMaze(9, 1)
    const start = cellCenter(maze, maze.start)
    // 起点左侧就是外墙，向左推应该被弹回
    const result = stepBall({ x: start.x, z: start.z, vx: -3, vz: 0 }, 0, 0, 0.3, maze)
    expect(result.ball.x).toBeGreaterThanOrEqual(start.x - 0.5 - BALL_RADIUS + 1e-6)
    expect(result.ball.vx).toBeGreaterThanOrEqual(-3)
  })

  it('滚进洞会判定失败', () => {
    const maze = seededMaze(9, 1)
    const hole = maze.holes[0]
    expect(hole).toBeDefined()
    const center = cellCenter(maze, hole)
    const result = stepBall({ x: center.x, z: center.z, vx: 0, vz: 0 }, 0, 0, 0, maze)
    expect(result.fell).toBe(true)
    expect(HOLE_RADIUS).toBeGreaterThan(0)
  })

  it('到达出口会判定通关', () => {
    const maze = seededMaze(9, 1)
    const center = cellCenter(maze, maze.exit)
    const result = stepBall({ x: center.x, z: center.z, vx: 0, vz: 0 }, 0, 0, 0, maze)
    expect(result.reached).toBe(true)
  })
})