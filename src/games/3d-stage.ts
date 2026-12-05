import type { ThreeKit } from './three-kit'

export interface StageOptions {
  canvas: HTMLCanvasElement
  observe: HTMLElement
  clear?: number
  fov?: number
  near?: number
  far?: number
  bloom?: { strength: number; radius: number; threshold: number }
  onResize?: (width: number, height: number) => void
}

export interface Stage {
  renderer: InstanceType<ThreeKit['THREE']['WebGLRenderer']>
  scene: InstanceType<ThreeKit['THREE']['Scene']>
  camera: InstanceType<ThreeKit['THREE']['PerspectiveCamera']>
  composer: InstanceType<ThreeKit['EffectComposer']>
  resize(): void
  render(): void
  dispose(): void
}

// three.js 舞台脚手架：渲染器、相机、后处理、尺寸观察与 GPU 释放只写这一份。
// THREE 与后处理类由 three-kit 动态注入，保证引擎仍然只存在于一个 chunk。
export function createStage(
  THREE: ThreeKit['THREE'],
  kit: Pick<ThreeKit, 'EffectComposer' | 'RenderPass' | 'UnrealBloomPass' | 'OutputPass'>,
  options: StageOptions
): Stage {
  const { canvas, observe } = options
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(options.clear ?? 0x04060c, 1)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(options.fov ?? 50, 1, options.near ?? 1, options.far ?? 900)

  const composer = new kit.EffectComposer(renderer)
  composer.addPass(new kit.RenderPass(scene, camera))
  if (options.bloom) {
    composer.addPass(new kit.UnrealBloomPass(
      new THREE.Vector2(1, 1),
      options.bloom.strength,
      options.bloom.radius,
      options.bloom.threshold
    ))
  }
  composer.addPass(new kit.OutputPass())

  const resize = () => {
    const width = observe.clientWidth || canvas.clientWidth || 400
    const height = observe.clientHeight || Math.round(width * 0.62)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    composer.setSize(width, height)
    options.onResize?.(width, height)
  }

  let observer: ResizeObserver | null = null
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(resize)
    observer.observe(observe)
  } else {
    window.addEventListener('resize', resize)
  }
  resize()

  return {
    renderer,
    scene,
    camera,
    composer,
    resize,
    render() {
      composer.render()
    },
    dispose() {
      observer?.disconnect()
      window.removeEventListener('resize', resize)
      scene.traverse((object: any) => {
        if (object.geometry) object.geometry.dispose()
        const material = object.material
        if (Array.isArray(material)) {
          for (const item of material) if (item.dispose) item.dispose()
        } else if (material && material.dispose) {
          material.dispose()
        }
      })
      scene.clear()
      composer.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
