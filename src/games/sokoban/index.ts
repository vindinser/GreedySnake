import Sokoban from './Sokoban'
import { GameModule } from '../types'
import './style.less'

// 推箱子图标：木箱配向下箭头（推动方向）
const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="8" y="11" width="24" height="18" rx="2" fill="currentColor"/>
  <rect x="12" y="15" width="16" height="10" rx="1" fill="none" stroke="#fff" stroke-width="1.5"/>
  <path d="M17 29 L21 29 L23 33" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`

const sokoban: GameModule = {
  id: 'sokoban',
  name: '推箱子',
  title: 'SOKOBAN',
  description: '推动箱子到目标点上，步数越少越好',
  icon: ICON,
  category: 'puzzle',
  tags: ['单人', '益智'],
  theme: 'sokoban',
  accent: '#9aa0a6',
  record: {
    key: 'sokoban.best',
    format: value => (typeof value === 'number' && value > 0 ? value + '步' : '')
  },
  mount(container: HTMLElement) {
    const game = new Sokoban(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default sokoban