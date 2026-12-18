
import { createConsole } from "../../ui/console"

// 数织掌机外壳：十字键移光标，A 填涂 / B 标记
export default function mountNonogramConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: "nonogram",
    accent: "#6e7f92",
    shellDefault: "portrait",
    bodyDefault: "auto",
    screenLabel: "NONOGRAM",
    dpad: "cross",
    actions: [
      { id: "paint", label: "A", caption: "填涂" },
      { id: "mark", label: "B", caption: "标记" }
    ],
    hudSlot: true,
    bottomText: "NONOGRAM CONSOLE"
  })

  shell.stage.querySelector("canvas")?.remove()

  const hud = document.createElement("div")
  hud.className = "ng-hud"
  hud.innerHTML =
    '<span class="ng-level">关卡 <strong>1/4</strong></span>' +
    '<span class="ng-status">点击格子填涂</span>'
  shell.screen.insertBefore(hud, shell.stage)

  const board = document.createElement("div")
  board.className = "ng-board"
  const corner = document.createElement("div")
  corner.className = "ng-corner"
  const colClues = document.createElement("div")
  colClues.className = "ng-col-clues"
  const rowClues = document.createElement("div")
  rowClues.className = "ng-row-clues"
  const cells = document.createElement("div")
  cells.className = "ng-cells"
  board.appendChild(corner)
  board.appendChild(colClues)
  board.appendChild(rowClues)
  board.appendChild(cells)
  shell.stage.appendChild(board)

  const overlay = document.createElement("div")
  overlay.className = "ng-overlay"
  overlay.hidden = true
  overlay.innerHTML =
    '<div class="ng-overlay-content">' +
    "<h2>完成!</h2>" +
    '<p>图案已还原</p>' +
    '<button class="ng-btn ng-next" type="button">下一关</button>' +
    "</div>"
  shell.screen.insertBefore(overlay, shell.stage)
  return shell
}
