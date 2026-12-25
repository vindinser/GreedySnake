import Rhythm from "./Rhythm"
import { GameModule } from "../types"
import "./style.less"

// 节奏打拍图标：节拍圆点与声波
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <g class="ic-pulse">
    <circle cx="12" cy="20" r="5" fill="#5b8def"/>
    <circle cx="20" cy="20" r="5" fill="#5b8def"/>
    <circle cx="28" cy="20" r="5" fill="#5b8def"/>
  </g>
  <path d="M8 12 L8 28 M16 8 L16 32 M24 8 L24 32 M32 12 L32 28" stroke="#5b8def" stroke-width="1.6" stroke-linecap="round" opacity="0.45"/>
</svg>`

const rhythm: GameModule = {
  id: "rhythm",
  name: "节奏打拍",
  title: "RHYTHM MATCH",
  description: "听节拍跟拍，连击拿高分",
  icon: ICON,
  category: "arcade",
  tags: ["单人", "音游", "反应"],
  theme: "rhythm",
  accent: "#5b8def",
  record: {
    key: "rhythm.best",
    format: value => (typeof value === "number" && value > 0 ? value + "分" : "")
  },
  mount(container: HTMLElement) {
    const game = new Rhythm(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default rhythm
