import { createConsole } from '../../ui/console'

export default function mountTetrisConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: 'tetris3d',
    accent: '#6a7bff',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'TETRIS 3D',
    dpad: 'cross',
    actions: [
      { id: 'hard', label: 'A', caption: '硬降', hold: false, shape: 'round' },
      { id: 'view', label: 'B', caption: '视角', hold: false, shape: 'round' }
    ],
    hudSlot: true,
    bottomText: 'TETRIS 3D CONSOLE'
  })

  const hint = document.createElement('div')
  hint.className = 'tetris-hint'
  hint.textContent = '←→ 移动 · ↑ 旋转 · ↓ 软降 · A 硬降 · B 视角'
  shell.screen.insertBefore(hint, shell.stage)
  return shell
}