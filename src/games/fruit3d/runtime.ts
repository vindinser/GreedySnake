
import Fruit3D from "./Fruit3D"
import type { ThreeKit } from "../three-kit"
import mountConsole from "./template"

export async function createFruit3D(container: HTMLElement): Promise<Fruit3D> {
  const kitSource = await import(/* webpackChunkName: "three" */ "../three-kit")
  const kit: ThreeKit = {
    THREE: kitSource.THREE,
    EffectComposer: kitSource.EffectComposer,
    RenderPass: kitSource.RenderPass,
    UnrealBloomPass: kitSource.UnrealBloomPass,
    OutputPass: kitSource.OutputPass,
    createStage: kitSource.createStage
  }
  mountConsole(container)
  return new Fruit3D(container, kit)
}
