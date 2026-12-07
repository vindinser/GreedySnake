import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
import './style.less'

const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#08131f" stroke="#00d4ff" stroke-width="2"/>
  <g class="ic-flip" style="transform-origin:20px 20px">
    <path d="M20 8l9 5-9 5-9-5z" fill="#f5f5f5"/>
    <path d="M11 13v9l9 5v-9z" fill="#4dabf7"/>
    <path d="M29 13v9l-9 5v-9z" fill="#ff4d6d"/>
  </g>
</svg>
`

const rubik: GameModule = {
  id: 'rubik',
  name: '立体魔方',
  title: 'RUBIK 3D',
  description: '点贴纸转层，把六个面转回同色',
  icon: ICON,
  category: '3d',
  tags: ['3D', '益智', '单人'],
  theme: 'rubik',
  accent: '#00d4ff',
  record: {
    key: 'rubik.best',
    format: value => (typeof value === 'number' && value > 0 ? value + ' 步' : '')
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: '立体魔方',
      load: () => import('./runtime').then(m => m.createRubik(container))
    })
  }
}

export default rubik