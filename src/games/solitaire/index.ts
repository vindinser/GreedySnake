import Solitaire from "./Solitaire"
import { GameModule } from "../types"
import "./style.less"

// 纸牌接龙图标：三张错位纸牌
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="8" y="6" width="14" height="20" rx="2" fill="#fff" stroke="#f59e0b" stroke-width="1.4" transform="rotate(-8 15 16)"/>
  <text x="15" y="20" font-size="9" fill="#e03131" text-anchor="middle" font-weight="bold" transform="rotate(-8 15 16)">A</text>
  <rect x="18" y="10" width="14" height="20" rx="2" fill="#161b22" stroke="#f59e0b" stroke-width="1.4" transform="rotate(8 25 20)"/>
  <text x="25" y="24" font-size="8" fill="#f0f3f7" text-anchor="middle" font-weight="bold" transform="rotate(8 25 20)">♠K</text>
  <rect x="14" y="14" width="14" height="20" rx="2" fill="#fff" stroke="#f59e0b" stroke-width="1.4"/>
  <text x="21" y="28" font-size="9" fill="#1c7ed6" text-anchor="middle" font-weight="bold">10</text>
</svg>`

const solitaire: GameModule = {
  id: "solitaire",
  name: "纸牌接龙",
  title: "SOLITAIRE",
  description: "经典接龙，收齐 52 张即胜",
  icon: ICON,
  category: "card",
  tags: ["单人", "策略", "经典"],
  theme: "solitaire",
  accent: "#f59e0b",
  record: {
    key: "solitaire.best",
    format: value => (typeof value === "number" && value > 0 ? value + "步" : "")
  },
  mount(container: HTMLElement) {
    const game = new Solitaire(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default solitaire