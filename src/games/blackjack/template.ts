
import { createConsole } from "../../ui/console"

// 21点掌机外壳：A 要牌 / B 停牌 / START 新一局
export default function mountBlackjackConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "blackjack",
    accent: "#ff5a3c",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "BLACKJACK",
    dpad: "none",
    center: ["start"],
    actions: [
      { id: "hit", label: "A", caption: "要牌" },
      { id: "stand", label: "B", caption: "停牌" }
    ],
    hudSlot: true,
    bottomText: "BLACKJACK CONSOLE"
  })

  shell.stage.querySelector("canvas")?.remove()

  const hud = document.createElement("div")
  hud.className = "bj-hud"
  hud.innerHTML =
    '<span class="bj-chips">筹码 <strong>1000</strong></span>' +
    '<span class="bj-bet">下注 <strong>100</strong></span>'
  shell.screen.insertBefore(hud, shell.stage)

  const dealer = document.createElement("div")
  dealer.className = "bj-hand bj-dealer"
  shell.stage.appendChild(dealer)

  const player = document.createElement("div")
  player.className = "bj-hand bj-player"
  shell.stage.appendChild(player)

  const message = document.createElement("div")
  message.className = "bj-message"
  message.textContent = "下注 100 筹码，按 START 开局"
  shell.screen.insertBefore(message, shell.stage)

  return shell
}
