import { createConsole } from '../../ui/console'

export default function mountRubikConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: 'rubik',
    accent: '#00d4ff',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'RUBIK 3D',
    dpad: 'none',
    center: ['select'],
    actions: [
      { id: 'cw', label: 'A', caption: '顺时针', hold: false, shape: 'round' },
      { id: 'ccw', label: 'B', caption: '逆时针', hold: false, shape: 'round' }
    ],
    hudSlot: true,
    bottomText: 'RUBIK CONSOLE'
  })

  const hint = document.createElement('div')
  hint.className = 'rubik-hint'
  hint.textContent = '点贴纸选面 · A/B 转层 · SELECT 打乱'
  shell.screen.insertBefore(hint, shell.stage)
  return shell
}