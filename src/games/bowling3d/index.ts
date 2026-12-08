import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
import './style.less'

const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#1c0d08" stroke="#ff5a2a" stroke-width="2"/>
  <path d="M6 32h28" stroke="#6b4a2b" stroke-width="3" stroke-linecap="round"/>
  <g class="ic-bounce">
    <path d="M24 9c2 0 3 2 2 4l-2 4c-1 2 1 3 1 5 0 3-2 5-4 5s-4-2-4-5c0-2 2-3 1-5l-2-4c-1-2 0-4 2-4z" fill="#f4f0e6"/>
    <path d="M22 16h3" stroke="#ff5a2a" stroke-width="2" stroke-linecap="round"/>
  </g>
  <circle cx="12" cy="12" r="4" fill="#ff5a2a"/>
  <circle cx="11" cy="11" r="1" fill="#ffd0bd"/>
</svg>
`

const bowling3d: GameModule = {
  id: 'bowling3d',
  name: '3D 保龄球',
  title: 'BOWLING 3D',
  description: '瞄准蓄力加侧旋，一击全倒',
  icon: ICON,
  category: '3d',
  tags: ['3D', '街机', '单人'],
  theme: 'bowling3d',
  accent: '#ff5a2a',
  record: {
    key: 'bowling3d.best',
    format: value => (typeof value === 'number' && value > 0 ? String(value) : '')
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: '3D 保龄球',
      load: () => import('./runtime').then(m => m.createBowling3D(container))
    })
  }
}

export default bowling3d