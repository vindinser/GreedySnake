import { createConsole } from '../../ui/console'

// 3D 赛车掌机外壳：方向键/滑动换道，A/B 加减速，START 重开
export default function mountRaceConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: 'race3d',
    accent: '#1565c0',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'RACE 3D',
    dpad: 'leftright',
    center: ['start'],
    actions: [
      { id: 'accel', label: 'A', caption: '加速', hold: true, shape: 'round' },
      { id: 'brake', label: 'B', caption: '减速', hold: true, shape: 'round' }
    ],
    hudSlot: true,
    bottomText: 'RACE 3D CONSOLE'
  })

  const hint = document.createElement('div')
  hint.className = 'race-hint'
  hint.textContent = '方向键 / 滑动换道 · 按住 A 加速 · 按住 B 减速'
  shell.screen.insertBefore(hint, shell.stage)
  return shell
}
