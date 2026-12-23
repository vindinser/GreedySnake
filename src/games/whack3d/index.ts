import { GameModule } from "../types"
import { mountLazy3d } from "../3d-mount"
import "./style.less"

// 3D 打地鼠图标：洞中地鼠与击打光迹
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="4" y="4" width="32" height="32" rx="4" fill="#0a161c" stroke="#22d3ee" stroke-width="2"/>
  <g class="ic-bounce">
    <circle cx="20" cy="15" r="6" fill="#8a5a30"/>
    <circle cx="17.5" cy="13.5" r="1.2" fill="#1c1408"/>
    <circle cx="22.5" cy="13.5" r="1.2" fill="#1c1408"/>
  </g>
  <ellipse cx="20" cy="27" rx="6" ry="2.2" fill="#04080a" stroke="#22d3ee" stroke-width="1.2"/>
  <path d="M27 11l4-2-1 5" stroke="#ffd93d" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="ic-blink"/>
</svg>`

const whack3d: GameModule = {
  id: "whack3d",
  name: "3D打地鼠",
  title: "WHACK 3D",
  description: "3D 地鼠冒头就打，连击得分",
  icon: ICON,
  category: "3d",
  tags: ["3D", "街机", "反应"],
  theme: "whack3d",
  accent: "#22d3ee",
  record: {
    key: "whack3d.best",
    format: value => (typeof value === "number" && value > 0 ? String(value) : "")
  },
  mount(container: HTMLElement) {
    return mountLazy3d({
      container,
      errorLabel: "3D打地鼠",
      load: () => import("./runtime").then(m => m.createWhack3D(container))
    })
  }
}

export default whack3d