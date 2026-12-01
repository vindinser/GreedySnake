import { GameLoop } from '../../core/loop'
import { audio } from '../../core/audio'
import { createButton, createHud, Hud } from '../../ui'
import {
  BLACK,
  Board,
  BOARD_SIZE,
  createBoard,
  EMPTY,
  findBestMove,
  getWinner,
  isFull,
  isValidMove,
  Position,
  WHITE,
  winningCells
} from './logic'

// 棋盘间距与边距（逻辑像素）
const CELL = 30;
const PADDING = 22;
const BOARD_PX = (BOARD_SIZE - 1) * CELL + PADDING * 2;

interface Level {
  key: string;
  name: string;
  // 搜索深度
  depth: number;
}

const LEVELS: Level[] = [
  { key: 'easy', name: '简单', depth: 2 },
  { key: 'normal', name: '普通', depth: 4 },
  { key: 'hard', name: '困难', depth: 6 }
];

interface Move {
  row: number;
  col: number;
  player: number;
}

export default class Gomoku {
  private root: HTMLElement;
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private hud!: Hud;
  private loop: GameLoop;

  private board: Board = createBoard();
  private history: Move[] = [];
  private level: Level = LEVELS[1];
  // 玩家执黑先行，电脑执白
  private readonly human = BLACK;
  private readonly ai = WHITE;
  private over = false;
  private thinking = false;
  // 胜者（null 表示未分胜负）
  private winner: number | null = null;
  // 最后一手的位置
  private lastMove: Move | null = null;
  // 胜利的连线
  private winLine: Position[] = [];
  // 画布缩放比
  private scale = 1;

  constructor(container: HTMLElement) {
    this.root = container;
    const canvas = container.querySelector<HTMLCanvasElement>('#canvas');
    if (!canvas) throw new Error('五子棋缺少画布');
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('五子棋无法获取 2D 上下文');
    this.ctx = ctx;

    this.hud = createHud([
      { label: '步数', value: 0 },
      { label: '状态', value: '你' }
    ]);
    const hudSlot = container.querySelector('#hudSlot')!;
    hudSlot.innerHTML = '';
    hudSlot.appendChild(this.hud.el);

    this.initToolbar();
    this.initCanvasInput();

    this.loop = new GameLoop({ update: () => { }, render: () => this.render() });
    this.resizeCanvas();
    window.addEventListener('resize', this.resizeCanvas);

    this.reset();
    this.loop.start();
  }

  // ========== 工具栏 ==========
  private initToolbar() {
    const bar = this.root.querySelector('#toolbar')!;
    bar.innerHTML = '';

    for (const level of LEVELS) {
      bar.appendChild(createButton({
        label: level.name,
        variant: 'ghost',
        className: 'gm-level' + (level.key === this.level.key ? ' gm-level--active' : ''),
        onClick: () => {
          this.level = level;
          audio.play('click');
          this.initToolbar();
          this.reset();
        }
      }));
    }

    bar.appendChild(createButton({
      label: '↶ 悔棋',
      variant: 'ghost',
      className: 'gm-btn',
      onClick: () => {
        audio.play('click');
        this.undo();
      }
    }));

    bar.appendChild(createButton({
      label: '↻ 重开',
      variant: 'ghost',
      className: 'gm-btn',
      onClick: () => {
        audio.play('click');
        this.reset();
      }
    }));
  }

  // ========== 棋盘交互 ==========
  private initCanvasInput() {
    this.canvas.addEventListener('pointerdown', (e: PointerEvent) => {
      if (this.over || this.thinking) return;
      const pos = this.cellAt(e);
      if (!pos) return;
      this.placeStone(pos.row, pos.col, this.human);
    });
  }

  // 指针位置换算成最近的交叉点
  private cellAt(e: PointerEvent): Position | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0) return null;
    const x = ((e.clientX - rect.left) / rect.width) * BOARD_PX;
    const y = ((e.clientY - rect.top) / rect.height) * BOARD_PX;
    const col = Math.round((x - PADDING) / CELL);
    const row = Math.round((y - PADDING) / CELL);
    if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) return null;
    // 离交叉点太远就不算点击
    if (Math.abs(x - (PADDING + col * CELL)) > CELL / 2) return null;
    if (Math.abs(y - (PADDING + row * CELL)) > CELL / 2) return null;
    return { row, col };
  }

  // ========== 落子 ==========
  private placeStone(row: number, col: number, player: number) {
    if (!isValidMove(this.board, row, col)) return;
    this.board[row][col] = player;
    this.history.push({ row, col, player });
    this.lastMove = { row, col, player };
    audio.play('place');
    this.updateHud();

    // 落子后判定胜负
    const winner = getWinner(this.board);
    if (winner !== null) {
      this.winLine = winningCells(this.board);
      this.winner = winner;
      this.over = true;
      this.showResult(winner);
      return;
    }
    if (isFull(this.board)) {
      this.over = true;
      this.winner = null;
      this.showResult(null);
      return;
    }

    if (player === this.human) this.scheduleAiMove();
  }

  // 让电脑走一步（下一帧再算，先把"思考中"画出来）
  private scheduleAiMove() {
    this.thinking = true;
    this.updateHud();
    this.updateHint();
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.thinking = false;
      const move = findBestMove(this.board, this.ai, this.level.depth);
      if (move) {
        this.placeStone(move.row, move.col, this.ai);
      } else {
        this.over = true;
        this.showResult(null);
      }
      this.updateHud();
      this.updateHint();
    }, 30);
  }

  private timer: number | null = null;

  // ========== 悔棋 ==========
  private undo() {
    if (this.over || this.history.length === 0) return;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
      this.thinking = false;
    }

    const last = this.history[this.history.length - 1];
    this.removeLastMove();
    // 上一步是电脑的话，连玩家的一起撤掉，回到玩家回合
    if (last.player === this.ai && this.history.length > 0) this.removeLastMove();

    this.lastMove = this.history.length ? this.history[this.history.length - 1] : null;
    this.winLine = [];
    this.updateHud();
    this.updateHint();
  }

  private removeLastMove() {
    const move = this.history.pop();
    if (!move) return;
    this.board[move.row][move.col] = EMPTY;
  }

  // ========== 状态 ==========
  private reset() {
    this.board = createBoard();
    this.history = [];
    this.lastMove = null;
    this.winLine = [];
    this.over = false;
    this.thinking = false;
    this.winner = null;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.updateHud();
    this.updateHint();
  }

  private updateHud() {
    this.hud.setItem(0, this.history.length);
    this.hud.setItem(1, this.statusText());
  }

  private statusText(): string {
    if (this.over) {
      if (this.winner === this.human) return '你赢';
      if (this.winner === this.ai) return '电脑赢';
      return '平局';
    }
    if (this.thinking) return '思考中';
    return '你';
  }

  private updateHint() {
    const hint = this.root.querySelector('#hint')!;
    if (this.over) {
      if (this.winner === this.human) hint.textContent = '你赢了！点「↻ 重开」再来一局';
      else if (this.winner === this.ai) hint.textContent = '电脑赢了 · 点「↶ 悔棋」悔一步再来';
      else hint.textContent = '平局 · 点「↻ 重开」再来一局';
      return;
    }
    if (this.thinking) {
      hint.textContent = '电脑思考中…';
      return;
    }
    hint.textContent = '轮到你落子 · 电脑难度：' + this.level.name;
  }

  private showResult(winner: number | null) {
    this.updateHud();
    this.updateHint();
    audio.play(winner === this.human ? 'win' : winner === this.ai ? 'lose' : 'blip');
  }

  // ========== 画布 ==========
  private resizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssWidth = this.canvas.clientWidth || BOARD_PX;
    const cssHeight = cssWidth;
    this.canvas.style.height = cssHeight + 'px';
    this.canvas.width = Math.round(cssWidth * dpr);
    this.canvas.height = Math.round(cssHeight * dpr);
    this.scale = (cssWidth * dpr) / BOARD_PX;
  };

  private render() {
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.clearRect(0, 0, BOARD_PX, BOARD_PX);

    // 棋盘底色
    const bg = ctx.createLinearGradient(0, 0, BOARD_PX, BOARD_PX);
    bg.addColorStop(0, '#d9b98a');
    bg.addColorStop(1, '#c49a67');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, BOARD_PX, BOARD_PX);

    // 网格线
    ctx.strokeStyle = 'rgba(70, 45, 20, 0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < BOARD_SIZE; i++) {
      const p = PADDING + i * CELL;
      ctx.moveTo(PADDING, p);
      ctx.lineTo(BOARD_PX - PADDING, p);
      ctx.moveTo(p, PADDING);
      ctx.lineTo(p, BOARD_PX - PADDING);
    }
    ctx.stroke();

    // 星位
    ctx.fillStyle = 'rgba(70, 45, 20, 0.85)';
    const stars = [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]];
    for (const [r, c] of stars) {
      ctx.beginPath();
      ctx.arc(PADDING + c * CELL, PADDING + r * CELL, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 棋子
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const player = this.board[r][c];
        if (player === EMPTY) continue;
        this.drawStone(PADDING + c * CELL, PADDING + r * CELL, player);
      }
    }

    // 最后一手标记
    if (this.lastMove) {
      const x = PADDING + this.lastMove.col * CELL;
      const y = PADDING + this.lastMove.row * CELL;
      ctx.strokeStyle = this.lastMove.player === BLACK ? 'rgba(255,255,255,0.9)' : 'rgba(20,20,20,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 胜利连线
    if (this.winLine.length >= 5) {
      const first = this.winLine[0];
      const last = this.winLine[this.winLine.length - 1];
      ctx.strokeStyle = '#e8b23a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(PADDING + first.col * CELL, PADDING + first.row * CELL);
      ctx.lineTo(PADDING + last.col * CELL, PADDING + last.row * CELL);
      ctx.stroke();
    }
  }

  // 画一颗有立体感的棋子
  private drawStone(x: number, y: number, player: number) {
    const ctx = this.ctx;
    const r = CELL / 2 - 2;
    const grad = ctx.createRadialGradient(x - r / 3, y - r / 3, r / 6, x, y, r);
    if (player === BLACK) {
      grad.addColorStop(0, '#7a7a7a');
      grad.addColorStop(1, '#0d0d0d');
    } else {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#c4c4c4');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // ========== 销毁 ==========
  destroy() {
    this.loop.stop();
    window.removeEventListener('resize', this.resizeCanvas);
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
