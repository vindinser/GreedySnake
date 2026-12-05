import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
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
    return mountLazy3d({
      container,
      errorLabel: '霓虹贪吃蛇',
      load: () => import('./runtime').then(m => m.createNeonSnake(container))
    });
  }
}

export default neonSnake