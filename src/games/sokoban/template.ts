
import { createConsole } from "../../ui/console"

// 推箱子掌机外壳：十字键移动 + A 撤销 / B 重开
export default function mountSokobanConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "sokoban",
    accent: "#9aa0a6",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "SOKOBAN",
    dpad: "cross",
    actions: [
      { id: "undo", label: "A", caption: "撤销" },
      { id: "restart", label: "B", caption: "重开" }
    ],
    hudSlot: true,
    bottomText: "SOKOBAN CONSOLE"
  })

  const hud = document.createElement("div")
  hud.className = "sg-hud"
  hud.innerHTML =
    '<span class="sg-level">关卡 <strong>1/5</strong></span>' +
    '<span class="sg-moves">步数 <strong>0</strong></span>'
  shell.screen.insertBefore(hud, shell.stage)

  shell.stage.querySelector("canvas")?.remove()
  const grid = document.createElement("div")
  grid.className = "sg-grid"
  shell.stage.appendChild(grid)

  const overlay = document.createElement("div")
  overlay.className = "sg-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="sg-overlay-content">' +
    "<h2>通关!</h2>" +
    '<p>步数: <strong>0</strong></p>' +
    '<button class="sg-btn sg-next" type="button">下一关</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)

  return shell
}
