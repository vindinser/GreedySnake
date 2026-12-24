
import { createConsole } from "../../ui/console"

// 滑动拼图掌机外壳：十字键移动空位，START 重开
export default function mountSlideConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "sliding-puzzle",
    accent: "#e8b23a",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "SLIDE PUZZLE",
    dpad: "cross",
    center: ["start"],
    actions: [],
    hudSlot: true,
    bottomText: "SLIDE PUZZLE CONSOLE"
  })

  shell.stage.querySelector("canvas")?.remove()

  const hud = document.createElement("div")
  hud.className = "sp-hud"
  hud.innerHTML =
    '<span class="sp-moves">步数 <strong>0</strong></span>' +
    '<span class="sp-time">00:00</span>'
  shell.screen.insertBefore(hud, shell.stage)

  const board = document.createElement("div")
  board.className = "sp-board"
  shell.stage.appendChild(board)

  const overlay = document.createElement("div")
  overlay.className = "sp-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="sp-overlay-content">' +
    "<h2>完成!</h2>" +
    '<p>步数 <strong>0</strong> · 用时 00:00</p>' +
    '<button class="sp-btn sp-again" type="button">再来一局</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)
  return shell
}
