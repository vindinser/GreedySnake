import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
import './style.less'

const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#2a2108" stroke="#ffd93d" stroke-width="2"/>
  <path d="M8 30h8M24 30h8" stroke="#8a6d1f" stroke-width="4" stroke-linecap="round"/>
  <path d="M10 27c2-12 12-16 20-9" fill="none" stroke="#ffd93d" stroke-width="1.5" stroke-dasharray="2 3"/>
  <g class="ic-bounce">
    <rect x="15" y="9" width="9" height="9" rx="1.5" fill="#ffd93d"/>
    <rect x="17" y="11" width="2" height="2" fill="#5c3d08"/>
    <rect x="21" y="11" width="2" height="2" fill="#5c3d08"/>
  </g>
</svg>
`

const jump: GameModule = {
  id: 'jump',
  name: '弹跳方块',
  title: 'JUMP 3D',
  description: '按住蓄力，松手弹跳，落在平台中心连击加分',
  icon: ICON,
  category: '3d',
  tags: ['3D', '街机', '单人'],
  theme: 'jump',
  accent: '#ffd93d',
  record: {
    key: 'jump.best',
    format: value => (typeof value === 'number' && value > 0 ? String(value) : '')
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: '弹跳方块',
      load: () => import('./runtime').then(m => m.createJump(container))
    })
  }
}

export default jump
