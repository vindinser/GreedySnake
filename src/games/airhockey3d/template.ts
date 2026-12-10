import { createConsole } from '../../ui/console'

export default function mountAirHockeyConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: 'airhockey3d',
    accent: '#2f6bff',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'AIR HOCKEY 3D',
    dpad: 'cross',
    actions: [{ id: 'view', label: 'B', caption: '视角', hold: false, shape: 'round' }],
    hudSlot: true,
    bottomText: 'AIR HOCKEY 3D CONSOLE'
  })

  const hint = document.createElement('div')
  hint.className = 'hockey-hint'
  hint.textContent = '双人同屏：上/下半场各拖一个挡板 · 键盘 WASD / 方向键各控一边 · B 换视角'
  shell.screen.insertBefore(hint, shell.stage)
  return shell
}