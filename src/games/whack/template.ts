
import { createConsole } from "../../ui/console"

// 打地鼠掌机外壳：A 开始/重开
export default function mountWhackConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "whack",
    accent: "#0097a7",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "WHACK",
    dpad: "none",
    actions: [
      { id: "start", label: "A", caption: "开始" }
    ],
    hudSlot: true,
    bottomText: "WHACK-A-MOLE CONSOLE"
  })

  shell.stage.querySelector("canvas")?.remove()

  const hud = document.createElement("div")
  hud.className = "wh-hud"
  hud.innerHTML =
    '<span class="wh-score">得分 <strong>0</strong></span>' +
    '<span class="wh-combo"></span>' +
    '<span class="wh-time">60s</span>'
  shell.screen.insertBefore(hud, shell.stage)

  const grid = document.createElement("div")
  grid.className = "wh-grid"
  shell.stage.appendChild(grid)

  const overlay = document.createElement("div")
  overlay.className = "wh-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="wh-overlay-content">' +
    "<h2>结束!</h2>" +
    '<p>得分 <strong>0</strong></p>' +
    '<button class="wh-btn wh-again" type="button">再来一次</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)
  return shell
}
