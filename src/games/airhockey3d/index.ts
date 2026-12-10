import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
import './style.less'

const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#071326" stroke="#2f6bff" stroke-width="2"/>
  <rect x="8" y="7" width="24" height="26" rx="3" fill="none" stroke="#2f6bff" stroke-width="1.5"/>
  <path d="M8 20h24" stroke="#4dd7ff" stroke-width="1"/>
  <circle cx="20" cy="20" r="3" fill="#0d0d12" stroke="#00e5ff" stroke-width="1.5"/>
  <g class="ic-pulse">
    <circle cx="13" cy="29" r="3.5" fill="#2f6bff"/>
    <circle cx="27" cy="11" r="3.5" fill="#ff4fd8"/>
  </g>
  <path d="M10 7h8v2h-8zM22 31h8v2h-8z" fill="#4dd7ff"/>
</svg>
`

const airhockey3d: GameModule = {
  id: 'airhockey3d',
  name: '3D 空气曲棍球',
  title: 'AIR HOCKEY 3D',
  description: '双人同屏，拖拽挡板对攻，先得 7 分',
  icon: ICON,
  category: '3d',
  tags: ['3D', '双人', '街机'],
  theme: 'airhockey3d',
  accent: '#2f6bff',
  record: {
    key: 'airhockey3d.best',
    format: value => (typeof value === 'number' && value > 0 ? value + ' 拍' : '')
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: '3D 空气曲棍球',
      load: () => import('./runtime').then(m => m.createAirHockey3D(container))
    })
  }
}

export default airhockey3d