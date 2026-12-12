import { createConsole } from '../../ui/console'

export default function mountInvadersConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: 'invaders3d',
    accent: '#ff3ea5',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'INVADERS 3D',
    dpad: 'leftright',
    actions: [
      { id: 'fire', label: 'A', caption: '开火', hold: true, shape: 'round' },
      { id: 'shield', label: 'B', caption: '护盾', hold: true, shape: 'round' }
    ],
    hudSlot: true,
    bottomText: 'INVADERS 3D CONSOLE'
  })

  const hint = document.createElement('div')
  hint.className = 'iv-hint'
  hint.textContent = '◀ ▶ 移动 · A 开火 · B 按住护盾'
  shell.screen.insertBefore(hint, shell.stage)

  const shieldBar = document.createElement('div')
  shieldBar.className = 'iv-shield'
  shieldBar.innerHTML = '<span>SHIELD</span><div class="iv-shield-track"><i class="iv-shield-fill"></i></div>'
  shell.screen.insertBefore(shieldBar, shell.stage)
  return shell
}