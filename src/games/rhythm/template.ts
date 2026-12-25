
import { createConsole } from "../../ui/console"

// 节奏打拍掌机外壳：A 跟拍、START 开始/重来，无方向键
export default function mountRhythmConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "rhythm",
    accent: "#5b8def",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "RHYTHM MATCH",
    dpad: "none",
    center: ["start"],
    actions: [{ id: "a", label: "A", caption: "跟拍" }],
    hudSlot: true,
    bottomText: "RHYTHM MATCH CONSOLE"
  })

  shell.stage.querySelector("canvas")?.remove()

  const hud = document.createElement("div")
  hud.className = "rh-hud"
  hud.innerHTML =
    '<span class="rh-level">第 <strong>1</strong> 关</span>' +
    '<span class="rh-score">得分 <strong>0</strong></span>'
  shell.screen.insertBefore(hud, shell.stage)

  const feedback = document.createElement("div")
  feedback.className = "rh-feedback"
  shell.screen.insertBefore(feedback, shell.stage)

  const dots = document.createElement("div")
  dots.className = "rh-dots"
  shell.stage.appendChild(dots)

  const overlay = document.createElement("div")
  overlay.className = "rh-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="rh-overlay-content">' +
    "<h2>通过!</h2>" +
    '<p>累计得分 <strong>0</strong></p>' +
    '<button class="rh-btn rh-next" type="button">下一关</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)
  return shell
}
