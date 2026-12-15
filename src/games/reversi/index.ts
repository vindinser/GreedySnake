import Reversi from "./Reversi"
import { GameModule } from "../types"
import "./style.less"

// 黑白棋图标：钴蓝棋盘上的黑白子
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#16233b" stroke="#2f6df6" stroke-width="2"/>
  <rect x="8" y="8" width="24" height="24" rx="2" fill="#2e3d52"/>
  <g stroke="#22314a" stroke-width="0.7">
    <path d="M14.8 8v24M20 8v24M25.2 8v24M8 14.8h24M8 20h24M8 25.2h24"/>
  </g>
  <circle cx="14.8" cy="14.8" r="4.6" fill="#0d1117" stroke="#55627a" stroke-width="0.8"/>
  <circle cx="25.2" cy="20" r="4.6" fill="#f0f3f7" stroke="#8fa0b8" stroke-width="0.8" class="ic-pulse"/>
  <circle cx="20" cy="25.2" r="4.6" fill="#0d1117" stroke="#55627a" stroke-width="0.8"/>
</svg>`

const reversi: GameModule = {
  id: "reversi",
  name: "黑白棋",
  title: "REVERSI",
  description: "夹住对方翻转棋子，占角取胜，电脑与你对弈",
  icon: ICON,
  category: "board",
  tags: ["单人", "策略", "经典"],
  theme: "reversi",
  accent: "#2f6df6",
  record: {
    key: "reversi.best",
    format: value => (typeof value === "number" && value > 4 ? value + "子" : "")
  },
  mount(container: HTMLElement) {
    const game = new Reversi(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default reversi