
import { createConsole } from "../../ui/console"

// 迷宫跑掌机外壳：十字键移动、START 重开，无方向菜单
export default function mountMazeRunConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "maze-run",
    accent: "#e84cff",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "MAZE RUN",
    dpad: "cross",
    center: ["start"],
    hudSlot: true,
    bottomText: "MAZE RUN CONSOLE"
  })

  shell.stage.querySelector("canvas")?.remove()

  const hud = document.createElement("div")
  hud.className = "mr-hud"
  hud.innerHTML =
    '<span class="mr-moves">步数 <strong>0</strong></span>' +
    '<span class="mr-best">最佳 <strong>0</strong></span>'
  shell.screen.insertBefore(hud, shell.stage)

  const board = document.createElement("div")
  board.className = "mr-board"
  shell.stage.appendChild(board)

  const overlay = document.createElement("div")
  overlay.className = "mr-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="mr-overlay-content">' +
    "<h2>通关!</h2>" +
    '<p>步数 <strong>0</strong></p>' +
    '<button class="mr-btn mr-again" type="button">再来一局</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)
  return shell
}
