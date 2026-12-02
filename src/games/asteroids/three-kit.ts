// three.js 的唯一入口：所有 three 相关依赖都从这里静态引入，
// 再由 runtime.ts 通过一次动态 import() 整体拉取。
//
// 不要在别处对 'three' 或 three/examples 分别做 import()：
// splitChunks 关闭了默认的 vendor 合并，多个动态入口共用的模块
// 会被复制进每一个 chunk —— three 有 600 KB，复制五份是灾难。
export * as THREE from 'three'
export { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
export { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
export { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
export { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'