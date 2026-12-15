import Blackjack from "./Blackjack"
import { GameModule } from "../types"
import "./style.less"

// 21点图标：橙红桌布上的两张牌
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="6" width="20" height="28" rx="3" fill="#fff" stroke="#ff5a3c" stroke-width="1.6" transform="rotate(-8 13 20)"/>
  <text x="13" y="26" font-size="13" fill="#e03131" text-anchor="middle" font-weight="bold" transform="rotate(-8 13 20)">A</text>
  <rect x="17" y="8" width="20" height="28" rx="3" fill="#161b22" stroke="#ff5a3c" stroke-width="1.6" transform="rotate(8 27 22)"/>
  <text x="27" y="28" font-size="12" fill="#f0f3f7" text-anchor="middle" font-weight="bold" transform="rotate(8 27 22)">♠K</text>
</svg>`

const blackjack: GameModule = {
  id: "blackjack",
  name: "21点",
  title: "BLACKJACK",
  description: "点数尽量接近 21 且不爆牌，庄家不足 17 必须牌",
  icon: ICON,
  category: "card",
  tags: ["单人", "策略", "经典"],
  theme: "blackjack",
  accent: "#ff5a3c",
  record: {
    key: "blackjack.best",
    format: value => (typeof value === "number" && value > 1000 ? value + "筹码" : "")
  },
  mount(container: HTMLElement) {
    const game = new Blackjack(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default blackjack