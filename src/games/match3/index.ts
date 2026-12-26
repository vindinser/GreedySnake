import Match3 from "./Match3"
import { GameModule } from "../types"
import "./style.less"

// 消消乐图标：三连同色宝石与消除闪光
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <g class="ic-pulse">
    <rect x="6" y="6" width="9" height="9" rx="2" fill="#e53935"/>
    <rect x="25" y="6" width="9" height="9" rx="2" fill="#f59e0b"/>
    <rect x="6" y="25" width="9" height="9" rx="2" fill="#4e9e6b"/>
    <rect x="16" y="16" width="9" height="9" rx="2" fill="#ffd93d"/>
  </g>
  <rect x="25" y="25" width="9" height="9" rx="2" fill="none" stroke="#e53935" stroke-width="1.6"/>
</svg>`

const match3: GameModule = {
  id: "match3",
  name: "消消乐",
  title: "MATCH 3",
  description: "三连同色消除，连击冲高分",
  icon: ICON,
  category: "puzzle",
  tags: ["单人", "益智", "经典"],
  theme: "match3",
  accent: "#e53935",
  record: {
    key: "match3.best",
    format: value => (typeof value === "number" && value > 0 ? value + "分" : "")
  },
  mount(container: HTMLElement) {
    const game = new Match3(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default match3
