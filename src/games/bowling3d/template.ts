import { createConsole } from '../../ui/console'

export default function mountBowlingConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: 'bowling3d',
    accent: '#ff5a2a',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'BOWLING 3D',
    dpad: 'leftright',
    actions: [
      { id: 'charge', label: 'A', caption: '蓄力', hold: true, shape: 'round' },
      { id: 'throw', label: 'B', caption: '出手', hold: false, shape: 'round' }
    ],
    hudSlot: true,
    bottomText: 'BOWLING 3D CONSOLE'
  })

  const status = document.createElement('div')
  status.className = 'bowling-status'
  status.textContent = 'AIM 0.0 · SPIN 0.0'
  shell.screen.insertBefore(status, shell.stage)

  const power = document.createElement('div')
  power.className = 'bowling-power'
  power.innerHTML = '<span>POWER</span><div class="bowling-power-track"><i class="bowling-power-fill"></i></div>'
  shell.screen.insertBefore(power, shell.stage)
  return shell
}