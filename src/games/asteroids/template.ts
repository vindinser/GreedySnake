import { createConsole } from '../../ui/console'

export default function mountAsteroidsConsole(container: HTMLElement) {
  return createConsole(container, {
    gameId: 'asteroids',
    accent: '#35e0d0',
    shellDefault: 'hybrid',
    bodyDefault: 'auto',
    screenLabel: 'ASTEROIDS 3D',
    dpad: 'leftright',
    actions: [
      { id: 'thrust', label: '▲', caption: '推进', hold: true, shape: 'pill' },
      { id: 'fire', label: 'A', caption: '开火', hold: true, shape: 'round' }
    ],
    hudSlot: true,
    bottomText: 'ASTEROIDS CONSOLE'
  })
}
