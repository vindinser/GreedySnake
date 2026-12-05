import Asteroids from './Asteroids'
import type { ThreeKit } from '../three-kit'
import mountConsole from './template'

// 第三方库按需加载：只有真正进入小行星时才会下载 three.js，
// 主包与其它游戏里不含这个库。整包只走这一次 import()，保证 three 只出现一份。
export async function createAsteroids(container: HTMLElement): Promise<Asteroids> {
  const kitSource = await import(/* webpackChunkName: "three" */ '../three-kit');
  const kit: ThreeKit = {
    THREE: kitSource.THREE,
    EffectComposer: kitSource.EffectComposer,
    RenderPass: kitSource.RenderPass,
    UnrealBloomPass: kitSource.UnrealBloomPass,
    OutputPass: kitSource.OutputPass,
    createStage: kitSource.createStage
  };
  mountConsole(container);
  return new Asteroids(container, kit);
}