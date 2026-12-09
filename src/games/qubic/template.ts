import { createConsole } from '../../ui/console'

export default function mountQubicConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: 'qubic',
    accent: '#e839ff',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'QUBIC 3D',
    dpad: 'cross',
    actions: [
      { id: 'place', label: 'A', caption: '落子', hold: false, shape: 'round' },
      { id: 'undo', label: 'B', caption: '悔棋', hold: false, shape: 'round' }
    ],
    center: ['select'],
    hudSlot: true,
    bottomText: 'QUBIC 3D CONSOLE'
  })

  const hint = document.createElement('div')
  hint.className = 'qubic-hint'
  hint.textContent = '点空格落子 · 拖动转视角 · ↑↓换层 · A 落子 · B 悔棋 · SELECT 新局'
  shell.screen.insertBefore(hint, shell.stage)
  return shell
}