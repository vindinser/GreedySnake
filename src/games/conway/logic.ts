// Conway 生命游戏：棋盘规则纯逻辑，不碰 DOM

// 棋盘尺寸（格）
export const GRID_WIDTH = 48;
export const GRID_HEIGHT = 32;

// 单格边长（逻辑像素）
export const CELL_SIZE = 10;

export type Grid = boolean[][];

export interface Position {
  row: number;
  col: number;
}

export interface Pattern {
  key: string;
  name: string;
  // 用字符画表示：'O' 是活细胞，'.' 是死细胞
  rows: string[];
}

// 由坐标生成等宽字符画
function buildRows(cells: Position[], width: number, height: number): string[] {
  const set = new Set(cells.map(c => c.row + ':' + c.col));
  const rows: string[] = [];
  for (let r = 0; r < height; r++) {
    let line = '';
    for (let c = 0; c < width; c++) {
      line += set.has(r + ':' + c) ? 'O' : '.';
    }
    rows.push(line);
  }
  return rows;
}

// 滑翔机枪（Gosper gun）：用坐标定义再生成字符画 ——
// 手写字符画容易行宽不齐，而行宽不齐会让图案被解析错
const GUN_ROWS: number[][] = [
  [24],
  [22, 24],
  [12, 13, 20, 21],
  [11, 15, 20, 21, 24, 25, 26],
  [0, 1, 10, 11, 20, 21],
  [0, 1, 10, 11, 20, 21],
  [11, 15, 20, 21, 24, 25, 26],
  [12, 13, 20, 21],
  [22, 24],
  [24]
];
const GUN_CELLS: Position[] = [];
GUN_ROWS.forEach((cols, row) => cols.forEach(col => GUN_CELLS.push({ row, col })));

// 经典图案
export const PATTERNS: Pattern[] = [
  { key: 'glider', name: '滑翔机', rows: ['.O.', '..O', 'OOO'] },
  { key: 'blinker', name: '闪灯', rows: ['OOO'] },
  { key: 'block', name: '方块', rows: ['OO', 'OO'] },
  { key: 'beehive', name: '蜂巢', rows: ['.OO.', 'O..O', '.OO.'] },
  { key: 'toad', name: '蟾蜍', rows: ['.OOO', 'OOO.'] },
  { key: 'gun', name: '滑翔机枪', rows: buildRows(GUN_CELLS, 39, 10) }
];

// 解析图案里的活细胞坐标
export function patternCells(pattern: Pattern): Position[] {
  const cells: Position[] = [];
  pattern.rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === 'O') cells.push({ row: r, col: c });
    }
  });
  return cells;
}

// 空棋盘
export function createGrid(): Grid {
  const grid: Grid = [];
  for (let r = 0; r < GRID_HEIGHT; r++) {
    grid.push(new Array<boolean>(GRID_WIDTH).fill(false));
  }
  return grid;
}

// 某格的活邻居数（上下左右 + 四角，棋盘外视为死细胞）
export function countNeighbors(grid: Grid, row: number, col: number): number {
  let count = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= GRID_HEIGHT || c < 0 || c >= GRID_WIDTH) continue;
      if (grid[r][c]) count++;
    }
  }
  return count;
}

// 推进一代：B3/S23 —— 死细胞有恰好 3 个活邻居则诞生，活细胞有 2 或 3 个活邻居则存活
export function stepGrid(grid: Grid): Grid {
  const next: Grid = [];
  for (let r = 0; r < GRID_HEIGHT; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < GRID_WIDTH; c++) {
      const neighbors = countNeighbors(grid, r, c);
      row.push(grid[r][c] ? (neighbors === 2 || neighbors === 3) : neighbors === 3);
    }
    next.push(row);
  }
  return next;
}

// 随机填充
export function randomizeGrid(grid: Grid, density: number): Grid {
  const next: Grid = [];
  for (let r = 0; r < GRID_HEIGHT; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < GRID_WIDTH; c++) {
      row.push(Math.random() < density);
    }
    next.push(row);
  }
  return next;
}

// 清空
export function clearGrid(): Grid {
  return createGrid();
}

// 翻转一格
export function toggleCell(grid: Grid, row: number, col: number): Grid {
  if (row < 0 || row >= GRID_HEIGHT || col < 0 || col >= GRID_WIDTH) return grid;
  const next = grid.map(r => r.slice());
  next[row][col] = !next[row][col];
  return next;
}

// 把图案盖到棋盘上（超出边界的部分被裁掉）
export function placePattern(grid: Grid, pattern: Pattern, row: number, col: number): Grid {
  const next = grid.map(r => r.slice());
  for (const cell of patternCells(pattern)) {
    const r = row + cell.row;
    const c = col + cell.col;
    if (r < 0 || r >= GRID_HEIGHT || c < 0 || c >= GRID_WIDTH) continue;
    next[r][c] = true;
  }
  return next;
}

// 活细胞总数
export function countAlive(grid: Grid): number {
  let count = 0;
  for (const row of grid) {
    for (const alive of row) {
      if (alive) count++;
    }
  }
  return count;
}

// 棋盘是否已经稳定（下一代没有任何变化）
export function isStable(grid: Grid): boolean {
  const next = stepGrid(grid);
  for (let r = 0; r < GRID_HEIGHT; r++) {
    for (let c = 0; c < GRID_WIDTH; c++) {
      if (grid[r][c] !== next[r][c]) return false;
    }
  }
  return true;
}
