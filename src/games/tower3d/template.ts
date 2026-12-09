import { createConsole } from '../../ui/console'

export default function mountTowerConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: 'tower3d',
    accent: '#ffb703',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'TOWER 3D',
    dpad: 'none',
    actions: [
      { id: 'drop', label: 'A', caption: '落块', hold: false, shape: 'round' },
      { id: 'view', label: 'B', caption: '视角', hold: false, shape: 'round' }
    ],
    hudSlot: true,
    bottomText: 'TOWER 3D CONSOLE'
  })

  const hint = document.createElement('div')
  hint.className = 'tower-hint'
  hint.textContent = 'A 落块 · B 换视角 · 点画面也可落块'
  shell.screen.insertBefore(hint, shell.stage)
  return shell
}