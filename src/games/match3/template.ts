
import { createConsole } from "../../ui/console"

// 消消乐掌机外壳：点击交换宝石，十字键移动光标、A 选择，START 重开
export default function mountMatch3Console(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "match3",
    accent: "#e53935",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "MATCH 3",
    dpad: "cross",
    center: ["start"],
    actions: [{ id: "a", label: "A", caption: "选择" }],
    hudSlot: true,
    bottomText: "MATCH 3 CONSOLE"
  })

  shell.stage.querySelector("canvas")?.remove()

  const hud = document.createElement("div")
  hud.className = "m3-hud"
  hud.innerHTML =
    '<span class="m3-score">分数 <strong>0</strong></span>' +
    '<span class="m3-target">目标 <strong>0</strong></span>' +
    '<span class="m3-level">第 <strong>1</strong> 关</span>'
  shell.screen.insertBefore(hud, shell.stage)

  const board = document.createElement("div")
  board.className = "m3-board"
  shell.stage.appendChild(board)

  const overlay = document.createElement("div")
  overlay.className = "m3-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="m3-overlay-content">' +
    "<h2>通关!</h2>" +
    '<p>分数 <strong>0</strong></p>' +
    '<button class="m3-btn m3-next" type="button">下一关</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)
  return shell
}
