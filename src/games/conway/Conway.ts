import { GameLoop } from '../../core/loop'
import { audio } from '../../core/audio'
import { createButton, createHud, Hud } from '../../ui'
import {
  CELL_SIZE,
  clearGrid,
  countAlive,
  createGrid,
  GRID_HEIGHT,
  GRID_WIDTH,
  isStable,
  PATTERNS,
  Pattern,
  placePattern,
  randomizeGrid,
  stepGrid,
  toggleCell,
  Grid
} from './logic'

// 逻辑画布尺寸
const CANVAS_WIDTH = GRID_WIDTH * CELL_SIZE;
const CANVAS_HEIGHT = GRID_HEIGHT * CELL_SIZE;
// 默认速度（每秒代数）
const DEFAULT_SPEED = 8;

export default class Conway {
  private root: HTMLElement;
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  // 辉光用的离屏画布：一格一像素
  private glowCanvas!: HTMLCanvasElement;
  private glowCtx!: CanvasRenderingContext2D;
  private hud!: Hud;
  private loop: GameLoop;

  private grid: Grid = createGrid();
  // 每格的辉光值（0~1），用于生灭的渐变
  private glow = new Float32Array(GRID_WIDTH * GRID_HEIGHT);
  private generation = 0;
  private running = false;
  private speed = DEFAULT_SPEED;
  private accumulator = 0;
  // 选中的图案，null 表示普通编辑模式
  private selected: Pattern | null = null;
  // 画布缩放比（逻辑像素 -> 设备像素）
  private scale = 1;

  constructor(container: HTMLElement) {
    this.root = container;
    const canvas = container.querySelector<HTMLCanvasElement>('#canvas');
    if (!canvas) throw new Error('生命游戏缺少画布');
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('生命游戏无法获取 2D 上下文');
    this.ctx = ctx;

    this.glowCanvas = document.createElement('canvas');
    this.glowCanvas.width = GRID_WIDTH;
    this.glowCanvas.height = GRID_HEIGHT;
    const glowCtx = this.glowCanvas.getContext('2d');
    if (!glowCtx) throw new Error('生命游戏无法创建辉光画布');
    this.glowCtx = glowCtx;

    // 计数信息条：代数 / 存活数
    this.hud = createHud([
      { label: 'GEN', value: 0 },
      { label: 'ALIVE', value: 0 }
    ]);
    const hudSlot = container.querySelector('#hudSlot')!;
    hudSlot.innerHTML = '';
    hudSlot.appendChild(this.hud.el);

    this.initToolbar();
    this.initPatterns();
    this.initCanvasInput();

    this.loop = new GameLoop({ update: (dt) => this.update(dt), render: () => this.render() });
    this.resizeCanvas();
    window.addEventListener('resize', this.resizeCanvas);

    this.reset();
    this.loop.start();
  }

  // ========== 工具栏 ==========
  private initToolbar() {
    const bar = this.root.querySelector('#toolbar')!;
    bar.innerHTML = '';

    bar.appendChild(createButton({
      label: this.running ? '⏸ 暂停' : '▶ 播放',
      className: 'life-btn',
      onClick: () => {
        this.running = !this.running;
        audio.play('click');
        this.initToolbar();
      }
    }));

    bar.appendChild(createButton({
      label: '⏭ 单步',
      variant: 'ghost',
      className: 'life-btn',
      onClick: () => {
        this.running = false;
        this.initToolbar();
        this.step();
      }
    }));

    bar.appendChild(createButton({
      label: '🎲 随机',
      variant: 'ghost',
      className: 'life-btn',
      onClick: () => {
        this.grid = randomizeGrid(this.grid, 0.28);
        this.generation = 0;
        audio.play('coin');
        this.updateHud();
        this.updateHint();
      }
    }));

    bar.appendChild(createButton({
      label: '🗑 清空',
      variant: 'ghost',
      className: 'life-btn',
      onClick: () => {
        this.grid = clearGrid();
        this.generation = 0;
        audio.play('error');
        this.updateHud();
        this.updateHint();
      }
    }));

    // 速度滑块
    const speedWrap = document.createElement('label');
    speedWrap.className = 'life-speed';
    const speedLabel = document.createElement('span');
    speedLabel.className = 'life-speed-label';
    speedLabel.textContent = '速度 ' + this.speed;
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '1';
    slider.max = '30';
    slider.step = '1';
    slider.value = String(this.speed);
    slider.className = 'life-speed-slider';
    slider.addEventListener('input', () => {
      this.speed = Number(slider.value);
      speedLabel.textContent = '速度 ' + this.speed;
    });
    speedWrap.appendChild(speedLabel);
    speedWrap.appendChild(slider);
    bar.appendChild(speedWrap);
  }

  // ========== 图案库 ==========
  private initPatterns() {
    const box = this.root.querySelector('#patterns')!;
    box.innerHTML = '';
    for (const pattern of PATTERNS) {
      box.appendChild(createButton({
        label: pattern.name,
        variant: 'ghost',
        className: 'life-pattern' + (this.selected && this.selected.key === pattern.key ? ' life-pattern--active' : ''),
        onClick: () => {
          // 再点一次取消选中
          this.selected = this.selected && this.selected.key === pattern.key ? null : pattern;
          audio.play('select');
          this.initPatterns();
          this.updateHint();
        }
      }));
    }
  }

  // ========== 画布交互 ==========
  private initCanvasInput() {
    this.canvas.addEventListener('pointerdown', (e: PointerEvent) => {
      const pos = this.cellAt(e);
      if (!pos) return;
      if (this.selected) {
        this.grid = placePattern(this.grid, this.selected, pos.row, pos.col);
        audio.play('place');
      } else {
        this.grid = toggleCell(this.grid, pos.row, pos.col);
        audio.play('blip');
      }
      this.updateHud();
      this.updateHint();
    });
  }

  // 把指针位置换算成棋盘坐标
  private cellAt(e: PointerEvent): { row: number; col: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0) return null;
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * GRID_WIDTH);
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * GRID_HEIGHT);
    if (row < 0 || row >= GRID_HEIGHT || col < 0 || col >= GRID_WIDTH) return null;
    return { row, col };
  }

  // ========== 状态 ==========
  private reset() {
    this.grid = createGrid();
    this.glow.fill(0);
    this.generation = 0;
    this.running = false;
    this.accumulator = 0;
    this.updateHud();
    this.updateHint();
  }

  private step() {
    this.grid = stepGrid(this.grid);
    this.generation++;
    this.updateHud();
    this.updateHint();
  }

  // ========== 每帧更新 ==========
  private update(dt: number) {
    // 辉光值向目标渐变：生出来慢慢亮起，死了慢慢熄灭
    const k = Math.min(1, dt * 10);
    for (let r = 0; r < GRID_HEIGHT; r++) {
      for (let c = 0; c < GRID_WIDTH; c++) {
        const i = r * GRID_WIDTH + c;
        const target = this.grid[r][c] ? 1 : 0;
        this.glow[i] += (target - this.glow[i]) * k;
      }
    }

    if (!this.running) return;
    this.accumulator += dt;
    const interval = 1 / this.speed;
    let guard = 0;
    while (this.accumulator >= interval && guard < 4) {
      this.accumulator -= interval;
      this.step();
      guard++;
    }
  }

  private updateHud() {
    this.hud.setItem(0, this.generation);
    this.hud.setItem(1, countAlive(this.grid));
  }

  private updateHint() {
    const hint = this.root.querySelector('#hint')!;
    const alive = countAlive(this.grid);
    if (this.selected) {
      hint.textContent = '点击棋盘放置「' + this.selected.name + '」· 再点图案取消选中';
      return;
    }
    if (alive === 0) {
      hint.textContent = '生命已经灭绝 · 点「🎲 随机」重新开始';
      return;
    }
    if (isStable(this.grid)) {
      hint.textContent = '图案已稳定 · 继续播放不会变化';
      return;
    }
    hint.textContent = '点格子手动编辑 · 选中图案后点棋盘放置';
  }

  // ========== 画布 ==========
  private resizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssWidth = this.canvas.clientWidth || CANVAS_WIDTH;
    const cssHeight = cssWidth * (CANVAS_HEIGHT / CANVAS_WIDTH);
    this.canvas.style.height = cssHeight + 'px';
    this.canvas.width = Math.round(cssWidth * dpr);
    this.canvas.height = Math.round(cssHeight * dpr);
    this.scale = (cssWidth * dpr) / CANVAS_WIDTH;
  };

  // ========== 渲染 ==========
  private render() {
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 背景
    ctx.fillStyle = '#08060f';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 网格
    ctx.strokeStyle = 'rgba(176, 124, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < GRID_WIDTH; c++) {
      ctx.moveTo(c * CELL_SIZE + 0.5, 0);
      ctx.lineTo(c * CELL_SIZE + 0.5, CANVAS_HEIGHT);
    }
    for (let r = 1; r < GRID_HEIGHT; r++) {
      ctx.moveTo(0, r * CELL_SIZE + 0.5);
      ctx.lineTo(CANVAS_WIDTH, r * CELL_SIZE + 0.5);
    }
    ctx.stroke();

    // 辉光层：离屏一格一像素画好，再模糊后加法叠加
    const g = this.glowCtx;
    g.clearRect(0, 0, GRID_WIDTH, GRID_HEIGHT);
    for (let r = 0; r < GRID_HEIGHT; r++) {
      for (let c = 0; c < GRID_WIDTH; c++) {
        const v = this.glow[r * GRID_WIDTH + c];
        if (v <= 0.01) continue;
        g.fillStyle = 'rgba(196,150,255,' + v.toFixed(3) + ')';
        g.fillRect(c, r, 1, 1);
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.filter = 'blur(4px)';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.glowCanvas, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.filter = 'none';
    ctx.restore();

    // 清晰的细胞
    for (let r = 0; r < GRID_HEIGHT; r++) {
      for (let c = 0; c < GRID_WIDTH; c++) {
        const v = this.glow[r * GRID_WIDTH + c];
        if (v <= 0.01) continue;
        ctx.fillStyle = 'rgba(232,222,255,' + (v * 0.92).toFixed(3) + ')';
        ctx.fillRect(c * CELL_SIZE + 1.2, r * CELL_SIZE + 1.2, CELL_SIZE - 2.4, CELL_SIZE - 2.4);
      }
    }
  }

  // ========== 销毁 ==========
  destroy() {
    this.loop.stop();
    window.removeEventListener('resize', this.resizeCanvas);
    this.glow.fill(0);
  }
}
