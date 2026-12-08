import { GameModule } from '../types'
import { mountLazy3d } from '../3d-mount'
import './style.less'

const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#0c1024" stroke="#6a7bff" stroke-width="2"/>
  <g class="ic-pulse">
    <rect x="8" y="8" width="7" height="7" rx="1" fill="#6a7bff"/>
    <rect x="15" y="8" width="7" height="7" rx="1" fill="#6a7bff"/>
    <rect x="15" y="15" width="7" height="7" rx="1" fill="#b07cff"/>
    <rect x="22" y="15" width="7" height="7" rx="1" fill="#b07cff"/>
    <rect x="8" y="24" width="24" height="4" rx="1" fill="#00e5ff"/>
  </g>
  <path d="M8 33h24" stroke="#00e5ff" stroke-width="1.5" stroke-dasharray="2 3"/>
</svg>
`

const tetris3d: GameModule = {
  id: 'tetris3d',
  name: '3D 俄罗斯方块',
  title: 'TETRIS 3D',
  description: '立体井中堆叠方块，转视角找空位消行',
  icon: ICON,
  category: '3d',
  tags: ['3D', '益智', '单人'],
  theme: 'tetris3d',
  accent: '#6a7bff',
  record: {
    key: 'tetris3d.best',
    format: value => (typeof value === 'number' && value > 0 ? String(value) : '')
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: '3D 俄罗斯方块',
      load: () => import('./runtime').then(m => m.createTetris3D(container))
    })
  }
}

export default tetris3d