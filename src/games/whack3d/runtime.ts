
import Whack3D from "./Whack3D"
import type { ThreeKit } from "../three-kit"
import mountConsole from "./template"

export async function createWhack3D(container: HTMLElement): Promise<Whack3D> {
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
  return new Whack3D(container, kit)
}
