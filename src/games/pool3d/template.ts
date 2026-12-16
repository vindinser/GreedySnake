
import { createConsole } from "../../ui/console"

export default function mountPoolConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "pool3d",
    accent: "#22d3ee",
    shellDefault: "hybrid",
    bodyDefault: "auto",
    screenLabel: "POOL 3D",
    dpad: "leftright",
    actions: [
      { id: "charge", label: "A", caption: "蓄力", hold: true, shape: "round" }
    ],
    hudSlot: true,
    bottomText: "POOL 3D CONSOLE"
  })

  const hud = document.createElement("div")
  hud.className = "pool-hud"
  hud.innerHTML =
    '<span class="pool-score">进袋 <strong>0</strong>/15</span>' +
    '<span class="pool-status">拖动瞄准 · 按住 A 蓄力</span>'
  shell.screen.insertBefore(hud, shell.stage)

  const power = document.createElement("div")
  power.className = "pool-power"
  power.innerHTML = '<span>POWER</span><div class="pool-power-track"><i class="pool-power-fill"></i></div>'
  shell.screen.insertBefore(power, shell.stage)
  return shell
}
