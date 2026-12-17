import { GameModule } from "../types"
import { mountLazy3d } from "../3d-mount"
import "./style.less"

// 弹珠台图标：金框台面上的球与挡板
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="9" y="3" width="22" height="34" rx="3" fill="#2a1a08" stroke="#ffc24d" stroke-width="2"/>
  <circle cx="20" cy="12" r="4" fill="#ffc24d" class="ic-pulse"/>
  <circle cx="13" cy="22" r="3" fill="#ffc24d"/>
  <circle cx="27" cy="22" r="3" fill="#ffc24d"/>
  <g class="ic-bounce">
    <circle cx="20" cy="30" r="3.4" fill="#f0f3f7"/>
  </g>
  <rect x="12" y="33" width="6" height="3" rx="1.5" fill="#ff5a3c" transform="rotate(-18 15 34)"/>
  <rect x="22" y="33" width="6" height="3" rx="1.5" fill="#ff5a3c" transform="rotate(18 25 34)"/>
</svg>`

const pinball3d: GameModule = {
  id: "pinball3d",
  name: "弹珠台",
  title: "PINBALL 3D",
  description: "挡板击球，撞凸柱得分",
  icon: ICON,
  category: "3d",
  tags: ["3D", "街机", "单人"],
  theme: "pinball3d",
  accent: "#ffc24d",
  record: {
    key: "pinball3d.best",
    format: value => (typeof value === "number" && value > 0 ? String(value) : "")
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: "弹珠台",
      load: () => import("./runtime").then(m => m.createPinball3D(container))
    })
  }
}

export default pinball3d