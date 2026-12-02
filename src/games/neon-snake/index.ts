import type NeonSnake from './NeonSnake'
import { GameModule } from '../types'
import { createButton, createLoading, createOverlay } from '../../ui'
import './style.less'

// 卡片图标：霓虹绿蛇身 + 品红光点（ic-crawl 让蛇身游动，ic-blink 让光点明灭）
const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#17122a" stroke="#b6ff3d" stroke-width="2"/>
  <g class="ic-crawl">
    <path d="M9 28h9a5 5 0 0 0 5-5v-4" fill="none" stroke="#b6ff3d" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="23" cy="15" r="2.7" fill="#eaffc4"/>
    <circle cx="24.3" cy="14" r="0.9" fill="#14200a"/>
  </g>
  <circle cx="29.5" cy="27.5" r="2.4" fill="#ff4fd8" class="ic-blink"/>
</svg>
`

// 加载失败兜底：给出重试入口
function showLoadError(container: HTMLElement, err: unknown, retry: () => void) {
  const overlay = createOverlay({
    html: '<div class="gs-error"><div class="gs-error-title">3D 引擎加载失败</div><div class="gs-error-msg"></div></div>'
  });
  const msgEl = overlay.el.querySelector('.gs-error-msg');
  if (msgEl) msgEl.textContent = err instanceof Error ? err.message : String(err);
  const box = overlay.el.querySelector('.gs-error');
  if (box) {
    box.appendChild(createButton({
      label: '重试',
      onClick: () => {
        overlay.hide();
        retry();
      }
    }));
  }
  container.innerHTML = '';
  container.appendChild(overlay.el);
  overlay.show();
}

const neonSnake: GameModule = {
  id: 'neon-snake',
  name: '霓虹贪吃蛇',
  title: 'NEON SNAKE 3D',
  description: '3D 霓虹管身，吃到光点变长加速',
  icon: ICON,
  category: '3d',
  tags: ['3D', '街机', '单人'],
  theme: 'neon',
  accent: '#b6ff3d',
  record: {
    key: 'neon-snake.best',
    format: value => (typeof value === 'number' && value > 0 ? String(value) : '')
  },
  mount(container: HTMLElement) {
    let cancelled = false;
    let game: NeonSnake | null = null;
    let loading = false;

    // three.js 按需下载，与小行星共用同一个 chunk
    const load = () => {
      if (cancelled || loading) return;
      loading = true;
      container.innerHTML = '';
      container.appendChild(createLoading('正在准备 3D 场景…'));

      import('./runtime')
        .then(m => m.createNeonSnake(container))
        .then(instance => {
          loading = false;
          if (cancelled) {
            instance.destroy();
            return;
          }
          game = instance;
        })
        .catch(err => {
          loading = false;
          if (cancelled) return;
          console.error('霓虹贪吃蛇加载失败:', err);
          showLoadError(container, err, load);
        });
    };

    load();

    return {
      destroy() {
        cancelled = true;
        if (game) {
          game.destroy();
          game = null;
        }
      }
    };
  }
}

export default neonSnake