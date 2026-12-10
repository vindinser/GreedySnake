import AirHockey3D from './AirHockey3D'
import type { ThreeKit } from '../three-kit'
import mountConsole from './template'

export async function createAirHockey3D(container: HTMLElement): Promise<AirHockey3D> {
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
  return new AirHockey3D(container, kit)
}