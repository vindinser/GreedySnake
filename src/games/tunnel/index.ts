import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
import './style.less'

const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#1c0714" stroke="#ff3f8e" stroke-width="2"/>
  <g class="ic-wave">
    <ellipse cx="20" cy="20" rx="13" ry="7" fill="none" stroke="#ff3f8e" stroke-width="1.5" opacity="0.5"/>
    <ellipse cx="20" cy="20" rx="9" ry="5" fill="none" stroke="#ff3f8e" stroke-width="1.5" opacity="0.8"/>
    <ellipse cx="20" cy="20" rx="5" ry="3" fill="none" stroke="#00e5ff" stroke-width="1.5"/>
    <path d="M20 17l3 6-3-2-3 2z" fill="#ffffff"/>
  </g>
  <circle cx="9" cy="9" r="1.5" fill="#00e5ff"/>
  <circle cx="31" cy="30" r="1.5" fill="#ff3f8e"/>
</svg>
`

const tunnel: GameModule = {
  id: 'tunnel',
  name: '隧道跑酷',
  title: 'TUNNEL 3D',
  description: '在霓虹管道中穿梭，躲障碍穿光环',
  icon: ICON,
  category: '3d',
  tags: ['3D', '街机', '单人'],
  theme: 'tunnel',
  accent: '#ff3f8e',
  record: {
    key: 'tunnel.best',
    format: value => (typeof value === 'number' && value > 0 ? Math.floor(value) + ' m' : '')
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: '隧道跑酷',
      load: () => import('./runtime').then(m => m.createTunnel(container))
    })
  }
}

export default tunnel