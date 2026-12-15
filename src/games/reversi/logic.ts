
// 黑白棋：规则与 AI 纯逻辑，不碰 DOM
// 棋子：0 空 / 1 黑（玩家先手）/ 2 白（电脑）

export const BOARD_SIZE = 8;
export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = 2;

export type Board = number[][];

export interface Position {
  row: number;
  col: number;
}

const DIRECTIONS: [number, number][] = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1]
];

function inside(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

// 初始盘面：黑 d4/e5，白 e4/d5（标准开局，黑先）
export function createBoard(): Board {
  const board: Board = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    board.push(new Array<number>(BOARD_SIZE).fill(EMPTY));
  }
  board[3][4] = BLACK; // e4
  board[4][3] = BLACK; // d5
  board[3][3] = WHITE; // d4
  board[4][4] = WHITE; // e5
  return board;
}

function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

// 在 (row, col) 落子后，沿 dir 方向被夹住翻转的棋子数（0 表示该方向无翻转）
function flipsInDirection(board: Board, row: number, col: number, player: number, dr: number, dc: number): number {
  const opponent = player === BLACK ? WHITE : BLACK;
  let r = row + dr;
  let c = col + dc;
  let count = 0;
  while (inside(r, c) && board[r][c] === opponent) {
    count++;
    r += dr;
    c += dc;
  }
  if (count > 0 && inside(r, c) && board[r][c] === player) return count;
  return 0;
}

// 该点的总翻转数；> 0 即为合法落点
export function flipCount(board: Board, row: number, col: number, player: number): number {
  if (!inside(row, col) || board[row][col] !== EMPTY) return 0;
  let total = 0;
  for (const [dr, dc] of DIRECTIONS) {
    total += flipsInDirection(board, row, col, player, dr, dc);
  }
  return total;
}

// 当前玩家的所有合法落点
export function legalMoves(board: Board, player: number): Position[] {
  const moves: Position[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (flipCount(board, r, c, player) > 0) moves.push({ row: r, col: c });
    }
  }
  return moves;
}

export function hasLegalMove(board: Board, player: number): boolean {
  return legalMoves(board, player).length > 0;
}

// 落子（纯函数）：返回新盘面；非法落点返回原盘面引用不变
export function placeStone(board: Board, row: number, col: number, player: number): Board {
  if (flipCount(board, row, col, player) === 0) return board;
  const next = cloneBoard(board);
  next[row][col] = player;
  const opponent = player === BLACK ? WHITE : BLACK;
  for (const [dr, dc] of DIRECTIONS) {
    let r = row + dr;
    let c = col + dc;
    const line: Position[] = [];
    while (inside(r, c) && next[r][c] === opponent) {
      line.push({ row: r, col: c });
      r += dr;
      c += dc;
    }
    if (line.length > 0 && inside(r, c) && next[r][c] === player) {
      for (const cell of line) next[cell.row][cell.col] = player;
    }
  }
  return next;
}

// 是否终局：双方都无子可下
export function isGameOver(board: Board): boolean {
  return !hasLegalMove(board, BLACK) && !hasLegalMove(board, WHITE);
}

export function countStones(board: Board, player: number): number {
  let count = 0;
  for (const row of board) {
    for (const value of row) {
      if (value === player) count++;
    }
  }
  return count;
}

// 终局结果：1 黑胜 / 2 白胜 / 0 平 / -1 未终局
export function winner(board: Board): number {
  if (!isGameOver(board)) return -1;
  const black = countStones(board, BLACK);
  const white = countStones(board, WHITE);
  if (black > white) return BLACK;
  if (white > black) return WHITE;
  return 0;
}

// ===== AI：位置权重 + 机动性，minimax + alpha-beta =====

// 经典黑白棋位置权重表：角 +100，角旁 X 位 -50，C 位 -20
const WEIGHTS: number[][] = [
  [100, -20, 10, 10, 10, -20, 100],
  [-20, -50, -2, -2, -2, -50, -20],
  [10, -2, -1, -1, -1, -2, 10],
  [10, -2, -1, -1, -1, -2, 10],
  [10, -2, -1, -1, -1, -2, 10],
  [-20, -50, -2, -2, -2, -50, -20],
  [100, -20, 10, 10, 10, -20, 100]
];

function positionalScore(board: Board, player: number): number {
  let score = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] === player) score += WEIGHTS[r][c];
    }
  }
  return score;
}

function mobilityScore(board: Board, player: number): number {
  return legalMoves(board, player).length - legalMoves(board, player === BLACK ? WHITE : BLACK).length;
}

function evaluate(board: Board, ai: number, human: number): number {
  return positionalScore(board, ai) * 3 + mobilityScore(board, ai) * 12 + countStones(board, ai) - countStones(board, human);
}

const SEARCH_BUDGET_MS = 900;
const SEARCH_DEPTH = 4;
let searchDeadline = 0;
let nodesVisited = 0;

function timedOut(): boolean {
  if ((nodesVisited & 511) !== 0) return false;
  return Date.now() > searchDeadline;
}

function minimax(board: Board, depth: number, alpha: number, beta: number, aiMoving: boolean, ai: number, human: number): number {
  nodesVisited++;
  if (timedOut()) return evaluate(board, ai, human);
  if (depth === 0) return evaluate(board, ai, human);

  const player = aiMoving ? ai : human;
  const moves = legalMoves(board, player);
  if (moves.length === 0) {
    // 无子可下：轮到对方；若对方也无子可下则终局
    if (!hasLegalMove(board, aiMoving ? human : ai)) {
      const w = winner(board);
      if (w === ai) return 100000;
      if (w === human) return -100000;
      return 0;
    }
    return minimax(board, depth - 1, alpha, beta, !aiMoving, ai, human);
  }

  let values: number[] = [];
  for (const move of moves) {
    const next = placeStone(board, move.row, move.col, player);
    values.push(minimax(next, depth - 1, alpha, beta, !aiMoving, ai, human));
  }
  values.sort((a, b) => b - a);

  if (aiMoving) {
    for (const v of values) {
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return alpha;
  }
  for (const v of values) {
    if (v < beta) beta = v;
    if (alpha >= beta) break;
  }
  return beta;
}

// 电脑走哪一步：minimax + alpha-beta，返回合法落点
export function bestMove(board: Board, aiPlayer: number): Position {
  const moves = legalMoves(board, aiPlayer);
  if (moves.length === 0) return { row: -1, col: -1 };
  if (moves.length === 1) return moves[0];

  searchDeadline = Date.now() + SEARCH_BUDGET_MS;
  nodesVisited = 0;
  const human = aiPlayer === BLACK ? WHITE : BLACK;

  let best = moves[0];
  let bestValue = -Infinity;
  for (const move of moves) {
    const value = minimax(placeStone(board, move.row, move.col, aiPlayer), SEARCH_DEPTH - 1, -Infinity, Infinity, false, aiPlayer, human);
    if (value > bestValue) {
      bestValue = value;
      best = move;
    }
    if (timedOut()) break;
  }
  return best;
}
