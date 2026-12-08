import Bowling3D from './Bowling3D'
import type { ThreeKit } from '../three-kit'
import mountConsole from './template'

export async function createBowling3D(container: HTMLElement): Promise<Bowling3D> {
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
  return new Bowling3D(container, kit)
}