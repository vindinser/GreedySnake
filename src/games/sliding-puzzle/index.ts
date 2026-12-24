import SlidingPuzzle from "./SlidingPuzzle"
import { GameModule } from "../types"
import "./style.less"

// 滑动拼图图标：4×4 方块格
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="4" y="4" width="32" height="32" rx="4" fill="#2a2010" stroke="#e8b23a" stroke-width="2"/>
  <g class="ic-flip">
    <rect x="8" y="8" width="9" height="9" rx="2" fill="#ffd93d"/>
    <text x="12.5" y="15.5" font-size="8" fill="#1c1408" text-anchor="middle">3</text>
    <rect x="23" y="23" width="9" height="9" rx="2" fill="#ffd93d"/>
    <text x="27.5" y="30.5" font-size="8" fill="#1c1408" text-anchor="middle">12</text>
  </g>
  <rect x="23" y="8" width="9" height="9" rx="2" fill="none" stroke="#e8b23a" stroke-width="1.4"/>
  <rect x="8" y="23" width="9" height="9" rx="2" fill="none" stroke="#e8b23a" stroke-width="1.4"/>
</svg>`

const slidingPuzzle: GameModule = {
  id: "sliding-puzzle",
  name: "滑动拼图",
  title: "SLIDE PUZZLE",
  description: "滑动数字块，还原 1-15 顺序",
  icon: ICON,
  category: "puzzle",
  tags: ["单人", "益智", "经典"],
  theme: "sliding-puzzle",
  accent: "#e8b23a",
  record: {
    key: "sliding-puzzle.best",
    format: value => (typeof value === "number" && value > 0 ? value + "步" : "")
  },
  mount(container: HTMLElement) {
    const game = new SlidingPuzzle(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default slidingPuzzle