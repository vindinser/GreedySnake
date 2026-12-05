import NeonSnake from './NeonSnake'
import type { ThreeKit } from '../three-kit'
import mountConsole from './template'

// three.js 按需加载：与小行星共用同一个 three-kit 动态入口，
// webpack 只会产出一个 "three" chunk，不会因为两个 3D 游戏各打一份
export async function createNeonSnake(container: HTMLElement): Promise<NeonSnake> {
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
  return new NeonSnake(container, kit);
}