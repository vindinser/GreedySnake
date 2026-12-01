import Conway from './Conway'
import { GameModule } from '../types'
import GAME_TEMPLATE from './template'
import './style.less'

// 卡片图标：紫色细胞阵列
const ICON = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#1e1633" stroke="#b07cff" stroke-width="2"/>
  <g fill="#cfaaff">
    <rect x="9" y="9" width="5" height="5" rx="1"/>
    <rect x="17" y="9" width="5" height="5" rx="1"/>
    <rect x="13" y="17" width="5" height="5" rx="1"/>
    <rect x="25" y="9" width="5" height="5" rx="1"/>
    <rect x="9" y="25" width="5" height="5" rx="1"/>
    <rect x="21" y="25" width="5" height="5" rx="1"/>
  </g>
  <g fill="#7b45c4" class="ic-blink">
    <rect x="25" y="17" width="5" height="5" rx="1"/>
    <rect x="17" y="25" width="5" height="5" rx="1"/>
  </g>
</svg>
`

const conway: GameModule = {
  id: 'conway',
  name: '生命游戏',
  title: "CONWAY'S LIFE",
  description: '细胞按 B3/S23 规则繁殖演化，能自己活出滑翔机',
  icon: ICON,
  category: 'puzzle',
  tags: ['单人', '演化', '经典'],
  // 主题由外壳托管：挂载时加 body.theme-life，退出时移除
  theme: 'life',
  accent: '#b07cff',
  mount(container: HTMLElement) {
    container.innerHTML = GAME_TEMPLATE
    const game = new Conway(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default conway
