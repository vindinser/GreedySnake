import { GameLoop } from '../../core/loop'
import { InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createButton, createHud, createOverlay, Hud, Overlay } from '../../ui'
import type { Stage, ThreeKit } from '../three-kit'
import {
  GOAL_HALF_W,
  MAX_PUCK_SPEED,
  PADDLE_RADIUS,
  TABLE_HALF_L,
  TABLE_HALF_W,
  applyFriction,
  capSpeed,
  clampPaddle,
  resolvePaddleHit,
  stepPuck,
  type Puck,
  type Side
} from './logic'

const BEST_KEY = 'airhockey3d.best'
const WIN_SCORE = 7
const PADDLE_KEY_SPEED = 9
const PADDLE_TOUCH_SPEED = 30
const PADDLE_START_Z = 4.4

interface PaddleState {
  x: number
  z: number
  targetX: number
  targetZ: number
}

function moveToward(current: number, target: number, maxStep: number): number {
  if (Math.abs(target - current) <= maxStep) return target
  return current + Math.sign(target - current) * maxStep
}

export default class AirHockey3D {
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
  private puckMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private bottomMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private topMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private cameraTarget!: InstanceType<ThreeKit['THREE']['Vector3']>
  private cameraPosition!: InstanceType<ThreeKit['THREE']['Vector3']>
  private raycaster!: InstanceType<ThreeKit['THREE']['Raycaster']>
  private pointerNdc!: InstanceType<ThreeKit['THREE']['Vector2']>
  private tablePlane!: InstanceType<ThreeKit['THREE']['Plane']>
  private pointerPoint!: InstanceType<ThreeKit['THREE']['Vector3']>

  private puck: Puck = { x: 0, z: 0, vx: 0, vz: 0 }
  private bottom: PaddleState = { x: 0, z: PADDLE_START_Z, targetX: 0, targetZ: PADDLE_START_Z }
  private top: PaddleState = { x: 0, z: -PADDLE_START_Z, targetX: 0, targetZ: -PADDLE_START_Z }
  private pointerSides = new Map<number, Side>()
  private keyBottomUp = false
  private keyBottomDown = false
  private keyBottomLeft = false
  private keyBottomRight = false
  private keyTopUp = false
  private keyTopDown = false
  private keyTopLeft = false
  private keyTopRight = false

  private bottomScore = 0
  private topScore = 0
  private rally = 0
  private bestRally = 0
  private over = false
  private viewIndex = 0

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.canvas = container.querySelector<HTMLCanvasElement>('#canvas')!
    this.bestRally = storage.get<number>(BEST_KEY, 0)

    this.hud = createHud([
      { label: 'P1', value: 0 },
      { label: 'P2', value: 0 },
      { label: 'RALLY', value: 0 },
      { label: 'BEST', value: this.bestRally }
    ])
    const hudSlot = container.querySelector('#hudSlot')!
    hudSlot.innerHTML = ''
    hudSlot.appendChild(this.hud.el)

    this.overlay = createOverlay({ html: '<div class="hockey-over"></div>' })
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
      clear: 0x06101c,
      fov: 48,
      near: 0.1,
      far: 100,
      bloom: { strength: 0.5, radius: 0.4, threshold: 0.55 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera
    this.camera.position.set(0, 14, 8)
    this.camera.lookAt(0, 0, 0)
    this.cameraTarget = new THREE.Vector3(0, 0, 0)
    this.cameraPosition = new THREE.Vector3(0, 14, 8)

    this.scene.add(new THREE.AmbientLight(0xbfd8ff, 0.95))
    const key = new THREE.DirectionalLight(0xffffff, 1.2)
    key.position.set(0, 16, 6)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0xff4fd8, 0.55)
    rim.position.set(-6, 6, -8)
    this.scene.add(rim)

    const tableMat = new THREE.MeshStandardMaterial({ color: 0x0e2340, roughness: 0.55, metalness: 0.25 })
    const table = new THREE.Mesh(new THREE.BoxGeometry(TABLE_HALF_W * 2 + 0.4, 0.3, TABLE_HALF_L * 2 + 0.4), tableMat)
    table.position.y = -0.15
    this.scene.add(table)

    const lineMat = new THREE.MeshBasicMaterial({ color: 0x4dd7ff })
    const centerLine = new THREE.Mesh(new THREE.BoxGeometry(TABLE_HALF_W * 2, 0.02, 0.06), lineMat)
    centerLine.position.set(0, 0.02, 0)
    this.scene.add(centerLine)
    const circleGeo = new THREE.RingGeometry(1.35, 1.43, 48)
    circleGeo.rotateX(-Math.PI / 2)
    const circle = new THREE.Mesh(circleGeo, lineMat)
    circle.position.set(0, 0.02, 0)
    this.scene.add(circle)

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1b3a63, roughness: 0.6, metalness: 0.3 })
    const sideWallGeo = new THREE.BoxGeometry(0.2, 0.4, TABLE_HALF_L * 2 + 0.4)
    const leftWall = new THREE.Mesh(sideWallGeo, wallMat)
    leftWall.position.set(-TABLE_HALF_W - 0.1, 0.2, 0)
    this.scene.add(leftWall)
    const rightWall = new THREE.Mesh(sideWallGeo, wallMat)
    rightWall.position.set(TABLE_HALF_W + 0.1, 0.2, 0)
    this.scene.add(rightWall)

    const endWallGeo = new THREE.BoxGeometry((TABLE_HALF_W - GOAL_HALF_W), 0.4, 0.2)
    const segmentOffset = (GOAL_HALF_W + TABLE_HALF_W) / 2
    for (const z of [-TABLE_HALF_L - 0.1, TABLE_HALF_L + 0.1]) {
      const left = new THREE.Mesh(endWallGeo, wallMat)
      left.position.set(-segmentOffset, 0.2, z)
      this.scene.add(left)
      const right = new THREE.Mesh(endWallGeo, wallMat)
      right.position.set(segmentOffset, 0.2, z)
      this.scene.add(right)
    }

    const goalBlue = new THREE.Mesh(
      new THREE.BoxGeometry(GOAL_HALF_W * 2, 0.5, 0.15),
      new THREE.MeshBasicMaterial({ color: 0x2f6bff })
    )
    goalBlue.position.set(0, 0.25, TABLE_HALF_L + 0.25)
    this.scene.add(goalBlue)
    const goalPink = new THREE.Mesh(
      new THREE.BoxGeometry(GOAL_HALF_W * 2, 0.5, 0.15),
      new THREE.MeshBasicMaterial({ color: 0xff4fd8 })
    )
    goalPink.position.set(0, 0.25, -TABLE_HALF_L - 0.25)
    this.scene.add(goalPink)

    const puckGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.2, 24)
    const puckMat = new THREE.MeshStandardMaterial({
      color: 0x0d0d12, emissive: 0x00e5ff, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.4
    })
    this.puckMesh = new THREE.Mesh(puckGeo, puckMat)
    this.puckMesh.position.set(0, 0.1, 0)
    this.scene.add(this.puckMesh)

    const paddleGeo = new THREE.CylinderGeometry(PADDLE_RADIUS, PADDLE_RADIUS, 0.25, 24)
    const bottomMat = new THREE.MeshStandardMaterial({
      color: 0x2f6bff, emissive: 0x123a99, emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.3
    })
    this.bottomMesh = new THREE.Mesh(paddleGeo, bottomMat)
    this.bottomMesh.position.set(0, 0.125, PADDLE_START_Z)
    this.scene.add(this.bottomMesh)

    const topMat = new THREE.MeshStandardMaterial({
      color: 0xff4fd8, emissive: 0x8a1370, emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.3
    })
    this.topMesh = new THREE.Mesh(paddleGeo, topMat)
    this.topMesh.position.set(0, 0.125, -PADDLE_START_Z)
    this.scene.add(this.topMesh)

    this.raycaster = new THREE.Raycaster()
    this.pointerNdc = new THREE.Vector2()
    this.tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    this.pointerPoint = new THREE.Vector3()
  }

  private setupInput() {
    this.input = new InputManager(document)
    this.input.onHold('KeyW', down => { this.keyBottomUp = down })
    this.input.onHold('KeyS', down => { this.keyBottomDown = down })
    this.input.onHold('KeyA', down => { this.keyBottomLeft = down })
    this.input.onHold('KeyD', down => { this.keyBottomRight = down })
    this.input.onHold('ArrowUp', down => { this.keyTopUp = down })
    this.input.onHold('ArrowDown', down => { this.keyTopDown = down })
    this.input.onHold('ArrowLeft', down => { this.keyTopLeft = down })
    this.input.onHold('ArrowRight', down => { this.keyTopRight = down })
    this.input.onKey('KeyV', () => this.toggleView())
    this.input.onKey('Enter', () => {
      if (this.over) this.reset()
    })

    const bindHold = (selector: string, onDown: () => void, onUp: () => void) => {
      const key = this.root.querySelector<HTMLElement>(selector)
      if (!key) return
      const press = (event: Event) => {
        event.preventDefault()
        key.classList.add('is-down')
        onDown()
      }
      const release = (event: Event) => {
        event.preventDefault()
        key.classList.remove('is-down')
        onUp()
      }
      key.addEventListener('pointerdown', press)
      key.addEventListener('pointerup', release)
      key.addEventListener('pointercancel', release)
      key.addEventListener('pointerleave', release)
    }

    bindHold('.cn-key[data-dir="up"]', () => { this.keyBottomUp = true }, () => { this.keyBottomUp = false })
    bindHold('.cn-key[data-dir="down"]', () => { this.keyBottomDown = true }, () => { this.keyBottomDown = false })
    bindHold('.cn-key[data-dir="left"]', () => { this.keyBottomLeft = true }, () => { this.keyBottomLeft = false })
    bindHold('.cn-key[data-dir="right"]', () => { this.keyBottomRight = true }, () => { this.keyBottomRight = false })
    this.root.querySelector<HTMLElement>('.cn-key[data-hold="view"]')
      ?.addEventListener('click', () => this.toggleView())

    this.canvas.addEventListener('pointerdown', this.onPointerDown)
    this.canvas.addEventListener('pointermove', this.onPointerMove)
    this.canvas.addEventListener('pointerup', this.onPointerUp)
    this.canvas.addEventListener('pointercancel', this.onPointerUp)
  }

  private onPointerDown = (event: PointerEvent) => {
    event.preventDefault()
    const rect = this.canvas.getBoundingClientRect()
    const side: Side = event.clientY < rect.top + rect.height / 2 ? 'top' : 'bottom'
    this.pointerSides.set(event.pointerId, side)
    if (this.canvas.setPointerCapture) {
      try { this.canvas.setPointerCapture(event.pointerId) } catch (err) { /* 某些环境不支持 */ }
    }
    this.updatePointerTarget(event)
  }

  private onPointerMove = (event: PointerEvent) => {
    if (!this.pointerSides.has(event.pointerId)) return
    this.updatePointerTarget(event)
  }

  private onPointerUp = (event: PointerEvent) => {
    this.pointerSides.delete(event.pointerId)
  }

  private updatePointerTarget(event: PointerEvent) {
    const side = this.pointerSides.get(event.pointerId)
    if (!side) return
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    this.pointerNdc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    )
    this.raycaster.setFromCamera(this.pointerNdc, this.camera)
    const hit = this.raycaster.ray.intersectPlane(this.tablePlane, this.pointerPoint)
    if (!hit) return
    const clamped = clampPaddle(hit.x, hit.z, side)
    const paddle = side === 'top' ? this.top : this.bottom
    paddle.targetX = clamped.x
    paddle.targetZ = clamped.z
  }

  private reset() {
    this.puck = { x: 0, z: 0, vx: 0, vz: 0 }
    this.bottom = { x: 0, z: PADDLE_START_Z, targetX: 0, targetZ: PADDLE_START_Z }
    this.top = { x: 0, z: -PADDLE_START_Z, targetX: 0, targetZ: -PADDLE_START_Z }
    this.pointerSides.clear()
    this.keyBottomUp = this.keyBottomDown = this.keyBottomLeft = this.keyBottomRight = false
    this.keyTopUp = this.keyTopDown = this.keyTopLeft = this.keyTopRight = false
    this.bottomScore = 0
    this.topScore = 0
    this.rally = 0
    this.over = false
    this.viewIndex = 0
    this.overlay.hide()
    this.updateMeshes()
    this.updateHud()
    this.applyView(false)
  }

  private update(dt: number) {
    if (this.over) return
    if (dt <= 0) return

    const prevBottomX = this.bottom.x
    const prevBottomZ = this.bottom.z
    const prevTopX = this.top.x
    const prevTopZ = this.top.z

    this.movePaddle(this.bottom, 'bottom', dt)
    this.movePaddle(this.top, 'top', dt)

    const bottomVx = (this.bottom.x - prevBottomX) / dt
    const bottomVz = (this.bottom.z - prevBottomZ) / dt
    const topVx = (this.top.x - prevTopX) / dt
    const topVz = (this.top.z - prevTopZ) / dt

    const bottomHit = resolvePaddleHit(this.puck, this.bottom.x, this.bottom.z, bottomVx, bottomVz)
    if (bottomHit) {
      this.puck = bottomHit
      this.onPaddleHit()
    }
    const topHit = resolvePaddleHit(this.puck, this.top.x, this.top.z, topVx, topVz)
    if (topHit) {
      this.puck = topHit
      this.onPaddleHit()
    }

    const result = stepPuck(this.puck, dt)
    this.puck = result.goal ? result.puck : applyFriction(result.puck, dt)
    this.puck = capSpeed(this.puck, MAX_PUCK_SPEED)
    if (result.goal) {
      this.handleGoal(result.goal)
      return
    }

    this.updateMeshes()
    this.updateHud()
    this.updateCamera(dt)
  }

  private movePaddle(paddle: PaddleState, side: Side, dt: number) {
    let x = paddle.x
    let z = paddle.z

    if (side === 'bottom') {
      x += ((this.keyBottomRight ? 1 : 0) - (this.keyBottomLeft ? 1 : 0)) * PADDLE_KEY_SPEED * dt
      z += ((this.keyBottomDown ? 1 : 0) - (this.keyBottomUp ? 1 : 0)) * PADDLE_KEY_SPEED * dt
    } else {
      x += ((this.keyTopRight ? 1 : 0) - (this.keyTopLeft ? 1 : 0)) * PADDLE_KEY_SPEED * dt
      z += ((this.keyTopDown ? 1 : 0) - (this.keyTopUp ? 1 : 0)) * PADDLE_KEY_SPEED * dt
    }

    const hasPointer = [...this.pointerSides.values()].includes(side)
    if (hasPointer) {
      const step = PADDLE_TOUCH_SPEED * dt
      x = moveToward(x, paddle.targetX, step)
      z = moveToward(z, paddle.targetZ, step)
    }

    const clamped = clampPaddle(x, z, side)
    paddle.x = clamped.x
    paddle.z = clamped.z
    if (!hasPointer) {
      paddle.targetX = clamped.x
      paddle.targetZ = clamped.z
    }
  }

  private onPaddleHit() {
    this.rally++
    if (this.rally > this.bestRally) {
      this.bestRally = this.rally
      storage.set(BEST_KEY, this.bestRally)
    }
    audio.play('blip')
  }

  private handleGoal(goal: Side) {
    if (goal === 'bottom') this.bottomScore++
    else this.topScore++
    this.rally = 0
    audio.play(goal === 'bottom' ? 'coin' : 'lose')
    if (this.bottomScore >= WIN_SCORE || this.topScore >= WIN_SCORE) {
      this.over = true
      this.showResult()
      this.updateHud()
      return
    }
    this.puck = { x: 0, z: 0, vx: 0, vz: 0 }
    this.bottom = { x: 0, z: PADDLE_START_Z, targetX: 0, targetZ: PADDLE_START_Z }
    this.top = { x: 0, z: -PADDLE_START_Z, targetX: 0, targetZ: -PADDLE_START_Z }
    this.updateMeshes()
    this.updateHud()
  }

  private toggleView() {
    this.viewIndex = (this.viewIndex + 1) % 2
    this.applyView(true)
    audio.play('click')
  }

  private applyView(animate: boolean) {
    if (this.viewIndex === 0) {
      this.cameraPosition.set(0, 14, 8)
      this.cameraTarget.set(0, 0, 0)
    } else {
      this.cameraPosition.set(0, 10, 15)
      this.cameraTarget.set(0, 0, -1)
    }
    if (!animate) {
      this.camera.position.copy(this.cameraPosition)
      this.camera.lookAt(this.cameraTarget)
    }
  }

  private updateCamera(dt: number) {
    this.camera.position.lerp(this.cameraPosition, 1 - Math.exp(-dt * 4))
    this.camera.lookAt(this.cameraTarget)
  }

  private updateMeshes() {
    this.puckMesh.position.set(this.puck.x, 0.1, this.puck.z)
    this.bottomMesh.position.set(this.bottom.x, 0.125, this.bottom.z)
    this.topMesh.position.set(this.top.x, 0.125, this.top.z)
  }

  private updateHud() {
    this.hud.setScore([this.bottomScore, this.topScore, this.rally, this.bestRally])
  }

  private showResult() {
    const box = this.overlay.el.querySelector('.hockey-over')!
    box.innerHTML = ''
    const title = document.createElement('div')
    title.className = 'hockey-over-title'
    title.textContent = this.bottomScore >= WIN_SCORE ? 'P1 WINS' : 'P2 WINS'
    const desc = document.createElement('div')
    desc.className = 'hockey-over-desc'
    desc.textContent = `${this.bottomScore} : ${this.topScore}`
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
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('pointercancel', this.onPointerUp)
    this.stage.dispose()
  }
}