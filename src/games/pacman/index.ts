import Pacman from "./Pacman"
import { GameModule } from "../types"
import "./style.less"

// 吃豆人图标：张嘴的豆人与小豆
const ICON = `<svg viewBox="0 0 40 0 40" xmlns="http://www.w3.org/2000/svg">
  <g class="ic-crawl">
    <circle cx="20" cy="20" r="13" fill="#ffe66d" stroke="#b07cff" stroke-width="2"/>
    <circle cx="12" cy="18" r="3" fill="#140e1f"/>
    <circle cx="28" cy="18" r="3" fill="#140e1f"/>
  </g>
  <circle cx="15" cy="10" r="2" fill="#ffd93d" class="ic-blink"/>
  <circle cx="26" cy="12" r="1.6" fill="#ffd93d" class="ic-blink"/>
</svg>`

const pacman: GameModule = {
  id: "pacman",
  name: "吃豆人",
  title: "PACMAN",
  description: "吃光小豆，躲开幽灵",
  icon: ICON,
  category: "arcade",
  tags: ["单人", "街机", "经典"],
  theme: "pacman",
  accent: "#b07cff",
  record: {
    key: "pacman.best",
    format: value => (typeof value === "number" && value > 0 ? String(value) : "")
  },
  mount(container: HTMLElement) {
    const game = new Pacman(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default pacman