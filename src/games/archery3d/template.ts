
import { createConsole } from "../../ui/console"

// 射箭掌机外壳：拖动瞄准，按住 A 蓄力、松开射箭
export default function mountArcheryConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "archery3d",
    accent: "#4dabf7",
    shellDefault: "hybrid",
    bodyDefault: "auto",
    screenLabel: "ARCHERY 3D",
    dpad: "leftright",
    actions: [
      { id: "charge", label: "A", caption: "蓄力射箭", hold: true, shape: "round" }
    ],
    hudSlot: true,
    bottomText: "ARCHERY 3D CONSOLE"
  })

  const hud = document.createElement("div")
  hud.className = "ar-hud"
  hud.innerHTML =
    '<span class="ar-score">得分 <strong>0</strong></span>' +
    '<span class="ar-wind">风 0.0</span>'
  shell.screen.insertBefore(hud, shell.stage)

  const power = document.createElement("div")
  power.className = "ar-power"
  power.innerHTML = '<span>POWER</span><div class="ar-power-track"><i class="ar-power-fill"></i></div>'
  shell.screen.insertBefore(power, shell.stage)

  const status = document.createElement("div")
  status.className = "ar-status"
  status.textContent = "拖动瞄准 · 按住 A 蓄力松开射箭"
  shell.screen.insertBefore(status, shell.stage)
  return shell
}
