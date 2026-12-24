import MatchingLink from "./MatchingLink"
import { GameModule } from "../types"
import "./style.less"

// 连连看图标：两块同款瓷砖由连接线相连
const ICON = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="12" width="12" height="12" rx="3" fill="#4e9e6b"/>
  <text x="9" y="20.5" font-size="9" fill="#0f1a13" text-anchor="middle">A</text>
  <rect x="25" y="16" width="12" height="12" rx="3" fill="#4e9e6b"/>
  <text x="31" y="24.5" font-size="9" fill="#0f1a13" text-anchor="middle">A</text>
  <path d="M15 18 L25 20" stroke="#ffd93d" stroke-width="2.5" stroke-linecap="round"/>
</svg>`

const matchingLink: GameModule = {
  id: "matching-link",
  name: "连连看",
  title: "MATCHING LINK",
  description: "配对同款瓷砖，连线消除",
  icon: ICON,
  category: "puzzle",
  tags: ["单人", "益智", "经典"],
  theme: "matching-link",
  accent: "#4e9e6b",
  record: {
    key: "matching-link.best",
    format: value => (typeof value === "number" && value > 0 ? value + "步" : "")
  },
  mount(container: HTMLElement) {
    const game = new MatchingLink(container)
    return {
      destroy() {
        game.destroy()
      }
    }
  }
}

export default matchingLink
