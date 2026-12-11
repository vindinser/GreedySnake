import { createConsole } from '../../ui/console'

export default function mountMazeBallConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: 'mazeball',
    accent: '#00d084',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'MAZE BALL 3D',
    dpad: 'cross',
    actions: [
      { id: 'reset', label: 'A', caption: '重开本关', hold: false, shape: 'round' },
      { id: 'view', label: 'B', caption: '视角', hold: false, shape: 'round' }
    ],
    hudSlot: true,
    bottomText: 'MAZE BALL 3D CONSOLE'
  })

  const hint = document.createElement('div')
  hint.className = 'maze-hint'
  hint.textContent = '方向键倾斜迷宫 · A 重开本关 · B 换视角'
  shell.screen.insertBefore(hint, shell.stage)
  return shell
}