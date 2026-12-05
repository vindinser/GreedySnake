// three.js 的唯一入口：所有 3D 游戏共用这一份。
//
// 不要在别处对 'three' 或 three/examples 分别做 import()：
// splitChunks 关闭了默认的 vendor 合并，多个动态入口共用的模块
// 会被复制进每一个 chunk —— three 有 765 KB，复制两份就是灾难。
// 两个 3D 游戏都对同一个模块做 import()，webpack 只会产出一个 chunk。
export * as THREE from 'three'
export { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
export { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
export { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
export { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
export { createStage } from './3d-stage'
export type { Stage, StageOptions } from './3d-stage'

// 3D 游戏控制器接收的一整套依赖
export interface ThreeKit {
  THREE: typeof import('three');
  EffectComposer: typeof import('three/examples/jsm/postprocessing/EffectComposer.js').EffectComposer;
  RenderPass: typeof import('three/examples/jsm/postprocessing/RenderPass.js').RenderPass;
  UnrealBloomPass: typeof import('three/examples/jsm/postprocessing/UnrealBloomPass.js').UnrealBloomPass;
  OutputPass: typeof import('three/examples/jsm/postprocessing/OutputPass.js').OutputPass;
  createStage: typeof import('./3d-stage').createStage;
}