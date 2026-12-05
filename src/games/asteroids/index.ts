import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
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
    return mountLazy3d({
      container,
      errorLabel: '小行星',
      load: () => import('./runtime').then(m => m.createAsteroids(container))
    });
  }
}

export default asteroids