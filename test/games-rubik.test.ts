import { describe, it, expect } from 'vitest'
import {
  FACES,
  SOLVED_STATE,
  applyMove,
  applyMoves,
  inverseMove,
  isLegal,
  isSolved,
  scramble
} from '../src/games/rubik/logic'

function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

describe('魔方 / 初始状态', () => {
  it('54 个贴纸、合法且已复原', () => {
    expect(SOLVED_STATE).toHaveLength(54)
    expect(isLegal(SOLVED_STATE)).toBe(true)
    expect(isSolved(SOLVED_STATE)).toBe(true)
  })
})

describe('魔方 / 转动置换', () => {
  it('每个转动做四次回到初始状态', () => {
    for (const face of FACES) {
      let state = SOLVED_STATE.slice()
      for (let i = 0; i < 4; i++) state = applyMove(state, face)
      expect(state, `${face} x4`).toEqual(SOLVED_STATE)
    }
  })

  it('转动与逆转动互相抵消', () => {
    for (const face of FACES) {
      const move = face
      const inverse = inverseMove(move)
      expect(applyMoves(SOLVED_STATE, [move, inverse])).toEqual(SOLVED_STATE)
      expect(applyMoves(SOLVED_STATE, [inverse, move])).toEqual(SOLVED_STATE)
    }
  })

  it('任意一次转动都会打乱复原状态', () => {
    for (const face of FACES) {
      const next = applyMove(SOLVED_STATE, face)
      expect(isSolved(next), face).toBe(false)
      expect(isLegal(next), face).toBe(true)
    }
  })

  it('不改动传入的状态数组', () => {
    const state = SOLVED_STATE.slice()
    const snapshot = state.slice()
    applyMove(state, 'U')
    expect(state).toEqual(snapshot)
  })
});

describe('魔方 / 打乱', () => {
  it('生成指定步数且相邻不同面', () => {
    const moves = scramble(20, seeded(1))
    expect(moves).toHaveLength(20)
    for (let i = 1; i < moves.length; i++) {
      expect(moves[i][0]).not.toBe(moves[i - 1][0])
    }
  })

  it('相同随机序列生成相同打乱', () => {
    expect(scramble(12, seeded(9))).toEqual(scramble(12, seeded(9)))
  })

  it('打乱后的状态合法且未复原', () => {
    const state = applyMoves(SOLVED_STATE, scramble(20, seeded(3)))
    expect(isLegal(state)).toBe(true)
    expect(isSolved(state)).toBe(false)
  })

  it('按逆序执行逆转动可以复原', () => {
    const moves = scramble(20, seeded(5))
    const scrambled = applyMoves(SOLVED_STATE, moves)
    const restored = applyMoves(scrambled, moves.slice().reverse().map(inverseMove))
    expect(isSolved(restored)).toBe(true)
  })
})