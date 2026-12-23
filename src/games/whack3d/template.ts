
import { createConsole } from "../../ui/console"

// 3D 打地鼠掌机外壳：A 开始/重开
export default function mountWhack3DConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "whack3d",
    accent: "#22d3ee",
    shellDefault: "hybrid",
    bodyDefault: "auto",
    screenLabel: "WHACK 3D",
    dpad: "none",
    actions: [
      { id: "start", label: "A", caption: "开始" }
    ],
    hudSlot: true,
    bottomText: "WHACK 3D CONSOLE"
  })

  const hud = document.createElement("div")
  hud.className = "wh3-hud"
  hud.innerHTML =
    '<span class="wh3-score">得分 <strong>0</strong></span>' +
    '<span class="wh3-combo"></span>' +
    '<span class="wh3-time">60s</span>'
  shell.screen.insertBefore(hud, shell.stage)

  const status = document.createElement("div")
  status.className = "wh3-status"
  status.textContent = "点击冒出的地鼠"
  shell.screen.insertBefore(status, shell.stage)

  const overlay = document.createElement("div")
  overlay.className = "wh3-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="wh3-overlay-content">' +
    "<h2>结束!</h2>" +
    '<p>得分 <strong>0</strong></p>' +
    '<button class="wh3-btn wh3-again" type="button">再来一次</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)
  return shell
}
