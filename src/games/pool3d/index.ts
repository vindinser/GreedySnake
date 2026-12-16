import { GameModule } from "../types"
import { mountLazy3d } from "../3d-mount"
import "./style.less"

// 台球图标：绿呢桌面与彩球
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="10" width="34" height="20" rx="3" fill="#0f5139" stroke="#22d3ee" stroke-width="2"/>
  <g class="ic-drift">
    <circle cx="14" cy="20" r="4.4" fill="#f4f6f8" stroke="#8fa0b8" stroke-width="0.8"/>
    <circle cx="24" cy="18" r="4.4" fill="#f2c200"/>
    <circle cx="28" cy="24" r="4.4" fill="#d33a2c"/>
  </g>
  <circle cx="6" cy="12" r="1.6" fill="#05080c"/>
  <circle cx="34" cy="12" r="1.6" fill="#05080c"/>
  <circle cx="6" cy="28" r="1.6" fill="#05080c"/>
  <circle cx="34" cy="28" r="1.6" fill="#05080c"/>
</svg>`

const pool3d: GameModule = {
  id: "pool3d",
  name: "台球",
  title: "POOL 3D",
  description: "俯视 3D 台球，拖动瞄准蓄力击球，把彩球送进袋口",
  icon: ICON,
  category: "3d",
  tags: ["3D", "街机", "单人"],
  theme: "pool3d",
  accent: "#22d3ee",
  record: {
    key: "pool3d.best",
    format: value => (typeof value === "number" && value > 0 ? value + "球" : "")
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: "台球",
      load: () => import("./runtime").then(m => m.createPool3D(container))
    })
  }
}

export default pool3d