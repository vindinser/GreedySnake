// 五子棋：棋盘规则与 AI 纯逻辑，不碰 DOM

// 棋盘边长
export const BOARD_SIZE = 15;

// 棋子：0 空 / 1 黑（玩家）/ 2 白（电脑）
export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = 2;

export type Board = number[][];

export interface Position {
  row: number;
  col: number;
}

// 四个方向：横、竖、两条斜
const DIRECTIONS: [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1]
];

function inside(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

// 空棋盘
export function createBoard(): Board {
  const board: Board = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    board.push(new Array<number>(BOARD_SIZE).fill(EMPTY));
  }
  return board;
}

// 能否落子
export function isValidMove(board: Board, row: number, col: number): boolean {
  return inside(row, col) && board[row][col] === EMPTY;
}

// 棋盘是否已满
export function isFull(board: Board): boolean {
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] === EMPTY) return false;
    }
  }
  return true;
}

// 某一方是否已经连成五子（自由规则：五子及以上都算赢）
export function getWinner(board: Board): number | null {
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const player = board[r][c];
      if (player === EMPTY) continue;
      for (const [dr, dc] of DIRECTIONS) {
        const pr = r - dr;
        const pc = c - dc;
        // 只从连子的起点判断，避免重复
        if (inside(pr, pc) && board[pr][pc] === player) continue;
        let count = 0;
        let rr = r;
        let cc = c;
        while (inside(rr, cc) && board[rr][cc] === player) {
          count++;
          rr += dr;
          cc += dc;
        }
        if (count >= 5) return player;
      }
    }
  }
  return null;
}

// 获胜的五颗子（用于高亮连线）
export function winningCells(board: Board): Position[] {
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const player = board[r][c];
      if (player === EMPTY) continue;
      for (const [dr, dc] of DIRECTIONS) {
        const pr = r - dr;
        const pc = c - dc;
        if (inside(pr, pc) && board[pr][pc] === player) continue;
        const cells: Position[] = [];
        let rr = r;
        let cc = c;
        while (inside(rr, cc) && board[rr][cc] === player) {
          cells.push({ row: rr, col: cc });
          rr += dr;
          cc += dc;
        }
        if (cells.length >= 5) return cells;
      }
    }
  }
  return [];
}

// 某一方棋子数
export function countStones(board: Board, player: number): number {
  let count = 0;
  for (const row of board) {
    for (const value of row) {
      if (value === player) count++;
    }
  }
  return count;
}

// 连子的数量与开放端数 → 威胁分
function patternScore(count: number, openEnds: number): number {
  if (count >= 5) return 10000000;
  if (count === 4) return openEnds === 2 ? 1000000 : 10000;
  if (count === 3) return openEnds === 2 ? 8000 : 1000;
  if (count === 2) return openEnds === 2 ? 800 : 100;
  return openEnds === 2 ? 50 : 10;
}

// 在某点落子后，该点对 player 形成的威胁总分
export function evaluateMove(board: Board, row: number, col: number, player: number): number {
  let score = 0;
  for (const [dr, dc] of DIRECTIONS) {
    let count = 1; // 含自己这一颗
    let openEnds = 0;

    let r = row + dr;
    let c = col + dc;
    while (inside(r, c) && board[r][c] === player) {
      count++;
      r += dr;
      c += dc;
    }
    if (inside(r, c) && board[r][c] === EMPTY) openEnds++;

    r = row - dr;
    c = col - dc;
    while (inside(r, c) && board[r][c] === player) {
      count++;
      r -= dr;
      c -= dc;
    }
    if (inside(r, c) && board[r][c] === EMPTY) openEnds++;

    score += patternScore(count, openEnds);
  }
  return score;
}

// 整盘对 player 的威胁分（每条连子只算一次）
export function evaluateBoard(board: Board, player: number): number {
  let score = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] !== player) continue;
      for (const [dr, dc] of DIRECTIONS) {
        const pr = r - dr;
        const pc = c - dc;
        if (inside(pr, pc) && board[pr][pc] === player) continue; // 不是连子起点

        let count = 0;
        let openEnds = 0;
        let rr = r;
        let cc = c;
        while (inside(rr, cc) && board[rr][cc] === player) {
          count++;
          rr += dr;
          cc += dc;
        }
        if (inside(rr, cc) && board[rr][cc] === EMPTY) openEnds++;

        rr = r - dr;
        cc = c - dc;
        while (inside(rr, cc) && board[rr][cc] === player) {
          count++;
          rr -= dr;
          cc -= dc;
        }
        if (inside(rr, cc) && board[rr][cc] === EMPTY) openEnds++;

        score += patternScore(count, openEnds);
      }
    }
  }
  return score;
}

// 候选落点：只在已有棋子附近两格内考虑，并按威胁分排序
export function candidateMoves(board: Board, limit: number, player: number): Position[] {
  const opponent = player === BLACK ? WHITE : BLACK;
  const pool: Position[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] !== EMPTY) continue;
      let near = false;
      for (let dr = -2; dr <= 2 && !near; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const rr = r + dr;
          const cc = c + dc;
          if (inside(rr, cc) && board[rr][cc] !== EMPTY) {
            near = true;
            break;
          }
        }
      }
      if (!near) continue;
      // 自己能成的威胁 + 对手在此落子能成的威胁（用于封堵）
      const score = evaluateMove(board, r, c, player) * 0.8 + evaluateMove(board, r, c, opponent) * 0.6;
      pool.push({ row: r, col: c, score } as Position & { score: number });
    }
  }

  pool.sort((a, b) => (b as any).score - (a as any).score);
  return pool.slice(0, limit).map(p => ({ row: p.row, col: p.col }));
}

// 搜索的时间上限（毫秒），避免电脑思考太久卡住界面
const SEARCH_BUDGET_MS = 900;
let searchDeadline = 0;
let nodesVisited = 0;

function timedOut(): boolean {
  // 每 512 个节点检查一次时钟
  if ((nodesVisited & 511) !== 0) return false;
  return Date.now() > searchDeadline;
}

const WIN_SCORE = 10000000;

function minimax(
  board: Board,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  ai: number,
  human: number
): number {
  nodesVisited++;
  if (timedOut()) return evaluateBoard(board, ai);

  const winner = getWinner(board);
  if (winner === ai) return WIN_SCORE + depth;
  if (winner === human) return -WIN_SCORE - depth;
  if (depth === 0 || isFull(board)) return evaluateBoard(board, ai);

  const moves = candidateMoves(board, 10, maximizing ? ai : human);

  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      board[move.row][move.col] = ai;
      const value = minimax(board, depth - 1, alpha, beta, false, ai, human);
      board[move.row][move.col] = EMPTY;
      if (value > best) best = value;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
      if (timedOut()) break;
    }
    return best === -Infinity ? evaluateBoard(board, ai) : best;
  }

  let best = Infinity;
  for (const move of moves) {
    board[move.row][move.col] = human;
    const value = minimax(board, depth - 1, alpha, beta, true, ai, human);
    board[move.row][move.col] = EMPTY;
    if (value < best) best = value;
    if (best < beta) beta = best;
    if (alpha >= beta) break;
    if (timedOut()) break;
  }
  return best === Infinity ? evaluateBoard(board, ai) : best;
}

// 找出电脑的最佳落点
export function findBestMove(board: Board, ai: number, depth: number): Position | null {
  const human = ai === BLACK ? WHITE : BLACK;

  // 棋盘已满：无路可走
  if (isFull(board)) return null;

  const moves = candidateMoves(board, 12, ai);
  // 空棋盘（或没有任何候选点）：直接落天元
  if (moves.length === 0) {
    const center = Math.floor(BOARD_SIZE / 2);
    return { row: center, col: center };
  }

  searchDeadline = Date.now() + SEARCH_BUDGET_MS;
  nodesVisited = 0;

  let best: Position | null = null;
  let bestValue = -Infinity;

  for (const move of moves) {
    board[move.row][move.col] = ai;
    const value = minimax(board, depth - 1, -Infinity, Infinity, false, ai, human);
    board[move.row][move.col] = EMPTY;
    if (value > bestValue) {
      bestValue = value;
      best = move;
    }
    if (Date.now() > searchDeadline) break;
  }

  return best;
}
