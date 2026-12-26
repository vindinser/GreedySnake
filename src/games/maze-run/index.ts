import MazeRun from "./MazeRun"
import { GameModule } from "../types"
import "./style.less"

// 迷宫跑图标：迷宫网格与出口
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="3" width="34" height="34" rx="4" fill="#3a2444" stroke="#e84cff" stroke-width="2"/>
  <g class="ic-flip">
    <rect x="7" y="7" width="9" height="9" rx="2" fill="#4a3358"/>
    <rect x="24" y="24" width="9" height="9" rx="2" fill="#4a3358"/>
    <path d="M13 7 L24 24 M20 13 L20 20 M15 16 L21 20" stroke="#e84cff" stroke-width="1.6" opacity="0.6"/>
    <circle cx="31" cy="13" r="4" fill="#ffb3a8"/>
  </g>
</svg>`

const mazeRun: GameModule = {
  id: "maze-run",
  name: "迷宫跑",
  title: "MAZE RUN",
  description: "走迷宫抵达出口，步数得分",
  icon: ICON,
  category: "puzzle",
  tags: ["单人", "益智", "经典"],
  theme: "maze-run",
  accent: "#e84cff",
  record: {
    key: "maze-run.best",
    format: value => (typeof value === "number" && value > 0 ? value + "步" : "")
  },
  mount(container: HTMLElement) {
    const game = new MazeRun(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default mazeRun
