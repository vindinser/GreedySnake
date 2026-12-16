
import Pool3D from "./Pool3D"
import type { ThreeKit } from "../three-kit"
import mountConsole from "./template"

export async function createPool3D(container: HTMLElement): Promise<Pool3D> {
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
  return new Pool3D(container, kit)
}
