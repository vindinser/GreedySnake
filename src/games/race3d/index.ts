import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
import './style.less'

const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="2" y="28" width="36" height="6" rx="2" fill="#1565c0" opacity="0.35"/>
  <g class="ic-crawl">
    <path d="M8 26 L13 18 L27 18 L32 26 Z" fill="#1565c0"/>
    <circle cx="14" cy="27" r="2.6" fill="#08101e"/>
    <circle cx="26" cy="27" r="2.6" fill="#08101e"/>
  </g>
  <path d="M2 24 L6 24 M34 24 L38 24" stroke="#8fb4e8" stroke-width="2" stroke-linecap="round"/>
</svg>
`

const race3d: GameModule = {
  id: 'race3d',
  name: '3D赛车',
  title: 'RACE 3D',
  description: '三车道竞速，躲障碍冲距离',
  icon: ICON,
  category: '3d',
  tags: ['3D', '街机', '单人'],
  theme: 'race3d',
  accent: '#1565c0',
  record: {
    key: 'race3d.best',
    format: value => (typeof value === 'number' && value > 0 ? Math.floor(value) + ' m' : '')
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: '3D赛车',
      load: () => import('./runtime').then(m => m.createRace3D(container))
    })
  }
}

export default race3d
