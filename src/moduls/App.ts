import games from '../games'
import { CATEGORY_LABELS, GameCategory, GameInstance, GameModule } from '../games/types'
import { audio } from '../core/audio'
import { storage } from '../core/storage'
import { createButton, createOverlay } from '../ui'

// 主页路由
const HOME_HASH = '#/home'

// 把十六进制色转成带透明度的 rgba —— CSS 的 color-mix() 需要 Chrome 111，而基线是 108
function hexToRgba(hex: string, alpha: number): string {
  const raw = hex.replace('#', '');
  const full = raw.length === 3
    ? raw.split('').map(c => c + c).join('')
    : raw;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// 应用外壳：负责主页渲染与「主页 / 游戏」视图切换
class App {
  // 主页
  homeView!: HTMLElement;
  categoryBar!: HTMLElement;
  gameList!: HTMLElement;
  homeStats!: HTMLElement;
  // 游戏视图
  gameView!: HTMLElement;
  gameTitle!: HTMLElement;
  gameContent!: HTMLElement;
  backBtn!: HTMLElement;
  // 当前运行的游戏实例
  currentGame: GameInstance | null = null;
  // 当前生效的主题类，切换或退出游戏时移除
  private themeClass: string | null = null;
  // 当前选中的分类，null 表示「全部」
  private activeCategory: GameCategory | null = null;

  constructor() {
    this.homeView = document.getElementById('homeView')!;
    this.categoryBar = document.getElementById('categoryBar')!;
    this.gameList = document.getElementById('gameList')!;
    this.homeStats = document.getElementById('homeStats')!;
    this.gameView = document.getElementById('gameView')!;
    this.gameTitle = document.getElementById('gameTitle')!;
    this.gameContent = document.getElementById('gameContent')!;
    this.backBtn = document.getElementById('backBtn')!;

    this.renderFilters();
    this.renderGameList();
    this.initBackBtn();
    this.initAudioUnlock();
    window.addEventListener('hashchange', this.onHashChange);
    // 按当前地址栏的路由决定初始视图
    this.applyRoute();
  }

  // ========== 主页：卡片墙 ==========
  renderGameList() {
    this.gameList.innerHTML = '';
    games.forEach((game, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'game-card';
      card.dataset.category = game.category || '';
      card.dataset.gameId = game.id;
      // 每张卡片用所属游戏的强调色
      if (game.accent) {
        card.style.setProperty('--card-accent', game.accent);
        card.style.setProperty('--card-glow', hexToRgba(game.accent, 0.45));
      }
      card.style.setProperty('--i', String(index));
      card.innerHTML = `
        <div class="card-screen">
          ${game.icon}
          <span class="card-record card-record--empty"></span>
        </div>
        <div class="card-info">
          <div class="card-name">${game.name}</div>
          <div class="card-title">${game.title}</div>
          <div class="card-desc">${game.description}</div>
        </div>
      `;
      card.addEventListener('click', () => this.navigateToGame(game));
      this.gameList.appendChild(card);
    });
    this.applyFilter();
    this.refreshRecords();
  }

  // ========== 主页：最高成绩与统计 ==========
  // 读一个游戏的最高成绩并格式化；没有记录返回空串
  private recordText(game: GameModule): string {
    if (!game.record) return '';
    const value = storage.get<unknown>(game.record.key, null);
    if (value === null) return '';
    try {
      return game.record.format(value) || '';
    } catch (e) {
      // 存档格式变了也不该让主页崩掉
      return '';
    }
  }

  // 刷新卡片上的纪录标签与底部统计
  private refreshRecords() {
    const cards = this.gameList.querySelectorAll<HTMLElement>('.game-card');
    cards.forEach(card => {
      const game = games.find(item => item.id === card.dataset.gameId);
      if (!game) return;
      const badge = card.querySelector<HTMLElement>('.card-record');
      if (!badge) return;
      const text = this.recordText(game);
      badge.textContent = text ? '最佳 ' + text : '';
      badge.classList.toggle('card-record--empty', !text);
    });

    let records = 0;
    for (const game of games) {
      if (this.recordText(game)) records++;
    }
    this.homeStats.textContent = '共 ' + games.length + ' 款游戏 · 已创下 ' + records + ' 项纪录';
  }

  // ========== 主页：分类筛选 ==========
  // 芯片只列出注册表里真实存在的分类，等 3D 游戏上线后「3D」会自己出现
  private renderFilters() {
    this.categoryBar.innerHTML = '';

    const used = new Set<GameCategory>();
    for (const game of games) {
      if (game.category) used.add(game.category);
    }

    const entries: { key: GameCategory | null; label: string }[] = [{ key: null, label: '全部' }];
    for (const key of Object.keys(CATEGORY_LABELS) as GameCategory[]) {
      if (used.has(key)) entries.push({ key, label: CATEGORY_LABELS[key] });
    }

    for (const entry of entries) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'filter-chip' + (this.activeCategory === entry.key ? ' filter-chip--active' : '');
      chip.dataset.category = entry.key ?? 'all';
      chip.textContent = entry.label;
      chip.addEventListener('click', () => {
        if (this.activeCategory === entry.key) return;
        this.activeCategory = entry.key;
        audio.play('click');
        this.renderFilters();
        this.applyFilter();
      });
      this.categoryBar.appendChild(chip);
    }
  }

  // 按当前分类过滤卡片；重新出现的卡片带一个依次浮现的动画
  private applyFilter() {
    let visible = 0;
    const cards = this.gameList.querySelectorAll<HTMLElement>('.game-card');
    cards.forEach(card => {
      const match = this.activeCategory === null || card.dataset.category === this.activeCategory;
      card.classList.toggle('game-card--hidden', !match);
      card.classList.remove('game-card--enter');
      if (!match) return;
      // 强制重排，保证动画每次都重新播放
      void card.offsetWidth;
      card.classList.add('game-card--enter');
      visible++;
    });

    // 空态提示
    const existing = this.gameList.querySelector('.game-list-empty');
    if (visible === 0) {
      if (!existing) {
        const empty = document.createElement('div');
        empty.className = 'game-list-empty';
        empty.textContent = '该分类下还没有游戏';
        this.gameList.appendChild(empty);
      }
    } else if (existing) {
      existing.remove();
    }
  }

  // ========== 路由 ==========
  // hash 是唯一状态源：#/home 为主页，#/<游戏id> 为对应游戏
  private onHashChange = () => this.applyRoute();

  private routeGameId(): string | null {
    const hash = window.location.hash.replace(/^#\/?/, '');
    if (!hash || hash === 'home') return null;
    return hash;
  }

  private applyRoute() {
    const id = this.routeGameId();
    if (id === null) {
      this.mountHome();
      return;
    }
    const game = games.find(g => g.id === id);
    if (!game) {
      // 未知 id 回到主页
      if (window.location.hash !== HOME_HASH) {
        window.location.hash = HOME_HASH;
        return;
      }
      this.mountHome();
      return;
    }
    this.mountGame(game);
  }

  private navigateToGame(game: GameModule) {
    const next = '#/' + game.id;
    if (window.location.hash === next) {
      this.applyRoute();
      return;
    }
    window.location.hash = next;
  }

  private navigateHome() {
    if (window.location.hash === HOME_HASH) {
      this.applyRoute();
      return;
    }
    // 用 replace 覆盖当前历史条目：浏览器后退不会重新进入刚刚退出的游戏
    history.replaceState(null, '', HOME_HASH);
    this.applyRoute();
  }

  // ========== 视图挂载 ==========
  private mountHome() {
    this.closeGame();
    this.gameContent.innerHTML = '';
    this.gameView.classList.remove('show');
    this.homeView.classList.add('show');
    // 刚玩完可能刷新了纪录，回到主页时重新读一遍
    this.refreshRecords();
  }

  private mountGame(game: GameModule) {
    this.closeGame();
    this.gameTitle.textContent = game.title;
    this.gameContent.innerHTML = '';
    // 先显示视图再挂载，保证游戏能拿到正确的布局尺寸
    this.gameView.classList.add('show');
    this.homeView.classList.remove('show');
    this.applyTheme(game);
    try {
      this.currentGame = game.mount(this.gameContent);
    } catch (err) {
      this.currentGame = null;
      this.showGameError(game, err);
    }
  }

  // ========== 主题 ==========
  private applyTheme(game: GameModule) {
    this.clearTheme();
    if (!game.theme) return;
    this.themeClass = 'theme-' + game.theme;
    document.body.classList.add(this.themeClass);
  }

  private clearTheme() {
    if (!this.themeClass) return;
    document.body.classList.remove(this.themeClass);
    this.themeClass = null;
  }

  // ========== 启动失败兜底 ==========
  private showGameError(game: GameModule, err: unknown) {
    console.error('游戏启动失败:', err);
    const message = err instanceof Error ? err.message : String(err);
    const overlay = createOverlay({
      html: `
        <div class="gs-error">
          <div class="gs-error-title">游戏启动失败</div>
          <div class="gs-error-msg"></div>
        </div>
      `
    });
    const msgEl = overlay.el.querySelector('.gs-error-msg');
    if (msgEl) msgEl.textContent = message;
    const errorBox = overlay.el.querySelector('.gs-error');
    if (errorBox) {
      errorBox.appendChild(createButton({
        label: '重试',
        onClick: () => {
          overlay.hide();
          this.mountGame(game);
        }
      }));
    }
    this.gameContent.innerHTML = '';
    this.gameContent.appendChild(overlay.el);
    overlay.show();
  }

  // ========== 返回主页按钮 ==========
  private initBackBtn() {
    this.backBtn.addEventListener('click', () => {
      this.navigateHome();
    });
  }

  // ========== 音频解锁 ==========
  // 浏览器自动播放策略要求 AudioContext 在用户手势之后才能出声
  private initAudioUnlock() {
    const unlock = () => {
      audio.unlock();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  // ========== 关闭当前游戏 ==========
  private closeGame() {
    if (this.currentGame) {
      this.currentGame.destroy();
      this.currentGame = null;
    }
    this.clearTheme();
  }
}

export default App
