
import { createConsole } from "../../ui/console"

export default function mountPinballConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "pinball3d",
    accent: "#ffc24d",
    shellDefault: "hybrid",
    bodyDefault: "auto",
    screenLabel: "PINBALL 3D",
    dpad: "leftright",
    actions: [
      { id: "leftflip", label: "A", caption: "左挡板", hold: true, shape: "round" },
      { id: "rightflip", label: "B", caption: "右挡板", hold: true, shape: "round" }
    ],
    hudSlot: true,
    bottomText: "PINBALL 3D CONSOLE"
  })

  const hud = document.createElement("div")
  hud.className = "pin-hud"
  hud.innerHTML =
    '<span class="pin-score">得分 <strong>0</strong></span>' +
    '<span class="pin-balls">球 <strong>3</strong></span>'
  shell.screen.insertBefore(hud, shell.stage)

  const status = document.createElement("div")
  status.className = "pin-status"
  status.textContent = "A/B 控制左右挡板"
  shell.screen.insertBefore(status, shell.stage)
  return shell
}
