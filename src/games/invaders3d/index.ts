import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
import './style.less'

const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#150513" stroke="#ff3ea5" stroke-width="2"/>
  <g fill="#a855f7">
    <rect x="16" y="7" width="7" height="4" rx="1"/>
    <rect x="17" y="11" width="2" height="2"/>
    <rect x="20" y="11" width="2" height="2"/>
  </g>
  <g fill="#ff3ea5" class="ic-pulse">
    <rect x="8" y="15" width="6" height="4" rx="1"/>
    <rect x="6" y="19" width="2" height="3"/>
    <rect x="14" y="19" width="2" height="3"/>
    <rect x="25" y="15" width="6" height="4" rx="1"/>
    <rect x="23" y="19" width="2" height="3"/>
    <rect x="31" y="19" width="2" height="3"/>
  </g>
  <rect x="19.2" y="23" width="1.6" height="6" fill="#fff4c2"/>
  <path d="M20 34l3.4-5h-6.8z" fill="#ffd9ef" stroke="#ff3ea5" stroke-width="1"/>
</svg>
`

const invaders3d: GameModule = {
  id: 'invaders3d',
  name: '3D 太空侵略者',
  title: 'INVADERS 3D',
  description: '地面推进，击穿编队，别让它们越线',
  icon: ICON,
  category: '3d',
  tags: ['3D', '射击', '单人'],
  theme: 'invaders3d',
  accent: '#ff3ea5',
  record: {
    key: 'invaders3d.best',
    format: value => (typeof value === 'number' && value > 0 ? String(value) : '')
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: '3D 太空侵略者',
      load: () => import('./runtime').then(m => m.createInvaders3D(container))
    })
  }
}

export default invaders3d