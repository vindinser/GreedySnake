import { createConsole } from '../../ui/console'

export default function mountNeonSnakeConsole(container: HTMLElement) {
  const shell = createConsole(container, {
    gameId: 'neon-snake',
    accent: '#b6ff3d',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'NEON SNAKE 3D',
    dpad: 'cross',
    actions: [{ id: 'boost', label: 'A', caption: '加速', hold: true, shape: 'round' }],
    hudSlot: true,
    bottomText: 'NEON SNAKE CONSOLE'
  })

  const boostBar = document.createElement('div')
  boostBar.className = 'ns-boost'
  boostBar.innerHTML = '<span>BOOST</span><div class="ns-boost-track"><i class="ns-boost-fill"></i></div>'
  shell.screen.insertBefore(boostBar, shell.stage)
  return shell
}
