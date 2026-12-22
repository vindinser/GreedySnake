import { GameModule } from "../types"
import { mountLazy3d } from "../3d-mount"
import "./style.less"

// 射箭图标：靶心与飞箭
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <circle cx="24" cy="20" r="8" fill="#fff" stroke="#4dabf7" stroke-width="2.2"/>
  <circle cx="24" cy="20" r="4.5" fill="#ff5a3c"/>
  <circle cx="24" cy="20" r="2" fill="#ffd93d"/>
  <g class="ic-drift">
    <line x1="6" y1="26" x2="20" y2="16" stroke="#b98a4a" stroke-width="2" stroke-linecap="round"/>
    <circle cx="20" cy="16" r="1.6" fill="#4dabf7"/>
  </g>
</svg>`

const archery3d: GameModule = {
  id: "archery3d",
  name: "射箭",
  title: "ARCHERY 3D",
  description: "瞄准蓄力射箭，抗风命中靶心",
  icon: ICON,
  category: "3d",
  tags: ["3D", "街机", "单人"],
  theme: "archery3d",
  accent: "#4dabf7",
  record: {
    key: "archery3d.best",
    format: value => (typeof value === "number" && value > 0 ? String(value) : "")
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: "射箭",
      load: () => import("./runtime").then(m => m.createArchery3D(container))
    })
  }
}

export default archery3d