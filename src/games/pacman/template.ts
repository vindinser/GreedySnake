
import { createConsole } from "../../ui/console"

// 吃豆人掌机外壳：十字键移动，START 重开
export default function mountPacmanConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "pacman",
    accent: "#b07cff",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "PACMAN",
    dpad: "cross",
    center: ["start"],
    actions: [],
    hudSlot: true,
    bottomText: "PACMAN CONSOLE"
  })

  shell.stage.querySelector("canvas")?.remove()

  const hud = document.createElement("div")
  hud.className = "pc-hud"
  hud.innerHTML =
    '<span class="pc-score">得分 <strong>0</strong></span>' +
    '<span class="pc-dots">豆 <strong>0</strong></span>'
  shell.screen.insertBefore(hud, shell.stage)

  const board = document.createElement("div")
  board.className = "pc-board"
  shell.stage.appendChild(board)

  const overlay = document.createElement("div")
  overlay.className = "pc-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="pc-overlay-content">' +
    "<h2>通关!</h2>" +
    '<p>豆全部吃完</p>' +
    '<button class="pc-btn pc-again" type="button">再来一局</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)
  return shell
}
