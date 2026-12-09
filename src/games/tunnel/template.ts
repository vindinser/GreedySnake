import { createConsole } from '../../ui/console'

export default function mountTunnelConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: 'tunnel',
    accent: '#ff3f8e',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'TUNNEL 3D',
    dpad: 'cross',
    actions: [
      { id: 'dash', label: 'A', caption: '冲刺', hold: false, shape: 'round' },
      { id: 'boost', label: 'B', caption: '加速', hold: true, shape: 'round' }
    ],
    hudSlot: true,
    bottomText: 'TUNNEL 3D CONSOLE'
  })

  const hint = document.createElement('div')
  hint.className = 'tunnel-hint'
  hint.textContent = '方向键在管道内移动 · A 冲刺 · 按住 B 加速'
  shell.screen.insertBefore(hint, shell.stage)

  const dash = document.createElement('div')
  dash.className = 'tunnel-dash'
  dash.innerHTML = '<span>DASH</span><div class="tunnel-dash-track"><i class="tunnel-dash-fill"></i></div>'
  shell.screen.insertBefore(dash, shell.stage)
  return shell
}