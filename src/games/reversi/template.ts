
import { createConsole } from "../../ui/console"

// 黑白棋掌机外壳：十字键移光标 + A 落子 / B 重开
export default function mountReversiConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "reversi",
    accent: "#2f6df6",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "REVERSI",
    dpad: "cross",
    actions: [
      { id: "place", label: "A", caption: "落子" },
      { id: "restart", label: "B", caption: "重开" }
    ],
    hudSlot: true,
    bottomText: "REVERSI CONSOLE"
  })

  shell.stage.querySelector("canvas")?.remove()

  const hud = document.createElement("div")
  hud.className = "rv-hud"
  hud.innerHTML =
    '<span class="rv-score">黑 <strong>2</strong> : <strong>2</strong> 白</span>' +
    '<span class="rv-turn">你的回合</span>'
  shell.screen.insertBefore(hud, shell.stage)

  const board = document.createElement("div")
  board.className = "rv-board"
  shell.stage.appendChild(board)

  const overlay = document.createElement("div")
  overlay.className = "rv-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="rv-overlay-content">' +
    "<h2>终局</h2>" +
    '<p class="rv-final">黑 32 : 30 白</p>' +
    '<button class="rv-btn rv-again" type="button">再来一局</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)

  return shell
}
