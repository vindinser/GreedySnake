
import { createConsole } from "../../ui/console"

// 数独掌机外壳：十字键移光标，屏幕上数字键盘填数
export default function mountSudokuConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "sudoku",
    accent: "#8b5cf6",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "SUDOKU",
    dpad: "cross",
    actions: [
      { id: "erase", label: "A", caption: "清除" },
      { id: "new", label: "B", caption: "新题" }
    ],
    hudSlot: true,
    bottomText: "SUDOKU CONSOLE"
  })

  shell.stage.querySelector("canvas")?.remove()

  const hud = document.createElement("div")
  hud.className = "sd-hud"
  hud.innerHTML =
    '<span class="sd-diff">难度 <strong>简单</strong></span>' +
    '<span class="sd-timer">00:00</span>'
  shell.screen.insertBefore(hud, shell.stage)

  const board = document.createElement("div")
  board.className = "sd-board"
  shell.stage.appendChild(board)

  const pad = document.createElement("div")
  pad.className = "sd-pad"
  shell.screen.insertBefore(pad, shell.stage)

  const overlay = document.createElement("div")
  overlay.className = "sd-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="sd-overlay-content">' +
    "<h2>完成!</h2>" +
    '<p class="sd-time">用时 00:00</p>' +
    '<button class="sd-btn sd-next" type="button">下一题</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)
  return shell
}
