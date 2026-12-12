import Invaders3D from './Invaders3D'
import type { ThreeKit } from '../three-kit'
import mountConsole from './template'

export async function createInvaders3D(container: HTMLElement): Promise<Invaders3D> {
  const kitSource = await import(/* webpackChunkName: "three" */ '../three-kit')
  const kit: ThreeKit = {
    THREE: kitSource.THREE,
    EffectComposer: kitSource.EffectComposer,
    RenderPass: kitSource.RenderPass,
    UnrealBloomPass: kitSource.UnrealBloomPass,
    OutputPass: kitSource.OutputPass,
    createStage: kitSource.createStage
  }
  mountConsole(container)
  return new Invaders3D(container, kit)
}