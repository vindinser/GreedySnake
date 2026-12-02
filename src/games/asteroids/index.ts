import type Asteroids from './Asteroids'
import { GameModule } from '../types'
import { createButton, createLoading, createOverlay } from '../../ui'
import './style.less'

// 卡片图标：飞船与小行星（ic-drift 让陨石缓缓漂移）
const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#0d2430" stroke="#35e0d0" stroke-width="2"/>
  <g class="ic-drift">
    <circle cx="12" cy="12" r="3.4" fill="#8e93b8"/>
    <circle cx="29" cy="10" r="2.2" fill="#6f7499"/>
  </g>
  <g class="ic-drift">
    <circle cx="30" cy="27" r="3" fill="#8e93b8"/>
  </g>
  <path d="M20 17l5 11-5-3.4-5 3.4z" fill="#7fe6ff"/>
  <circle cx="20" cy="25" r="1.2" fill="#ff9ad5"/>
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

const asteroids: GameModule = {
  id: 'asteroids',
  name: '小行星',
  title: 'ASTEROIDS',
  description: '3D 陨石群，转向推进开火，一发一爆',
  icon: ICON,
  // 第一款 3D 游戏：主页的「3D」分类芯片会因为声明了这个分类而自动出现
  category: '3d',
  tags: ['3D', '街机', '单人'],
  theme: 'asteroids',
  accent: '#35e0d0',
  record: {
    key: 'asteroids.best',
    format: value => (typeof value === 'number' && value > 0 ? String(value) : '')
  },
  mount(container: HTMLElement) {
    let cancelled = false;
    let game: Asteroids | null = null;
    let loading = false;

    // three.js 按需下载：只有真正进入小行星时才会拉取
    const load = () => {
      if (cancelled || loading) return;
      loading = true;
      container.innerHTML = '';
      container.appendChild(createLoading('正在准备 3D 场景…'));

      import('./runtime')
        .then(m => m.createAsteroids(container))
        .then(instance => {
          loading = false;
          // 加载期间用户已经离开：直接销毁，不要挂到已卸载的 DOM 上
          if (cancelled) {
            instance.destroy();
            return;
          }
          game = instance;
        })
        .catch(err => {
          loading = false;
          if (cancelled) return;
          console.error('小行星加载失败:', err);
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

export default asteroids