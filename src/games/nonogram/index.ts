import Nonogram from "./Nonogram"
import { GameModule } from "../types"
import "./style.less"

// 数织图标：灰蓝像素图案
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#141a20" stroke="#6e7f92" stroke-width="2"/>
  <g fill="#6e7f92">
    <rect x="8" y="8" width="6" height="6" rx="1"/>
    <rect x="16" y="8" width="6" height="6" rx="1"/>
    <rect x="24" y="8" width="6" height="6" rx="1"/>
    <rect x="8" y="16" width="24" height="6" rx="1"/>
    <rect x="8" y="26" width="6" height="6" rx="1"/>
    <rect x="16" y="26" width="6" height="6" rx="1"/>
    <rect x="24" y="26" width="6" height="6" rx="1"/>
  </g>
  <g stroke="#3a4a5c" stroke-width="0.8">
    <path d="M14.8 8v6M22.8 8v6M14.8 16v6M14.8 24v6M14.8 32v6"/>
  </g>
</svg>`

const nonogram: GameModule = {
  id: "nonogram",
  name: "数织",
  title: "NONOGRAM",
  description: "线索推理填出图案",
  icon: ICON,
  category: "puzzle",
  tags: ["单人", "益智", "推理"],
  theme: "nonogram",
  accent: "#6e7f92",
  record: {
    key: "nonogram.best",
    format: value => (typeof value === "number" && value > 1 ? value + "关" : "")
  },
  mount(container: HTMLElement) {
    const game = new Nonogram(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default nonogram