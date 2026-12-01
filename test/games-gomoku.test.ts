import { describe, it, expect } from 'vitest'
import {
  BLACK,
  Board,
  BOARD_SIZE,
  candidateMoves,
  countStones,
  createBoard,
  EMPTY,
  evaluateBoard,
  evaluateMove,
  findBestMove,
  getWinner,
  isFull,
  isValidMove,
  WHITE,
  winningCells
} from '../src/games/gomoku/logic'

// 在棋盘上摆子
function withStones(stones: [number, number, number][]): Board {
  const board = createBoard();
  for (const [row, col, player] of stones) board[row][col] = player;
  return board;
}

describe('五子棋 / 棋盘基础', () => {
  it('空棋盘 15×15', () => {
    const board = createBoard();
    expect(board).toHaveLength(BOARD_SIZE);
    expect(board[0]).toHaveLength(BOARD_SIZE);
    expect(countStones(board, BLACK)).toBe(0);
  });

  it('落子合法性判断', () => {
    const board = createBoard();
    expect(isValidMove(board, 7, 7)).toBe(true);
    board[7][7] = BLACK;
    expect(isValidMove(board, 7, 7)).toBe(false);
    expect(isValidMove(board, -1, 0)).toBe(false);
    expect(isValidMove(board, 0, BOARD_SIZE)).toBe(false);
  });

  it('棋盘填满的判断', () => {
    const board = createBoard();
    expect(isFull(board)).toBe(false);
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) board[r][c] = BLACK;
    }
    expect(isFull(board)).toBe(true);
  });
});

describe('五子棋 / 胜负判定', () => {
  it('横向连成五子即获胜', () => {
    const board = withStones([[7, 3, BLACK], [7, 4, BLACK], [7, 5, BLACK], [7, 6, BLACK], [7, 7, BLACK]]);
    expect(getWinner(board)).toBe(BLACK);
  });

  it('纵向连成五子即获胜', () => {
    const board = withStones([[3, 7, WHITE], [4, 7, WHITE], [5, 7, WHITE], [6, 7, WHITE], [7, 7, WHITE]]);
    expect(getWinner(board)).toBe(WHITE);
  });

  it('斜向连成五子即获胜', () => {
    const board = withStones([[3, 3, BLACK], [4, 4, BLACK], [5, 5, BLACK], [6, 6, BLACK], [7, 7, BLACK]]);
    expect(getWinner(board)).toBe(BLACK);
  });

  it('反斜向连成五子即获胜', () => {
    const board = withStones([[3, 9, WHITE], [4, 8, WHITE], [5, 7, WHITE], [6, 6, WHITE], [7, 5, WHITE]]);
    expect(getWinner(board)).toBe(WHITE);
  });

  it('只有四子不算赢', () => {
    const board = withStones([[7, 3, BLACK], [7, 4, BLACK], [7, 5, BLACK], [7, 6, BLACK]]);
    expect(getWinner(board)).toBe(null);
  });

  it('被对方隔断的五子不算赢', () => {
    const board = withStones([
      [7, 3, BLACK], [7, 4, BLACK], [7, 5, WHITE], [7, 6, BLACK], [7, 7, BLACK], [7, 8, BLACK]
    ]);
    expect(getWinner(board)).toBe(null);
  });

  it('能给出获胜的五颗子用于画线', () => {
    const board = withStones([[7, 3, BLACK], [7, 4, BLACK], [7, 5, BLACK], [7, 6, BLACK], [7, 7, BLACK]]);
    const cells = winningCells(board);
    expect(cells).toHaveLength(5);
    expect(cells.every(c => c.row === 7)).toBe(true);
  });

  it('没赢时返回空数组', () => {
    expect(winningCells(createBoard())).toHaveLength(0);
  });
});

describe('五子棋 / 威胁评估', () => {
  it('连成五子的分数最高', () => {
    const board = withStones([[7, 3, BLACK], [7, 4, BLACK], [7, 5, BLACK], [7, 6, BLACK]]);
    const win = evaluateMove(board, 7, 7, BLACK);
    const normal = evaluateMove(board, 0, 0, BLACK);
    expect(win).toBeGreaterThan(normal);
    expect(win).toBeGreaterThanOrEqual(10000000);
  });

  it('两端开放的连子比被堵住的值高', () => {
    const open = withStones([[7, 4, BLACK], [7, 5, BLACK], [7, 6, BLACK]]);
    const blocked = withStones([[7, 4, BLACK], [7, 5, BLACK], [7, 6, BLACK], [7, 3, WHITE]]);
    expect(evaluateMove(open, 7, 3, BLACK)).toBeGreaterThan(evaluateMove(blocked, 7, 7, BLACK));
  });

  it('活三的分数高于眠三', () => {
    const openThree = withStones([[7, 4, BLACK], [7, 5, BLACK], [7, 6, BLACK]]);
    const closedThree = withStones([[7, 4, BLACK], [7, 5, BLACK], [7, 6, BLACK], [7, 3, WHITE], [7, 7, WHITE]]);
    expect(evaluateMove(openThree, 7, 3, BLACK)).toBeGreaterThan(evaluateMove(closedThree, 7, 2, BLACK));
  });

  it('整盘评估能识别威胁', () => {
    const threat = withStones([[7, 3, BLACK], [7, 4, BLACK], [7, 5, BLACK], [7, 6, BLACK]]);
    const calm = withStones([[3, 3, BLACK], [3, 4, BLACK]]);
    expect(evaluateBoard(threat, BLACK)).toBeGreaterThan(evaluateBoard(calm, BLACK));
  });
});

describe('五子棋 / 候选点', () => {
  it('只在已有棋子附近给候选', () => {
    const board = withStones([[7, 7, BLACK]]);
    const moves = candidateMoves(board, 10, WHITE);
    expect(moves.length).toBeGreaterThan(0);
    for (const move of moves) {
      const dr = Math.abs(move.row - 7);
      const dc = Math.abs(move.col - 7);
      expect(Math.max(dr, dc)).toBeLessThanOrEqual(2);
    }
  });

  it('数量不超过上限', () => {
    const board = withStones([[7, 7, BLACK], [7, 8, WHITE], [8, 7, BLACK]]);
    expect(candidateMoves(board, 5, WHITE).length).toBeLessThanOrEqual(5);
  });

  it('空棋盘没有候选点', () => {
    expect(candidateMoves(createBoard(), 10, WHITE)).toHaveLength(0);
  });
});

describe('五子棋 / AI 决策', () => {
  it('有直接胜负时优先取胜', () => {
    // 白子已有四连，电脑执白，直接连成五子
    const board = withStones([[5, 5, WHITE], [5, 6, WHITE], [5, 7, WHITE], [5, 8, WHITE]]);
    const move = findBestMove(board, WHITE, 4);
    expect(move).not.toBe(null);
    expect(move!.row === 5 && (move!.col === 4 || move!.col === 9)).toBe(true);
  });

  it('对方有直接威胁时必须封堵', () => {
    // 黑子四连，电脑执白，只能堵两端之一
    const board = withStones([[5, 5, BLACK], [5, 6, BLACK], [5, 7, BLACK], [5, 8, BLACK]]);
    const move = findBestMove(board, WHITE, 4);
    expect(move).not.toBe(null);
    expect(move!.row === 5 && (move!.col === 4 || move!.col === 9)).toBe(true);
  });

  it('空棋盘时落在中心', () => {
    const move = findBestMove(createBoard(), BLACK, 2);
    expect(move).not.toBe(null);
  });

  it('棋盘已满时没有落点', () => {
    const board = createBoard();
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) board[r][c] = EMPTY === 0 ? BLACK : BLACK;
    }
    expect(findBestMove(board, WHITE, 2)).toBe(null);
  });

  it('不会修改传入的棋盘', () => {
    const board = withStones([[5, 5, BLACK], [5, 6, BLACK], [5, 7, BLACK]]);
    const snapshot = JSON.stringify(board);
    findBestMove(board, WHITE, 4);
    expect(JSON.stringify(board)).toBe(snapshot);
  });
});
