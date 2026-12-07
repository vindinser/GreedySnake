import { createConsole } from '../../ui/console'

export default function mountJumpConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: 'jump',
    accent: '#ffd93d',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'JUMP 3D',
    dpad: 'none',
    actions: [{ id: 'jump', label: 'A', caption: '蓄力 / 跳跃', hold: true, shape: 'round' }],
    hudSlot: true,
    bottomText: 'JUMP CONSOLE'
  })

  const power = document.createElement('div')
  power.className = 'jump-power'
  power.innerHTML = '<span>POWER</span><div class="jump-power-track"><i class="jump-power-fill"></i></div>'
  shell.screen.insertBefore(power, shell.stage)
  return shell
}
