import Sudoku from "./Sudoku"
import { GameModule } from "../types"
import "./style.less"

// 数独图标：宫格与数字
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="5" fill="#171221" stroke="#8b5cf6" stroke-width="2"/>
  <g stroke="#2c2440" stroke-width="0.8">
    <path d="M15.8 3v34M24.2 3v34M3 15.8h34M3 24.2h34"/>
  </g>
  <g fill="#8b5cf6" class="ic-pulse">
    <rect x="6.4" y="6.4" width="5.4" height="5.4" rx="1"/>
    <rect x="17" y="6.4" width="5.4" height="5.4" rx="1"/>
    <rect x="27.6" y="6.4" width="5.4" height="5.4" rx="1"/>
    <rect x="6.4" y="17" width="5.4" height="5.4" rx="1"/>
    <rect x="27.6" y="27.6" width="5.4" height="5.4" rx="1"/>
  </g>
  <text x="17" y="28" font-size="9" fill="#b79cff" text-anchor="middle">5</text>
</svg>`

const sudoku: GameModule = {
  id: "sudoku",
  name: "数独",
  title: "SUDOKU",
  description: "行列宫推理填数，挑战四档难度",
  icon: ICON,
  category: "puzzle",
  tags: ["单人", "益智", "推理"],
  theme: "sudoku",
  accent: "#8b5cf6",
  record: {
    key: "sudoku.best",
    format: value => (typeof value === "number" && value > 0 ? value + "秒" : "")
  },
  mount(container: HTMLElement) {
    const game = new Sudoku(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default sudoku