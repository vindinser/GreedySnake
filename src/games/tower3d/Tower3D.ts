import { GameLoop } from '../../core/loop'
import { InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createButton, createHud, createOverlay, Hud, Overlay } from '../../ui'
import type { Stage, ThreeKit } from '../three-kit'
import {
  BASE_WIDTH,
  BLOCK_DEPTH,
  BLOCK_HEIGHT,
  nextActiveX,
  oscillationSpeed,
  resolveDrop,
  scoreFor
} from './logic'

const BEST_KEY = 'tower3d.best'
const MAX_BLOCKS = 128
const COLORS = [0xffcf56, 0xffb703, 0xfb8500, 0xff9e2c]

interface TowerBlock {
  x: number
  width: number
}

const VIEW_ANGLES = [0, -0.5, 0.5]

export default class Tower3D {
  private kit: ThreeKit
  private root: HTMLElement
  private canvas!: HTMLCanvasElement
  private hud!: Hud
  private overlay!: Overlay
  private loop: GameLoop
  private input!: InputManager
  private stage!: Stage

  private scene!: InstanceType<ThreeKit['THREE']['Scene']>
  private camera!: InstanceType<ThreeKit['THREE']['PerspectiveCamera']>
  private blockMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private activeMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private cableMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private beamMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private ringMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private dummy!: InstanceType<ThreeKit['THREE']['Object3D']>
  private colorScratch!: InstanceType<ThreeKit['THREE']['Color']>
  private cameraTarget!: InstanceType<ThreeKit['THREE']['Vector3']>
  private cameraPosition!: InstanceType<ThreeKit['THREE']['Vector3']>

  private blocks: TowerBlock[] = []
  private active: TowerBlock = { x: 0, width: BASE_WIDTH }
  private oscillationTime = 0
  private score = 0
  private best = 0
  private combo = 0
  private phase: 'aim' | 'falling' | 'over' = 'aim'
  private fallTime = 0
  private resultShown = false
  private ringTime = 0
  private viewIndex = 0
  private viewAngle = 0

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.canvas = container.querySelector<HTMLCanvasElement>('#canvas')!
    this.best = storage.get<number>(BEST_KEY, 0)

    this.hud = createHud([
      { label: 'SCORE', value: 0 },
      { label: 'HEIGHT', value: 1 },
      { label: 'BEST', value: this.best },
      { label: 'COMBO', value: 0 }
    ])
    const hudSlot = container.querySelector('#hudSlot')!
    hudSlot.innerHTML = ''
    hudSlot.appendChild(this.hud.el)

    this.overlay = createOverlay({ html: '<div class="tower-over"></div>' })
    container.querySelector('.cn-stage')!.appendChild(this.overlay.el)

    this.setupThree()
    this.setupInput()
    this.loop = new GameLoop({ update: dt => this.update(dt), render: () => this.render() })
    this.reset()
    this.loop.start()
  }

  private setupThree() {
    const { THREE } = this.kit
    const stageElement = this.root.querySelector<HTMLElement>('.cn-stage')!
    this.stage = this.kit.createStage(THREE, this.kit, {
      canvas: this.canvas,
      observe: stageElement,
      clear: 0x1a1206,
      fov: 45,
      near: 0.1,
      far: 200,
      bloom: { strength: 0.45, radius: 0.4, threshold: 0.6 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera
    this.camera.position.set(0, 8, 16)
    this.camera.lookAt(0, 3, 0)
    this.cameraTarget = new THREE.Vector3(0, 3, 0)
    this.cameraPosition = new THREE.Vector3(0, 8, 16)

    this.scene.add(new THREE.AmbientLight(0xffe6b0, 0.95))
    const key = new THREE.DirectionalLight(0xffffff, 1.2)
    key.position.set(6, 12, 8)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0xff8a3d, 0.55)
    rim.position.set(-8, 4, -6)
    this.scene.add(rim)

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x2a1c0d, roughness: 0.8, metalness: 0.1 })
    const base = new THREE.Mesh(new THREE.BoxGeometry(7, 0.6, BLOCK_DEPTH + 1.6), baseMat)
    base.position.set(0, -0.3, 0)
    this.scene.add(base)

    const blockGeo = new THREE.BoxGeometry(1, 1, 1)
    const blockMat = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.1 })
    this.blockMesh = new THREE.InstancedMesh(blockGeo, blockMat, MAX_BLOCKS)
    this.blockMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.blockMesh.frustumCulled = false
    this.scene.add(this.blockMesh)

    const activeMat = new THREE.MeshStandardMaterial({
      color: 0xffe066, emissive: 0x7a4a00, emissiveIntensity: 0.9, roughness: 0.3
    })
    this.activeMesh = new THREE.Mesh(blockGeo, activeMat)
    this.scene.add(this.activeMesh)

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.6, metalness: 0.5 })
    this.cableMesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.06), metalMat)
    this.scene.add(this.cableMesh)
    this.beamMesh = new THREE.Mesh(new THREE.BoxGeometry(11, 0.16, 0.3), metalMat)
    this.scene.add(this.beamMesh)

    const ringGeo = new THREE.RingGeometry(0.8, 1, 32)
    ringGeo.rotateX(-Math.PI / 2)
    this.ringMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xffd93d, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
    )
    this.ringMesh.visible = false
    this.scene.add(this.ringMesh)

    this.dummy = new THREE.Object3D()
    this.colorScratch = new THREE.Color()
  }

  private setupInput() {
    this.input = new InputManager(document)
    this.input.onKey(' ', () => this.drop())
    this.input.onKey('Enter', () => {
      if (this.phase === 'over') this.reset()
      else this.drop()
    })
    this.input.onKey('KeyV', () => this.toggleView())

    this.root.querySelector<HTMLElement>('.cn-key[data-hold="drop"]')
      ?.addEventListener('click', () => this.drop())
    this.root.querySelector<HTMLElement>('.cn-key[data-hold="view"]')
      ?.addEventListener('click', () => this.toggleView())

    this.canvas.addEventListener('pointerdown', this.onPointerDown)
  }

  private onPointerDown = (event: PointerEvent) => {
    event.preventDefault()
    this.drop()
  }

  private reset() {
    this.blocks = [{ x: 0, width: BASE_WIDTH }]
    this.active = { x: 0, width: BASE_WIDTH }
    this.oscillationTime = 0
    this.score = 0
    this.combo = 0
    this.phase = 'aim'
    this.fallTime = 0
    this.resultShown = false
    this.ringTime = 0
    this.viewIndex = 0
    this.viewAngle = 0
    this.activeMesh.visible = true
    this.activeMesh.rotation.set(0, 0, 0)
    this.cableMesh.visible = true
    this.beamMesh.visible = true
    this.ringMesh.visible = false
    this.overlay.hide()
    this.updateBlockMesh()
    this.updateActiveMesh()
    this.updateHud()
  }

  private drop() {
    if (this.phase !== 'aim') return
    const top = this.blocks[this.blocks.length - 1]
    const result = resolveDrop(this.active.x, this.active.width, top.x, top.width)

    if (result.miss) {
      this.phase = 'falling'
      this.fallTime = 0
      this.resultShown = false
      this.cableMesh.visible = false
      this.beamMesh.visible = false
      audio.play('lose')
      return
    }

    this.score += scoreFor(result.perfect, this.combo)
    this.combo = result.perfect ? this.combo + 1 : 0
    this.blocks.push({ x: result.keptX, width: result.keptWidth })
    if (this.blocks.length > this.best) {
      this.best = this.blocks.length
      storage.set(BEST_KEY, this.best)
    }
    this.active = { x: 0, width: result.keptWidth }
    this.oscillationTime = 0
    this.ringMesh.position.set(result.keptX, (this.blocks.length - 1) * BLOCK_HEIGHT + BLOCK_HEIGHT / 2 + 0.01, 0)
    this.ringMesh.scale.setScalar(1)
    ;(this.ringMesh.material as InstanceType<ThreeKit['THREE']['MeshBasicMaterial']>).opacity = 0.85
    this.ringMesh.visible = true
    this.ringTime = 0.45
    audio.play(result.perfect ? 'coin' : 'place')
    this.updateBlockMesh()
    this.updateActiveMesh()
    this.updateHud()
  }

  private toggleView() {
    this.viewIndex = (this.viewIndex + 1) % VIEW_ANGLES.length
    this.viewAngle = VIEW_ANGLES[this.viewIndex]
    audio.play('click')
  }

  private update(dt: number) {
    if (this.phase === 'aim') {
      this.oscillationTime += dt
      this.active.x = nextActiveX(this.oscillationTime, oscillationSpeed(this.blocks.length))
      this.updateActiveMesh()
    } else if (this.phase === 'falling') {
      this.fallTime += dt
      this.activeMesh.position.y -= 10 * this.fallTime * dt
      this.activeMesh.rotation.z += dt * 2.2
      if (this.fallTime > 0.6 && !this.resultShown) {
        this.resultShown = true
        this.phase = 'over'
        this.showResult()
      }
    }

    if (this.ringTime > 0) {
      this.ringTime = Math.max(0, this.ringTime - dt)
      const t = 1 - this.ringTime / 0.45
      this.ringMesh.scale.setScalar(1 + t * 2.2)
      ;(this.ringMesh.material as InstanceType<ThreeKit['THREE']['MeshBasicMaterial']>).opacity = (1 - t) * 0.85
      if (this.ringTime <= 0) this.ringMesh.visible = false
    }

    const focusY = Math.max(3, this.blocks.length * BLOCK_HEIGHT - 2.5)
    this.cameraPosition.set(Math.sin(this.viewAngle) * 16, focusY + 5, Math.cos(this.viewAngle) * 16)
    this.camera.position.lerp(this.cameraPosition, 1 - Math.exp(-dt * 3))
    this.cameraTarget.set(0, focusY, 0)
    this.camera.lookAt(this.cameraTarget)
  }

  private updateBlockMesh() {
    for (let i = 0; i < this.blocks.length && i < MAX_BLOCKS; i++) {
      const block = this.blocks[i]
      this.dummy.position.set(block.x, i * BLOCK_HEIGHT + BLOCK_HEIGHT / 2, 0)
      this.dummy.scale.set(block.width, BLOCK_HEIGHT, BLOCK_DEPTH)
      this.dummy.updateMatrix()
      this.blockMesh.setMatrixAt(i, this.dummy.matrix)
      this.colorScratch.setHex(COLORS[i % COLORS.length])
      this.blockMesh.setColorAt(i, this.colorScratch)
    }
    this.blockMesh.count = Math.min(this.blocks.length, MAX_BLOCKS)
    this.blockMesh.instanceMatrix.needsUpdate = true
    if (this.blockMesh.instanceColor) this.blockMesh.instanceColor.needsUpdate = true
  }

  private updateActiveMesh() {
    const y = this.blocks.length * BLOCK_HEIGHT + BLOCK_HEIGHT / 2
    this.activeMesh.position.set(this.active.x, y, 0)
    this.activeMesh.scale.set(this.active.width, BLOCK_HEIGHT, BLOCK_DEPTH)
    const topY = y + BLOCK_HEIGHT / 2
    this.cableMesh.position.set(this.active.x, topY + 1.4, 0)
    this.cableMesh.scale.set(1, 2.8, 1)
    this.beamMesh.position.set(0, topY + 2.8, 0)
  }

  private updateHud() {
    this.hud.setScore([this.score, this.blocks.length, this.best, this.combo])
  }

  private showResult() {
    const box = this.overlay.el.querySelector('.tower-over')!
    box.innerHTML = ''
    const title = document.createElement('div')
    title.className = 'tower-over-title'
    title.textContent = 'GAME OVER'
    const desc = document.createElement('div')
    desc.className = 'tower-over-desc'
    desc.textContent = `HEIGHT ${this.blocks.length} · SCORE ${this.score}`
    box.appendChild(title)
    box.appendChild(desc)
    box.appendChild(createButton({
      label: '再来一局',
      onClick: () => {
        audio.play('click')
        this.reset()
      }
    }))
    this.overlay.show()
  }

  private render() {
    this.stage.render()
  }

  destroy() {
    this.loop.stop()
    this.input.destroy()
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.stage.dispose()
  }
}