import Gomoku from './Gomoku'
import { GameModule } from '../types'
import GAME_TEMPLATE from './template'
import './style.less'

// 卡片图标：木纹棋盘上的黑白子
const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#33281a" stroke="#e8b23a" stroke-width="2"/>
  <rect x="7" y="7" width="26" height="26" rx="2" fill="#c49a67"/>
  <g stroke="rgba(70,45,20,0.6)" stroke-width="0.8">
    <path d="M13 7v26M20 7v26M27 7v26M7 13h26M7 20h26M7 27h26"/>
  </g>
  <circle cx="13" cy="13" r="5.4" fill="#111"/>
  <circle cx="27" cy="20" r="5.4" fill="#f4f4f4" stroke="rgba(0,0,0,0.35)" class="ic-pulse"/>
  <circle cx="20" cy="27" r="5.4" fill="#111"/>
</svg>
`

const gomoku: GameModule = {
  id: 'gomoku',
  name: '五子棋',
  title: 'GOMOKU',
  description: '连成五子即胜，电脑用极小化极大跟你对弈',
  icon: ICON,
  category: 'board',
  tags: ['单人', '策略', '经典'],
  // 主题由外壳托管：挂载时加 body.theme-gomoku，退出时移除
  theme: 'gomoku',
  accent: '#e8b23a',
  mount(container: HTMLElement) {
    container.innerHTML = GAME_TEMPLATE
    const game = new Gomoku(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default gomoku
