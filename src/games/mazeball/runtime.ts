import MazeBall from './MazeBall'
import type { ThreeKit } from '../three-kit'
import mountConsole from './template'

export async function createMazeBall(container: HTMLElement): Promise<MazeBall> {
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
  return new MazeBall(container, kit)
}