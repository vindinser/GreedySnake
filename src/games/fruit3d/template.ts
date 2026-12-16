
import { createConsole } from "../../ui/console"

export default function mountFruitConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "fruit3d",
    accent: "#e84cff",
    shellDefault: "hybrid",
    bodyDefault: "auto",
    screenLabel: "FRUIT 3D",
    dpad: "none",
    actions: [
      { id: "restart", label: "B", caption: "重开" }
    ],
    hudSlot: true,
    bottomText: "FRUIT 3D CONSOLE"
  })

  const hud = document.createElement("div")
  hud.className = "fruit-hud"
  hud.innerHTML =
    '<span class="fruit-score">得分 <strong>0</strong></span>' +
    '<span class="fruit-miss">漏切 <strong>0</strong>/3</span>'
  shell.screen.insertBefore(hud, shell.stage)

  const combo = document.createElement("div")
  combo.className = "fruit-combo"
  combo.textContent = ""
  shell.screen.insertBefore(combo, shell.stage)
  return shell
}
