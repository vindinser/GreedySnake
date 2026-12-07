import { GameLoop } from '../../core/loop'
import { InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createButton, createHud, createOverlay, Hud, Overlay } from '../../ui'
import type { Stage, ThreeKit } from '../three-kit'
import {
  FACE_COLORS,
  Face,
  Move,
  SOLVED_STATE,
  applyMove,
  isSolved,
  moveConfig,
  scramble
} from './logic'

const BEST_KEY = 'rubik.best'
const CUBIE_SIZE = 0.98
const SPACING = 1.04
const MOVE_DURATION = 0.22
const SCRAMBLE_LENGTH = 20

interface Vec3 {
  x: number
  y: number
  z: number
}

interface CubieData {
  home: Vec3
  pos: Vec3
}

interface LayerAnimation {
  pivot: InstanceType<ThreeKit['THREE']['Group']>
  cubies: InstanceType<ThreeKit['THREE']['Mesh']>[]
  axis: 'x' | 'y' | 'z'
  targetAngle: number
  elapsed: number
  duration: number
  move: Move
}

function isCubieData(value: unknown): value is CubieData {
  return !!value && typeof value === 'object' && 'home' in value && 'pos' in value
}

export default class Rubik {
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
  private cubeGroup!: InstanceType<ThreeKit['THREE']['Group']>
  private cubies: InstanceType<ThreeKit['THREE']['Mesh']>[] = []
  private material!: InstanceType<ThreeKit['THREE']['MeshStandardMaterial']>
  private raycaster!: InstanceType<ThreeKit['THREE']['Raycaster']>
  private pointerNdc!: InstanceType<ThreeKit['THREE']['Vector2']>

  private state: number[] = SOLVED_STATE.slice()
  private moves = 0
  private best = 0
  private elapsed = 0
  private timerRunning = false
  private solved = false
  private selectedFace: Face = 'F'
  private animation: LayerAnimation | null = null

  private pointerDown = false
  private dragging = false
  private lastX = 0
  private lastY = 0
  private startX = 0
  private startY = 0

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.canvas = container.querySelector<HTMLCanvasElement>('#canvas')!
    this.best = storage.get<number>(BEST_KEY, 0)

    this.hud = createHud([
      { label: 'MOVES', value: 0 },
      { label: 'BEST', value: this.best },
      { label: 'TIME', value: '0.0s' },
      { label: 'FACE', value: 'F' }
    ])
    const hudSlot = container.querySelector('#hudSlot')!
    hudSlot.innerHTML = ''
    hudSlot.appendChild(this.hud.el)

    this.overlay = createOverlay({ html: '<div class="rubik-over"></div>' })
    container.querySelector('.cn-stage')!.appendChild(this.overlay.el)

    this.setupThree()
    this.setupInput()
    this.loop = new GameLoop({ update: dt => this.update(dt), render: () => this.render() })
    this.newScramble()
    this.loop.start()
  }

  private setupThree() {
    const { THREE } = this.kit
    const stageElement = this.root.querySelector<HTMLElement>('.cn-stage')!
    this.stage = this.kit.createStage(THREE, this.kit, {
      canvas: this.canvas,
      observe: stageElement,
      clear: 0x080b16,
      fov: 40,
      near: 0.1,
      far: 100,
      bloom: { strength: 0.45, radius: 0.4, threshold: 0.8 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera
    this.stage.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.stage.renderer.toneMappingExposure = 0.95
    this.camera.position.set(5.2, 5.2, 7.4)
    this.camera.lookAt(0, 0, 0)

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.85))
    const key = new THREE.DirectionalLight(0xffffff, 1.25)
    key.position.set(6, 10, 8)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0x4dabf7, 0.5)
    rim.position.set(-8, -6, -8)
    this.scene.add(rim)

    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.06
    })

    this.cubeGroup = new THREE.Group()
    this.scene.add(this.cubeGroup)

    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          if (x === 0 && y === 0 && z === 0) continue
          const geometry = this.createCubieGeometry(x, y, z)
          const cubie = new THREE.Mesh(geometry, this.material)
          cubie.position.set(x * SPACING, y * SPACING, z * SPACING)
          const data: CubieData = {
            home: { x, y, z },
            pos: { x, y, z }
          }
          cubie.userData = data
          this.cubies.push(cubie)
          this.cubeGroup.add(cubie)
        }
      }
    }

    this.raycaster = new THREE.Raycaster()
    this.pointerNdc = new THREE.Vector2()
  }

  private createCubieGeometry(x: number, y: number, z: number) {
    const { THREE } = this.kit
    const geometry = new THREE.BoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE)
    const normal = geometry.getAttribute('normal')
    const colors = new Float32Array(normal.count * 3)
    const inner = { r: 0x10 / 255, g: 0x14 / 255, b: 0x1c / 255 }

    const faceColor = (nx: number, ny: number, nz: number) => {
      if (nx === 1 && x === 1) return FACE_COLORS.R
      if (nx === -1 && x === -1) return FACE_COLORS.L
      if (ny === 1 && y === 1) return FACE_COLORS.U
      if (ny === -1 && y === -1) return FACE_COLORS.D
      if (nz === 1 && z === 1) return FACE_COLORS.F
      if (nz === -1 && z === -1) return FACE_COLORS.B
      return -1
    }

    const palette = [0xe8eef7, 0xe63946, 0x2fb56b, 0xf2c94c, 0xf2994a, 0x3d8bfd]

    for (let i = 0; i < normal.count; i++) {
      const nx = Math.round(normal.getX(i))
      const ny = Math.round(normal.getY(i))
      const nz = Math.round(normal.getZ(i))
      const colorIndex = faceColor(nx, ny, nz)
      let r = inner.r
      let g = inner.g
      let b = inner.b
      if (colorIndex >= 0) {
        const hex = palette[colorIndex]
        r = ((hex >> 16) & 255) / 255
        g = ((hex >> 8) & 255) / 255
        b = (hex & 255) / 255
      }
      colors[i * 3] = r
      colors[i * 3 + 1] = g
      colors[i * 3 + 2] = b
    }

    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return geometry
  }

  private setupInput() {
    this.input = new InputManager(document)
    const bindFace = (code: string, face: Face) => {
      this.input.onKey(code, event => this.turnFace(face, event.shiftKey))
    }
    bindFace('KeyU', 'U')
    bindFace('KeyR', 'R')
    bindFace('KeyF', 'F')
    bindFace('KeyD', 'D')
    bindFace('KeyL', 'L')
    bindFace('KeyB', 'B')
    this.input.onKey('Enter', () => {
      if (this.solved) this.newScramble()
    })

    const cw = this.root.querySelector<HTMLElement>('.cn-key[data-hold="cw"]')
    const ccw = this.root.querySelector<HTMLElement>('.cn-key[data-hold="ccw"]')
    const select = this.root.querySelector<HTMLElement>('.cn-key[data-action="select"]')
    cw?.addEventListener('click', () => this.turnFace(this.selectedFace, false))
    ccw?.addEventListener('click', () => this.turnFace(this.selectedFace, true))
    select?.addEventListener('click', () => this.newScramble())

    this.canvas.addEventListener('pointerdown', this.onPointerDown)
    this.canvas.addEventListener('pointermove', this.onPointerMove)
    this.canvas.addEventListener('pointerup', this.onPointerUp)
    this.canvas.addEventListener('pointercancel', this.onPointerUp)
  }

  private onPointerDown = (event: PointerEvent) => {
    event.preventDefault()
    this.pointerDown = true
    this.dragging = false
    this.startX = event.clientX
    this.startY = event.clientY
    this.lastX = event.clientX
    this.lastY = event.clientY
    if (this.canvas.setPointerCapture) {
      try { this.canvas.setPointerCapture(event.pointerId) } catch (err) { /* 某些环境不支持 */ }
    }
  }

  private onPointerMove = (event: PointerEvent) => {
    if (!this.pointerDown) return
    const dx = event.clientX - this.lastX
    const dy = event.clientY - this.lastY
    const totalX = event.clientX - this.startX
    const totalY = event.clientY - this.startY
    if (Math.abs(totalX) > 6 || Math.abs(totalY) > 6) this.dragging = true
    if (!this.dragging) return
    this.cubeGroup.rotation.y += dx * 0.008
    this.cubeGroup.rotation.x = Math.max(-1.3, Math.min(1.3, this.cubeGroup.rotation.x + dy * 0.008))
    this.lastX = event.clientX
    this.lastY = event.clientY
  }

  private onPointerUp = (event: PointerEvent) => {
    if (!this.pointerDown) return
    this.pointerDown = false
    if (!this.dragging) this.pickFace(event)
    this.dragging = false
  }

  private pickFace(event: PointerEvent) {
    const { THREE } = this.kit
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    this.pointerNdc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    )
    this.raycaster.setFromCamera(this.pointerNdc, this.camera)
    const hits = this.raycaster.intersectObjects(this.cubies, false)
    const hit = hits[0]
    if (!hit || !hit.face) return
    const normal = hit.face.normal.clone()
    normal.applyQuaternion((hit.object as InstanceType<ThreeKit['THREE']['Mesh']>).quaternion)
    const ax = Math.abs(normal.x)
    const ay = Math.abs(normal.y)
    const az = Math.abs(normal.z)
    let face: Face
    if (ax >= ay && ax >= az) face = normal.x > 0 ? 'R' : 'L'
    else if (ay >= ax && ay >= az) face = normal.y > 0 ? 'U' : 'D'
    else face = normal.z > 0 ? 'F' : 'B'
    this.selectedFace = face
    this.updateHud()
    this.turnFace(face, false)
    this.scene.updateMatrixWorld()
  }

  private turnFace(face: Face, prime: boolean) {
    if (this.animation || this.solved) return
    const move = (prime ? `${face}'` : face) as Move
    const config = moveConfig(move)
    const axisIndex = config.axis === 'x' ? 'x' : config.axis === 'y' ? 'y' : 'z'
    const cubies = this.cubies.filter(cubie => {
      const data = cubie.userData
      if (!isCubieData(data)) return false
      return Math.round(data.pos[axisIndex]) === config.layer
    })
    if (!cubies.length) return

    const pivot = new this.kit.THREE.Group()
    this.cubeGroup.add(pivot)
    for (const cubie of cubies) pivot.attach(cubie)
    this.animation = {
      pivot,
      cubies,
      axis: config.axis,
      targetAngle: config.angle,
      elapsed: 0,
      duration: MOVE_DURATION,
      move
    }
    audio.play('click')
  }

  private update(dt: number) {
    if (this.timerRunning && !this.solved) {
      this.elapsed += dt
      this.hud.setItem(2, this.elapsed.toFixed(1) + 's')
    }

    const animation = this.animation
    if (!animation) return
    animation.elapsed += dt
    const t = Math.min(1, animation.elapsed / animation.duration)
    const eased = t * t * (3 - 2 * t)
    animation.pivot.rotation[animation.axis] = animation.targetAngle * eased
    if (t >= 1) this.finishAnimation(animation)
  }

  private finishAnimation(animation: LayerAnimation) {
    const { THREE } = this.kit
    animation.pivot.rotation[animation.axis] = animation.targetAngle
    for (const cubie of animation.cubies) {
      this.cubeGroup.attach(cubie)
      cubie.position.x = Math.round(cubie.position.x / SPACING) * SPACING
      cubie.position.y = Math.round(cubie.position.y / SPACING) * SPACING
      cubie.position.z = Math.round(cubie.position.z / SPACING) * SPACING
      const data = cubie.userData
      if (isCubieData(data)) {
        data.pos = {
          x: Math.round(cubie.position.x / SPACING),
          y: Math.round(cubie.position.y / SPACING),
          z: Math.round(cubie.position.z / SPACING)
        }
      }
    }
    this.cubeGroup.remove(animation.pivot)
    this.animation = null

    this.state = applyMove(this.state, animation.move)
    this.moves++
    this.updateHud()

    if (isSolved(this.state)) {
      this.solved = true
      this.timerRunning = false
      audio.play('win')
      if (this.moves > 0 && (this.best === 0 || this.moves < this.best)) {
        this.best = this.moves
        storage.set(BEST_KEY, this.best)
      }
      this.updateHud()
      this.showResult()
    } else {
      audio.play('place')
    }
    this.scene.updateMatrixWorld()
  }

  private newScramble() {
    if (this.animation) return
    this.resetCubies()
    this.state = SOLVED_STATE.slice()
    this.moves = 0
    this.elapsed = 0
    this.timerRunning = true
    this.solved = false
    this.selectedFace = 'F'
    this.overlay.hide()
    this.cubeGroup.rotation.set(0, 0, 0)

    for (const move of scramble(SCRAMBLE_LENGTH, Math.random)) this.applyInstant(move)
    this.updateHud()
  }

  private resetCubies() {
    for (const cubie of this.cubies) {
      const data = cubie.userData
      if (!isCubieData(data)) continue
      cubie.position.set(data.home.x * SPACING, data.home.y * SPACING, data.home.z * SPACING)
      cubie.quaternion.set(0, 0, 0, 1)
      data.pos = { ...data.home }
    }
  }

  private applyInstant(move: Move) {
    const { THREE } = this.kit
    const config = moveConfig(move)
    const axisIndex = config.axis === 'x' ? 'x' : config.axis === 'y' ? 'y' : 'z'
    const axis = new THREE.Vector3(
      config.axis === 'x' ? 1 : 0,
      config.axis === 'y' ? 1 : 0,
      config.axis === 'z' ? 1 : 0
    )
    const quaternion = new THREE.Quaternion().setFromAxisAngle(axis, config.angle)

    for (const cubie of this.cubies) {
      const data = cubie.userData
      if (!isCubieData(data)) continue
      if (Math.round(data.pos[axisIndex]) !== config.layer) continue
      cubie.position.applyAxisAngle(axis, config.angle)
      cubie.position.x = Math.round(cubie.position.x / SPACING) * SPACING
      cubie.position.y = Math.round(cubie.position.y / SPACING) * SPACING
      cubie.position.z = Math.round(cubie.position.z / SPACING) * SPACING
      cubie.quaternion.premultiply(quaternion)
      data.pos = {
        x: Math.round(cubie.position.x / SPACING),
        y: Math.round(cubie.position.y / SPACING),
        z: Math.round(cubie.position.z / SPACING)
      }
    }
    this.state = applyMove(this.state, move)
  }

  private updateHud() {
    this.hud.setItem(0, this.moves)
    this.hud.setItem(1, this.best)
    this.hud.setItem(2, this.elapsed.toFixed(1) + 's')
    this.hud.setItem(3, this.selectedFace)
  }

  private showResult() {
    const box = this.overlay.el.querySelector('.rubik-over')!
    box.innerHTML = ''
    const title = document.createElement('div')
    title.className = 'rubik-over-title'
    title.textContent = 'SOLVED!'
    const desc = document.createElement('div')
    desc.className = 'rubik-over-desc'
    desc.textContent = `${this.moves} 步 · ${this.elapsed.toFixed(1)} 秒`
    box.appendChild(title)
    box.appendChild(desc)
    box.appendChild(createButton({
      label: '再来一局',
      onClick: () => {
        audio.play('click')
        this.newScramble()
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
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('pointercancel', this.onPointerUp)
    this.stage.dispose()
  }
}