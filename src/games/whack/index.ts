import Whack from "./Whack"
import { GameModule } from "../types"
import "./style.less"

// 打地鼠图标：地鼠冒头与击打光迹
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <g class="ic-bounce">
    <circle cx="20" cy="16" r="7" fill="#0097a7"/>
    <circle cx="17" cy="14.5" r="1.4" fill="#1c1408"/>
    <circle cx="23" cy="14.5" r="1.4" fill="#1c1408"/>
    <ellipse cx="20" cy="19" rx="2" ry="1" fill="#fff" opacity="0.5"/>
  </g>
  <ellipse cx="20" cy="31" rx="9" ry="3" fill="#0a0d10" stroke="#0097a7" stroke-width="1.2"/>
  <path d="M26 12l4-2-1 5" stroke="#ffd93d" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="ic-blink"/>
</svg>`

const whack: GameModule = {
  id: "whack",
  name: "打地鼠",
  title: "WHACK",
  description: "地鼠冒头就打，连击得分",
  icon: ICON,
  category: "arcade",
  tags: ["单人", "街机", "反应"],
  theme: "whack",
  accent: "#0097a7",
  record: {
    key: "whack.best",
    format: value => (typeof value === "number" && value > 0 ? String(value) : "")
  },
  mount(container: HTMLElement) {
    const game = new Whack(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default whack