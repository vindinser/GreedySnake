import { GameModule } from "../types"
import { mountLazy3d } from "../3d-mount"
import "./style.less"

// 切水果图标：切痕划过彩球
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <g class="ic-wave">
    <circle cx="15" cy="17" r="8" fill="#e84cff"/>
    <path d="M8 17c4-6 20-6 24 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="27" cy="24" r="6" fill="#ffd93d"/>
    <path d="M21 24c3-4 9-4 12 0" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  </g>
  <circle cx="32" cy="12" r="2" fill="#e84cff" class="ic-blink"/>
</svg>`

const fruit3d: GameModule = {
  id: "fruit3d",
  name: "切水果",
  title: "FRUIT 3D",
  description: "划过飞起的彩球切水果，连击得分",
  icon: ICON,
  category: "3d",
  tags: ["3D", "街机", "单人"],
  theme: "fruit3d",
  accent: "#e84cff",
  record: {
    key: "fruit3d.best",
    format: value => (typeof value === "number" && value > 0 ? String(value) : "")
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: "切水果",
      load: () => import("./runtime").then(m => m.createFruit3D(container))
    })
  }
}

export default fruit3d