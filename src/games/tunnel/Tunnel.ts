import { GameLoop } from '../../core/loop'
import { InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createButton, createHud, createOverlay, Hud, Overlay } from '../../ui'
import type { Stage, ThreeKit } from '../three-kit'
import {
  BASE_SPEED,
  DASH_MULTIPLIER,
  PLAYER_RADIUS,
  RING_RADIUS,
  TUNNEL_RADIUS,
  circleRectOverlap,
  clampToTunnel,
  distanceDelta,
  ringPassed,
  spawnGap,
  speedAt
} from './logic'

const BEST_KEY = 'tunnel.best'
const TUNNEL_LENGTH = 90
const RIB_COUNT = 20
const RIB_SPACING = 4.5
const BLOCK_CAPACITY = 32
const RING_CAPACITY = 16
const DASH_TIME = 0.35
const DASH_COOLDOWN = 3
const PLAYER_MOVE_SPEED = 3.6

type EntityType = 'block' | 'bar' | 'ring'

interface Entity {
  type: EntityType
  x: number
  y: number
  z: number
  halfW: number
  halfH: number
  ringRadius: number
  resolved: boolean
  active: boolean
}

export default class Tunnel {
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
  private playerMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private ribMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private blockMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private ringMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private dummy!: InstanceType<ThreeKit['THREE']['Object3D']>
  private colorScratch!: InstanceType<ThreeKit['THREE']['Color']>
  private cameraTarget!: InstanceType<ThreeKit['THREE']['Vector3']>
  private cameraPosition!: InstanceType<ThreeKit['THREE']['Vector3']>

  private entities: Entity[] = []
  private playerX = 0
  private playerY = 0
  private moveLeft = false
  private moveRight = false
  private moveUp = false
  private moveDown = false
  private boostHeld = false
  private dashTime = 0
  private dashCooldown = 0
  private distance = 0
  private best = 0
  private rings = 0
  private over = false
  private ribPhase = 0
  private cameraRoll = 0
  private random: () => number = Math.random

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.canvas = container.querySelector<HTMLCanvasElement>('#canvas')!
    this.best = storage.get<number>(BEST_KEY, 0)

    this.hud = createHud([
      { label: 'DIST', value: 0 },
      { label: 'BEST', value: this.best },
      { label: 'RINGS', value: 0 },
      { label: 'SPEED', value: BASE_SPEED }
    ])
    const hudSlot = container.querySelector('#hudSlot')!
    hudSlot.innerHTML = ''
    hudSlot.appendChild(this.hud.el)

    this.overlay = createOverlay({ html: '<div class="tunnel-over"></div>' })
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
      clear: 0x140418,
      fov: 62,
      near: 0.1,
      far: 200,
      bloom: { strength: 0.6, radius: 0.45, threshold: 0.5 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera
    this.camera.position.set(0, 0, 4.5)
    this.camera.lookAt(0, 0, -10)
    this.cameraTarget = new THREE.Vector3(0, 0, -10)
    this.cameraPosition = new THREE.Vector3(0, 0, 4.5)

    this.scene.add(new THREE.AmbientLight(0xffc0e0, 0.9))
    const key = new THREE.DirectionalLight(0xffffff, 1.2)
    key.position.set(3, 5, 6)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0x00e5ff, 0.6)
    rim.position.set(-4, -3, -6)
    this.scene.add(rim)

    const tunnelGeo = new THREE.CylinderGeometry(TUNNEL_RADIUS + 0.15, TUNNEL_RADIUS + 0.15, TUNNEL_LENGTH, 24, 1, true)
    tunnelGeo.rotateX(Math.PI / 2)
    const tunnelMat = new THREE.MeshBasicMaterial({
      color: 0x5a1a4a,
      wireframe: true,
      transparent: true,
      opacity: 0.32
    })
    const tunnel = new THREE.Mesh(tunnelGeo, tunnelMat)
    tunnel.position.z = -TUNNEL_LENGTH / 2 + 12
    this.scene.add(tunnel)

    const ribGeo = new THREE.TorusGeometry(TUNNEL_RADIUS + 0.06, 0.03, 8, 32)
    const ribMat = new THREE.MeshBasicMaterial({ color: 0xff3f8e })
    this.ribMesh = new THREE.InstancedMesh(ribGeo, ribMat, RIB_COUNT)
    this.ribMesh.frustumCulled = false
    this.scene.add(this.ribMesh)

    const playerGeo = new THREE.OctahedronGeometry(0.3, 0)
    const playerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0x00e5ff, emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.3
    })
    this.playerMesh = new THREE.Mesh(playerGeo, playerMat)
    this.scene.add(this.playerMesh)

    const blockGeo = new THREE.BoxGeometry(1, 1, 1)
    const blockMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.15 })
    this.blockMesh = new THREE.InstancedMesh(blockGeo, blockMat, BLOCK_CAPACITY)
    this.blockMesh.frustumCulled = false
    this.scene.add(this.blockMesh)

    const ringGeo = new THREE.TorusGeometry(RING_RADIUS, 0.07, 8, 32)
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    this.ringMesh = new THREE.InstancedMesh(ringGeo, ringMat, RING_CAPACITY)
    this.ringMesh.frustumCulled = false
    this.scene.add(this.ringMesh)

    this.dummy = new THREE.Object3D()
    this.colorScratch = new THREE.Color()
    this.updateRibs()
  }

  private setupInput() {
    this.input = new InputManager(document)
    this.input.onHold('ArrowLeft', down => { this.moveLeft = down })
    this.input.onHold('KeyA', down => { this.moveLeft = down })
    this.input.onHold('ArrowRight', down => { this.moveRight = down })
    this.input.onHold('KeyD', down => { this.moveRight = down })
    this.input.onHold('ArrowUp', down => { this.moveUp = down })
    this.input.onHold('KeyW', down => { this.moveUp = down })
    this.input.onHold('ArrowDown', down => { this.moveDown = down })
    this.input.onHold('KeyS', down => { this.moveDown = down })
    this.input.onKey(' ', () => this.dash())
    this.input.onKey('KeyJ', () => this.dash())
    this.input.onHold('Shift', down => { this.boostHeld = down })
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

    bindHold('.cn-key[data-dir="left"]', () => { this.moveLeft = true }, () => { this.moveLeft = false })
    bindHold('.cn-key[data-dir="right"]', () => { this.moveRight = true }, () => { this.moveRight = false })
    bindHold('.cn-key[data-dir="up"]', () => { this.moveUp = true }, () => { this.moveUp = false })
    bindHold('.cn-key[data-dir="down"]', () => { this.moveDown = true }, () => { this.moveDown = false })
    bindHold('.cn-key[data-hold="boost"]', () => { this.boostHeld = true }, () => { this.boostHeld = false })
    this.root.querySelector<HTMLElement>('.cn-key[data-hold="dash"]')
      ?.addEventListener('click', () => this.dash())
  }

  private reset() {
    this.entities = []
    this.playerX = 0
    this.playerY = 0
    this.moveLeft = false
    this.moveRight = false
    this.moveUp = false
    this.moveDown = false
    this.boostHeld = false
    this.dashTime = 0
    this.dashCooldown = 0
    this.distance = 0
    this.rings = 0
    this.over = false
    this.ribPhase = 0
    this.cameraRoll = 0
    this.playerMesh.position.set(0, 0, 0)
    this.playerMesh.scale.setScalar(1)
    this.camera.position.set(0, 0, 4.5)
    this.camera.lookAt(0, 0, -10)
    this.overlay.hide()
    this.ensureAhead()
    this.updateEntities()
    this.updatePlayer()
    this.updateHud()
  }

  private ensureAhead() {
    let furthest = this.entities.length
      ? Math.min(...this.entities.filter(entity => entity.active).map(entity => entity.z))
      : -18
    let guard = 0
    while (furthest > -60 && guard < 12) {
      furthest -= spawnGap(this.distance, this.random)
      this.spawnEntity(furthest)
      guard++
    }
  }

  private spawnEntity(z: number) {
    const roll = this.random()
    if (roll < 0.35) {
      const angle = this.random() * Math.PI * 2
      const radius = this.random() * 0.95
      this.entities.push({
        type: 'ring',
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        z,
        halfW: 0,
        halfH: 0,
        ringRadius: RING_RADIUS,
        resolved: false,
        active: true
      })
      return
    }
    if (roll < 0.68) {
      const angle = this.random() * Math.PI * 2
      const radius = 0.3 + this.random() * 1.0
      this.entities.push({
        type: 'block',
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        z,
        halfW: 0.42,
        halfH: 0.42,
        ringRadius: 0,
        resolved: false,
        active: true
      })
      return
    }
    const y = -1.05 + this.random() * 2.1
    this.entities.push({
      type: 'bar',
      x: 0,
      y,
      z,
      halfW: 1.55,
      halfH: 0.22,
      ringRadius: 0,
      resolved: false,
      active: true
    })
  }

  private update(dt: number) {
    if (this.over) return

    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt)
    if (this.dashTime > 0) this.dashTime = Math.max(0, this.dashTime - dt)

    const boosting = this.boostHeld
    let speed = speedAt(this.distance, boosting)
    if (this.dashTime > 0) speed *= DASH_MULTIPLIER
    const dz = distanceDelta(speed, dt)
    this.distance += dz

    const dx = (this.moveRight ? 1 : 0) - (this.moveLeft ? 1 : 0)
    const dy = (this.moveUp ? 1 : 0) - (this.moveDown ? 1 : 0)
    const next = clampToTunnel(
      this.playerX + dx * PLAYER_MOVE_SPEED * dt,
      this.playerY + dy * PLAYER_MOVE_SPEED * dt
    )
    this.playerX = next.x
    this.playerY = next.y

    for (const entity of this.entities) {
      if (!entity.active) continue
      const prevZ = entity.z
      entity.z += dz
      if (!entity.resolved && prevZ < 0 && entity.z >= 0) {
        entity.resolved = true
        if (entity.type === 'ring') {
          if (ringPassed(this.playerX, this.playerY, entity.x, entity.y, entity.ringRadius)) {
            this.rings++
            audio.play('coin')
          }
        } else if (this.dashTime <= 0) {
          if (circleRectOverlap(this.playerX, this.playerY, PLAYER_RADIUS, entity.x, entity.y, entity.halfW, entity.halfH)) {
            this.gameOver()
            return
          }
        }
      }
      if (entity.z > 6) entity.active = false
    }

    this.entities = this.entities.filter(entity => entity.active)
    this.ribPhase += dz
    this.ensureAhead()
    this.updateEntities()
    this.updateRibs()
    this.updatePlayer()
    this.updateCamera(dt)
    this.updateHud()

    if (this.distance > this.best) {
      this.best = this.distance
      storage.set(BEST_KEY, Math.floor(this.best))
    }
  }

  private dash() {
    if (this.over || this.dashCooldown > 0) return
    this.dashTime = DASH_TIME
    this.dashCooldown = DASH_COOLDOWN
    audio.play('laser')
  }

  private gameOver() {
    this.over = true
    audio.play('lose')
    this.showResult()
  }

  private updateEntities() {
    let blocks = 0
    let rings = 0
    for (const entity of this.entities) {
      if (entity.type === 'ring') {
        if (rings >= RING_CAPACITY) continue
        this.dummy.position.set(entity.x, entity.y, entity.z)
        this.dummy.rotation.set(0, 0, 0)
        this.dummy.scale.setScalar(1)
        this.dummy.updateMatrix()
        this.ringMesh.setMatrixAt(rings, this.dummy.matrix)
        rings++
      } else {
        if (blocks >= BLOCK_CAPACITY) continue
        this.dummy.position.set(entity.x, entity.y, entity.z)
        this.dummy.rotation.set(0, 0, 0)
        this.dummy.scale.set(entity.halfW * 2, entity.halfH * 2, 0.5)
        this.dummy.updateMatrix()
        this.blockMesh.setMatrixAt(blocks, this.dummy.matrix)
        this.colorScratch.setHex(entity.type === 'bar' ? 0xff8a3d : 0xff4d6d)
        this.blockMesh.setColorAt(blocks, this.colorScratch)
        blocks++
      }
    }
    this.blockMesh.count = blocks
    this.ringMesh.count = rings
    this.blockMesh.instanceMatrix.needsUpdate = true
    this.ringMesh.instanceMatrix.needsUpdate = true
    if (this.blockMesh.instanceColor) this.blockMesh.instanceColor.needsUpdate = true
  }

  private updateRibs() {
    const span = RIB_COUNT * RIB_SPACING
    for (let i = 0; i < RIB_COUNT; i++) {
      const z = 10 - ((i * RIB_SPACING + this.ribPhase) % span)
      this.dummy.position.set(0, 0, z)
      this.dummy.rotation.set(0, 0, 0)
      this.dummy.scale.setScalar(1)
      this.dummy.updateMatrix()
      this.ribMesh.setMatrixAt(i, this.dummy.matrix)
    }
    this.ribMesh.instanceMatrix.needsUpdate = true
  }

  private updatePlayer() {
    const dashScale = this.dashTime > 0 ? 1.35 : 1
    this.playerMesh.position.set(this.playerX, this.playerY, 0)
    this.playerMesh.rotation.z = -this.playerX * 0.35
    this.playerMesh.rotation.x = this.playerY * 0.35
    this.playerMesh.scale.setScalar(dashScale)
  }

  private updateCamera(dt: number) {
    this.cameraPosition.set(this.playerX * 0.22, this.playerY * 0.22, 4.5)
    this.camera.position.lerp(this.cameraPosition, 1 - Math.exp(-dt * 6))
    this.cameraTarget.set(this.playerX * 0.12, this.playerY * 0.12, -12)
    this.camera.lookAt(this.cameraTarget)
    this.cameraRoll += (-this.playerX * 0.1 - this.cameraRoll) * Math.min(1, dt * 5)
    this.camera.rotation.z = this.cameraRoll
  }

  private updateHud() {
    this.hud.setScore([Math.floor(this.distance), Math.floor(this.best), this.rings, Math.round(speedAt(this.distance, this.boostHeld))])
    const fill = this.root.querySelector<HTMLElement>('.tunnel-dash-fill')
    if (fill) fill.style.width = (1 - this.dashCooldown / DASH_COOLDOWN) * 100 + '%'
  }

  private showResult() {
    const box = this.overlay.el.querySelector('.tunnel-over')!
    box.innerHTML = ''
    const title = document.createElement('div')
    title.className = 'tunnel-over-title'
    title.textContent = 'GAME OVER'
    const desc = document.createElement('div')
    desc.className = 'tunnel-over-desc'
    desc.textContent = `${Math.floor(this.distance)} m · ${this.rings} rings`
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
    this.stage.dispose()
  }
}