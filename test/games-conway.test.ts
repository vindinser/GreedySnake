import { describe, it, expect } from 'vitest'
import {
  clearGrid,
  countAlive,
  countNeighbors,
  createGrid,
  GRID_HEIGHT,
  GRID_WIDTH,
  isStable,
  PATTERNS,
  patternCells,
  placePattern,
  randomizeGrid,
  stepGrid,
  toggleCell,
  Grid
} from '../src/games/conway/logic'

// 造一个只含指定活细胞的小棋盘，方便写规则用例
function gridOf(alive: [number, number][]): Grid {
  const grid = createGrid();
  for (const [row, col] of alive) grid[row][col] = true;
  return grid;
}

function alivePositions(grid: Grid): string[] {
  const list: string[] = [];
  for (let r = 0; r < GRID_HEIGHT; r++) {
    for (let c = 0; c < GRID_WIDTH; c++) {
      if (grid[r][c]) list.push(r + ',' + c);
    }
  }
  return list.sort();
}

describe('生命游戏 / 棋盘基础', () => {
  it('空棋盘尺寸正确且全为死细胞', () => {
    const grid = createGrid();
    expect(grid).toHaveLength(GRID_HEIGHT);
    expect(grid[0]).toHaveLength(GRID_WIDTH);
    expect(countAlive(grid)).toBe(0);
  });

  it('统计邻居只算八方向，棋盘外不算', () => {
    const grid = gridOf([[1, 1], [1, 2], [2, 1]]);
    expect(countNeighbors(grid, 1, 1)).toBe(2);
    expect(countNeighbors(grid, 0, 0)).toBe(1);
  });

  it('清空棋盘', () => {
    expect(countAlive(clearGrid())).toBe(0);
  });

  it('翻转一格，越界不动', () => {
    const grid = toggleCell(createGrid(), 3, 4);
    expect(grid[3][4]).toBe(true);
    expect(countAlive(grid)).toBe(1);
    const same = toggleCell(grid, 3, 4);
    expect(same[3][4]).toBe(false);
    const out = toggleCell(grid, -1, 0);
    expect(out).toBe(grid);
  });
});

describe('生命游戏 / stepGrid（B3/S23）', () => {
  it('死细胞有恰好 3 个活邻居则诞生', () => {
    const grid = stepGrid(gridOf([[0, 1], [1, 2], [2, 1]]));
    expect(grid[1][1]).toBe(true);
  });

  it('死细胞有 2 个活邻居不会诞生', () => {
    const grid = stepGrid(gridOf([[0, 1], [1, 2]]));
    expect(grid[1][1]).toBe(false);
  });

  it('活细胞有 2 个邻居存活', () => {
    // (0,1) 的活邻居是 (0,2) 与 (1,1)，正好 2 个
    const grid = stepGrid(gridOf([[0, 1], [0, 2], [1, 1]]));
    expect(grid[0][1]).toBe(true);
  });

  it('活细胞有 3 个邻居存活', () => {
    // T 形：中心 (1,1) 的活邻居是 (0,1)、(1,0)、(1,2)
    const grid = stepGrid(gridOf([[0, 1], [1, 0], [1, 1], [1, 2]]));
    expect(grid[1][1]).toBe(true);
  });

  it('活细胞没有邻居会死', () => {
    const grid = stepGrid(gridOf([[5, 5]]));
    expect(grid[5][5]).toBe(false);
  });

  it('活细胞有 4 个邻居会死', () => {
    // 十字形的中心 (1,1) 周围有 4 个活邻居
    const grid = stepGrid(gridOf([[0, 1], [1, 1], [2, 1], [1, 0], [1, 2]]));
    expect(grid[1][1]).toBe(false);
  });

  it('方块是稳定图案', () => {
    const block = gridOf([[5, 5], [5, 6], [6, 5], [6, 6]]);
    const after = stepGrid(block);
    expect(countAlive(after)).toBe(4);
    expect(isStable(block)).toBe(true);
  });

  it('闪灯以 2 为周期振荡', () => {
    const blinker = gridOf([[10, 10], [10, 11], [10, 12]]);
    const one = stepGrid(blinker);
    expect(alivePositions(one)).toEqual(['10,11', '11,11', '9,11']);
    const two = stepGrid(one);
    expect(alivePositions(two)).toEqual(alivePositions(blinker));
  });

  it('滑翔机 4 代后整体平移一格', () => {
    const glider = PATTERNS.find(p => p.key === 'glider')!;
    let grid = placePattern(createGrid(), glider, 5, 5);
    for (let i = 0; i < 4; i++) grid = stepGrid(grid);
    const expected = patternCells(glider)
      .map(c => (5 + c.row + 1) + ',' + (5 + c.col + 1))
      .sort();
    expect(alivePositions(grid)).toEqual(expected);
  });

  it('不修改传入的棋盘', () => {
    const grid = gridOf([[5, 5], [5, 6], [6, 5]]);
    const snapshot = alivePositions(grid);
    stepGrid(grid);
    expect(alivePositions(grid)).toEqual(snapshot);
  });
});

describe('生命游戏 / 随机与图案', () => {
  it('随机填充的密度大致符合设定', () => {
    const grid = randomizeGrid(createGrid(), 0.5);
    const ratio = countAlive(grid) / (GRID_WIDTH * GRID_HEIGHT);
    expect(ratio).toBeGreaterThan(0.4);
    expect(ratio).toBeLessThan(0.6);
  });

  it('图案解析只取 O 字符', () => {
    const block = PATTERNS.find(p => p.key === 'block')!;
    expect(patternCells(block)).toHaveLength(4);
    const glider = PATTERNS.find(p => p.key === 'glider')!;
    expect(patternCells(glider)).toHaveLength(5);
  });

  it('滑翔机枪有 40 个活细胞', () => {
    const gun = PATTERNS.find(p => p.key === 'gun')!;
    expect(patternCells(gun)).toHaveLength(40);
  });

  it('滑翔机枪会持续发射滑翔机（存活数不断增长）', () => {
    const gun = PATTERNS.find(p => p.key === 'gun')!;
    let grid = placePattern(createGrid(), gun, 0, 0);
    const initial = countAlive(grid);
    for (let i = 0; i < 40; i++) grid = stepGrid(grid);
    // 枪的核心会周期性地吐出滑翔机，棋盘上的活细胞只会越来越多
    expect(countAlive(grid)).toBeGreaterThan(initial);
  });

  it('每个图案的每一行等宽', () => {
    for (const pattern of PATTERNS) {
      const width = pattern.rows[0].length;
      for (const row of pattern.rows) expect(row.length).toBe(width);
    }
  });

  it('把图案盖到棋盘上', () => {
    const glider = PATTERNS.find(p => p.key === 'glider')!;
    const grid = placePattern(createGrid(), glider, 5, 5);
    expect(countAlive(grid)).toBe(5);
    expect(grid[5][6]).toBe(true);
  });

  it('图案超出边界的部分被裁掉', () => {
    const block = PATTERNS.find(p => p.key === 'block')!;
    // 放在右下角，2×2 里只有左上角那一格落在棋盘内
    const grid = placePattern(createGrid(), block, GRID_HEIGHT - 1, GRID_WIDTH - 1);
    expect(countAlive(grid)).toBe(1);
  });
});
