
import { createConsole } from "../../ui/console"

// 连连看掌机外壳：十字键移动光标、A 选择、B 提示、START 重开
export default function mountMatchingLinkConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "matching-link",
    accent: "#4e9e6b",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "MATCHING LINK",
    dpad: "cross",
    center: ["start"],
    actions: [
      { id: "a", label: "A", caption: "选择" },
      { id: "b", label: "B", caption: "提示" }
    ],
    hudSlot: true,
    bottomText: "MATCHING LINK CONSOLE"
  })

  shell.stage.querySelector("canvas")?.remove()

  const hud = document.createElement("div")
  hud.className = "ml-hud"
  hud.innerHTML =
    '<span class="ml-pairs">剩余 <strong>0</strong> 对</span>' +
    '<span class="ml-time">00:00</span>'
  shell.screen.insertBefore(hud, shell.stage)

  const board = document.createElement("div")
  board.className = "ml-board"
  shell.stage.appendChild(board)

  const overlay = document.createElement("div")
  overlay.className = "ml-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="ml-overlay-content">' +
    "<h2>完成!</h2>" +
    '<p>步数 <strong>0</strong> · 用时 00:00</p>' +
    '<button class="ml-btn ml-again" type="button">再来一局</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)
  return shell
}
