import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
import './style.less'

const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#170822" stroke="#e839ff" stroke-width="2"/>
  <g fill="#6a3a8a">
    <circle cx="10" cy="10" r="1.6"/><circle cx="16" cy="10" r="1.6"/><circle cx="22" cy="10" r="1.6"/><circle cx="28" cy="10" r="1.6"/>
    <circle cx="10" cy="16" r="1.6"/><circle cx="16" cy="16" r="1.6"/><circle cx="22" cy="16" r="1.6"/><circle cx="28" cy="16" r="1.6"/>
    <circle cx="10" cy="22" r="1.6"/><circle cx="16" cy="22" r="1.6"/><circle cx="22" cy="22" r="1.6"/><circle cx="28" cy="22" r="1.6"/>
    <circle cx="10" cy="28" r="1.6"/><circle cx="16" cy="28" r="1.6"/><circle cx="22" cy="28" r="1.6"/><circle cx="28" cy="28" r="1.6"/>
  </g>
  <g class="ic-pulse">
    <circle cx="10" cy="28" r="2.4" fill="#4dabf7"/>
    <circle cx="16" cy="22" r="2.4" fill="#4dabf7"/>
    <circle cx="22" cy="16" r="2.4" fill="#4dabf7"/>
    <circle cx="28" cy="10" r="2.4" fill="#ffd93d"/>
  </g>
</svg>
`

const qubic: GameModule = {
  id: 'qubic',
  name: '立体井字棋',
  title: 'QUBIC 3D',
  description: '4×4×4 立体棋盘，任意方向连成四子',
  icon: ICON,
  category: '3d',
  tags: ['3D', '棋盘', '人机'],
  theme: 'qubic',
  accent: '#e839ff',
  record: {
    key: 'qubic.best',
    format: value => (typeof value === 'number' && value > 0 ? value + ' 连胜' : '')
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: '立体井字棋',
      load: () => import('./runtime').then(m => m.createQubic(container))
    })
  }
}

export default qubic