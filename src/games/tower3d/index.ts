import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
import './style.less'

const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#221606" stroke="#ffb703" stroke-width="2"/>
  <g class="ic-pulse">
    <rect x="9" y="28" width="22" height="5" rx="1" fill="#ff9e2c"/>
    <rect x="11" y="23" width="18" height="5" rx="1" fill="#ffb703"/>
    <rect x="14" y="18" width="12" height="5" rx="1" fill="#ffcf56"/>
    <rect x="17" y="13" width="7" height="5" rx="1" fill="#ffe066"/>
  </g>
  <path d="M20 7v4" stroke="#8a6a2a" stroke-width="1.5"/>
  <path d="M14 7h12" stroke="#8a6a2a" stroke-width="1.5" stroke-linecap="round"/>
</svg>
`

const tower3d: GameModule = {
  id: 'tower3d',
  name: '3D 堆堆塔',
  title: 'TOWER 3D',
  description: '看准时机落块，偏心会裁切并让塔变窄',
  icon: ICON,
  category: '3d',
  tags: ['3D', '街机', '单人'],
  theme: 'tower3d',
  accent: '#ffb703',
  record: {
    key: 'tower3d.best',
    format: value => (typeof value === 'number' && value > 0 ? value + ' 层' : '')
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: '3D 堆堆塔',
      load: () => import('./runtime').then(m => m.createTower3D(container))
    })
  }
}

export default tower3d