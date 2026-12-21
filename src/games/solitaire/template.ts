
import { createConsole } from "../../ui/console"

// 纸牌接龙掌机外壳：A 翻牌库 / B 新局
export default function mountSolitaireConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "solitaire",
    accent: "#f59e0b",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "SOLITAIRE",
    dpad: "none",
    actions: [
      { id: "draw", label: "A", caption: "翻牌" },
      { id: "new", label: "B", caption: "新局" }
    ],
    hudSlot: true,
    bottomText: "SOLITAIRE CONSOLE"
  })

  shell.stage.querySelector("canvas")?.remove()

  const hud = document.createElement("div")
  hud.className = "st-hud"
  hud.innerHTML =
    '<span class="st-moves">步数 <strong>0</strong></span>' +
    '<span class="st-time">00:00</span>'
  shell.screen.insertBefore(hud, shell.stage)

  const top = document.createElement("div")
  top.className = "st-top"
  shell.stage.appendChild(top)

  const board = document.createElement("div")
  board.className = "st-board"
  shell.stage.appendChild(board)

  const overlay = document.createElement("div")
  overlay.className = "st-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="st-overlay-content">' +
    "<h2>通关!</h2>" +
    '<p>52 张全部收入基础堆</p>' +
    '<button class="st-btn st-next" type="button">再来一局</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)
  return shell
}
