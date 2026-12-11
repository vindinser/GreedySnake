import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
import './style.less'

const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#07160f" stroke="#00d084" stroke-width="2"/>
  <g stroke="#1d6b4f" stroke-width="2" fill="none">
    <path d="M9 9h9v9H9zM24 9h7v6h-7zM9 24h6v7H9zM21 21h10v10H21z"/>
  </g>
  <g class="ic-pulse">
    <circle cx="13.5" cy="13.5" r="2.6" fill="#d8ffe8" stroke="#00d084" stroke-width="1.5"/>
    <circle cx="26" cy="26" r="3" fill="#00d084"/>
  </g>
  <circle cx="26" cy="13" r="1.4" fill="#5c0f0f"/>
  <circle cx="12" cy="27" r="1.4" fill="#5c0f0f"/>
</svg>
`

const mazeball: GameModule = {
  id: 'mazeball',
  name: '重力迷宫',
  title: 'MAZE BALL 3D',
  description: '倾斜迷宫，把球滚到出口，避开洞',
  icon: ICON,
  category: '3d',
  tags: ['3D', '益智', '单人'],
  theme: 'mazeball',
  accent: '#00d084',
  record: {
    key: 'mazeball.best',
    format: value => (typeof value === 'number' && value > 0 ? value.toFixed(1) + 's' : '')
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: '重力迷宫',
      load: () => import('./runtime').then(m => m.createMazeBall(container))
    })
  }
}

export default mazeball