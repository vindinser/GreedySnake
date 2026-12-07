import { GameLoop } from '../../core/loop'
import { InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createButton, createHud, createOverlay, Hud, Overlay } from '../../ui'
import type { Stage, ThreeKit } from '../three-kit'
import {
  CHARGE_PER_SEC,
  MAX_POWER,
  PLATFORM_RADIUS,
  LandingResult,
  chargeToJump,
  clampPower,
  nextGap,
  resolveLanding,
  scoreFor
} from './logic'

const BEST_KEY = 'jump.best'
const PLAYER_SIZE = 0.9
const PLATFORM_HEIGHT = 0.8
const MAX_PLATFORMS = 6

interface Platform {
  x: number
  radius: number
}

interface JumpState {
  active: boolean
  elapsed: number
  duration: number
  startX: number
  distance: number
  apex: number
  result: LandingResult | null
}

export default class Jump {
  private kit: ThreeKit
  private root: HTMLElement
  private canvas!: HTMLCanvasElement
  private hud!: Hud
  private overlay!: Overlay
  private loop: GameLoop
  private input!: InputManager
  private stage!: Stage

  private renderer!: InstanceType<ThreeKit['THREE']['WebGLRenderer']>
  private scene!: InstanceType<ThreeKit['THREE']['Scene']>
  private camera!: InstanceType<ThreeKit['THREE']['PerspectiveCamera']>
  private composer!: InstanceType<ThreeKit['EffectComposer']>
  private playerMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private shadowMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private ringMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private platformMeshes: InstanceType<ThreeKit['THREE']['Mesh']>[] = []
  private cameraTarget!: InstanceType<ThreeKit['THREE']['Vector3']>
  private cameraPosition!: InstanceType<ThreeKit['THREE']['Vector3']>

  private platforms: Platform[] = []
  private currentIndex = 0
  private jump: JumpState = {
    active: false, elapsed: 0, duration: 0, startX: 0, distance: 0, apex: 0, result: null
  }
  private charging = false
  private chargePower = 0
  private falling = false
  private fallTime = 0
  private resultShown = false
  private ringTime = 0
  private random: () => number = Math.random

  score = 0
  best = 0
  combo = 0
  private over = false

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.canvas = container.querySelector<HTMLCanvasElement>('#canvas')!
    this.best = storage.get<number>(BEST_KEY, 0)

    this.hud = createHud([
      { label: 'SCORE', value: 0 },
      { label: 'BEST', value: this.best },
      { label: 'COMBO', value: 0 }
    ])
    const hudSlot = container.querySelector('#hudSlot')!
    hudSlot.innerHTML = ''
    hudSlot.appendChild(this.hud.el)

    this.overlay = createOverlay({ html: '<div class="jump-over"></div>' })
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
      clear: 0x1a1405,
      fov: 45,
      near: 0.1,
      far: 200,
      bloom: { strength: 0.7, radius: 0.5, threshold: 0.25 }
    })
    this.renderer = this.stage.renderer
    this.scene = this.stage.scene
    this.camera = this.stage.camera
    this.composer = this.stage.composer
    this.cameraTarget = new THREE.Vector3()
    this.cameraPosition = new THREE.Vector3()

    this.scene.add(new THREE.AmbientLight(0xffe6a3, 1.8))
    const key = new THREE.DirectionalLight(0xfff2c4, 2.2)
    key.position.set(-6, 14, 8)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0xff8a3d, 1.1)
    rim.position.set(8, 6, -10)
    this.scene.add(rim)

    const playerGeo = new THREE.BoxGeometry(PLAYER_SIZE, PLAYER_SIZE, PLAYER_SIZE)
    const playerMat = new THREE.MeshStandardMaterial({
      color: 0xffd93d,
      emissive: 0xff9f1c,
      emissiveIntensity: 1.2,
      roughness: 0.32,
      metalness: 0.15
    })
    this.playerMesh = new THREE.Mesh(playerGeo, playerMat)
    this.scene.add(this.playerMesh)

    const shadowGeo = new THREE.CircleGeometry(0.72, 24)
    shadowGeo.rotateX(-Math.PI / 2)
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false
    })
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat)
    this.scene.add(this.shadowMesh)

    const platformGeo = new THREE.CylinderGeometry(1, 1, PLATFORM_HEIGHT, 32)
    const platformMat = new THREE.MeshStandardMaterial({
      color: 0x3a2c12,
      emissive: 0x5c3d08,
      emissiveIntensity: 0.55,
      roughness: 0.72,
      metalness: 0.1
    })
    for (let i = 0; i < MAX_PLATFORMS; i++) {
      const mesh = new THREE.Mesh(platformGeo, platformMat)
      mesh.position.y = -PLATFORM_HEIGHT / 2
      mesh.visible = false
      this.platformMeshes.push(mesh)
      this.scene.add(mesh)
    }

    const ringGeo = new THREE.RingGeometry(0.75, 1, 32)
    ringGeo.rotateX(-Math.PI / 2)
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd93d, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
    })
    this.ringMesh = new THREE.Mesh(ringGeo, ringMat)
    this.ringMesh.visible = false
    this.scene.add(this.ringMesh)
  }

  private setupInput() {
    this.input = new InputManager(document)
    this.input.onHold(' ', down => this.setCharging(down))
    this.input.onKey('Enter', () => {
      if (this.over) this.reset()
    })

    const bindHold = (element: HTMLElement) => {
      const press = (event: Event) => {
        event.preventDefault()
        const e = event as PointerEvent
        if (element.setPointerCapture) {
          try { element.setPointerCapture(e.pointerId) } catch (err) { /* 某些环境不支持 */ }
        }
        element.classList.add('is-down')
        this.setCharging(true)
      }
      const release = (event: Event) => {
        event.preventDefault()
        element.classList.remove('is-down')
        this.setCharging(false)
      }
      element.addEventListener('pointerdown', press)
      element.addEventListener('pointerup', release)
      element.addEventListener('pointercancel', release)
      element.addEventListener('pointerleave', release)
    }

    const jumpKey = this.root.querySelector<HTMLElement>('.cn-key[data-hold="jump"]')
    if (jumpKey) bindHold(jumpKey)
    bindHold(this.canvas)
  }

  private setCharging(down: boolean) {
    if (this.over || this.jump.active || this.falling) return
    if (down && !this.charging) {
      this.charging = true
      this.chargePower = 0
      audio.play('click')
    } else if (!down && this.charging) {
      this.charging = false
      this.launch()
    }
  }

  private launch() {
    const arc = chargeToJump(this.chargePower)
    this.jump = {
      active: true,
      elapsed: 0,
      duration: 0.55 + arc.distance * 0.035,
      startX: this.playerMesh.position.x,
      distance: arc.distance,
      apex: arc.apex,
      result: null
    }
    this.chargePower = 0
    this.updatePowerBar()
    audio.play('blip')
  }

  private reset() {
    this.score = 0
    this.combo = 0
    this.charging = false
    this.chargePower = 0
    this.falling = false
    this.fallTime = 0
    this.resultShown = false
    this.over = false
    this.ringTime = 0
    this.jump = { active: false, elapsed: 0, duration: 0, startX: 0, distance: 0, apex: 0, result: null }
    this.platforms = [
      { x: 0, radius: PLATFORM_RADIUS },
      { x: nextGap(0, this.random), radius: PLATFORM_RADIUS }
    ]
    this.currentIndex = 0
    this.playerMesh.position.set(0, PLAYER_SIZE / 2, 0)
    this.playerMesh.scale.setScalar(1)
    this.playerMesh.rotation.set(0, 0, 0)
    this.shadowMesh.position.set(0, 0.02, 0)
    this.shadowMesh.scale.setScalar(1)
    this.ringMesh.visible = false
    this.camera.position.set(-8, 9, 13)
    this.camera.lookAt(3, 0, 0)
    this.overlay.hide()
    this.updatePlatformMeshes()
    this.updateHud()
    this.updatePowerBar()
  }

  private update(dt: number) {
    if (this.over) {
      if (this.falling && !this.resultShown) {
        this.fallTime += dt
        this.playerMesh.position.y -= 14 * this.fallTime * dt
        this.playerMesh.rotation.z += dt * 2.4
        if (this.fallTime > 0.55) {
          this.resultShown = true
          this.showResult()
        }
      }
      return
    }

    if (this.charging) {
      this.chargePower = clampPower(this.chargePower + CHARGE_PER_SEC * dt)
      const p = this.chargePower / MAX_POWER
      this.playerMesh.scale.set(1 + p * 0.18, 1 - p * 0.28, 1 + p * 0.18)
      this.updatePowerBar()
    }

    if (this.jump.active) {
      this.jump.elapsed += dt
      const t = Math.min(1, this.jump.elapsed / this.jump.duration)
      this.playerMesh.position.x = this.jump.startX + this.jump.distance * t
      this.playerMesh.position.y = PLAYER_SIZE / 2 + 4 * this.jump.apex * t * (1 - t)
      this.playerMesh.rotation.z = -t * Math.PI * 2
      const height = Math.max(0, this.playerMesh.position.y - PLAYER_SIZE / 2)
      this.shadowMesh.position.x = this.playerMesh.position.x
      this.shadowMesh.scale.setScalar(Math.max(0.45, 1 - height * 0.08))
      if (t >= 1) this.land()
    } else {
      this.playerMesh.scale.lerp(this.cameraTarget.set(1, 1, 1), Math.min(1, dt * 10))
    }

    if (this.ringTime > 0) {
      this.ringTime = Math.max(0, this.ringTime - dt)
      const t = 1 - this.ringTime / 0.45
      this.ringMesh.scale.setScalar(1 + t * 2.2)
      ;(this.ringMesh.material as InstanceType<ThreeKit['THREE']['MeshBasicMaterial']>).opacity = (1 - t) * 0.8
      if (this.ringTime <= 0) this.ringMesh.visible = false
    }

    const focusX = this.playerMesh.position.x + 3
    this.cameraPosition.set(focusX - 8, 9, 13)
    this.camera.position.lerp(this.cameraPosition, 1 - Math.exp(-dt * 3.5))
    this.cameraTarget.set(focusX, 0, 0)
    this.camera.lookAt(this.cameraTarget)
  }

  private land() {
    this.jump.active = false
    this.playerMesh.rotation.z = 0
    const current = this.platforms[this.currentIndex]
    const next = this.platforms[this.currentIndex + 1]
    const result = resolveLanding(this.jump.distance, next.x - current.x, next.radius)
    const scored = scoreFor(result, this.combo)

    if (result === 'miss') {
      this.over = true
      this.falling = true
      this.fallTime = 0
      this.resultShown = false
      audio.play('lose')
      this.updateHud()
      return
    }

    this.score += scored.score
    this.combo = scored.combo
    this.currentIndex++
    this.playerMesh.position.set(next.x, PLAYER_SIZE / 2, 0)
    this.shadowMesh.position.set(next.x, 0.02, 0)
    this.shadowMesh.scale.setScalar(1)
    this.ringMesh.position.set(next.x, 0.03, 0)
    this.ringMesh.scale.setScalar(1)
    ;(this.ringMesh.material as InstanceType<ThreeKit['THREE']['MeshBasicMaterial']>).opacity = 0.8
    this.ringMesh.visible = true
    this.ringTime = 0.45

    if (this.score > this.best) {
      this.best = this.score
      storage.set(BEST_KEY, this.best)
    }
    audio.play(result === 'perfect' ? 'coin' : 'place')
    this.updateHud()

    const last = this.platforms[this.platforms.length - 1]
    this.platforms.push({ x: last.x + nextGap(this.combo, this.random), radius: PLATFORM_RADIUS })
    if (this.platforms.length > MAX_PLATFORMS) {
      this.platforms.shift()
      this.currentIndex--
    }
    this.updatePlatformMeshes()
  }

  private updatePlatformMeshes() {
    for (let i = 0; i < this.platformMeshes.length; i++) {
      const mesh = this.platformMeshes[i]
      const platform = this.platforms[i]
      mesh.visible = !!platform
      if (platform) {
        mesh.position.x = platform.x
        mesh.scale.set(platform.radius, 1, platform.radius)
      }
    }
  }

  private updateHud() {
    this.hud.setScore([this.score, this.best, this.combo])
  }

  private updatePowerBar() {
    const fill = this.root.querySelector<HTMLElement>('.jump-power-fill')
    if (fill) fill.style.width = this.chargePower + '%'
  }

  private showResult() {
    const box = this.overlay.el.querySelector('.jump-over')!
    box.innerHTML = ''
    const title = document.createElement('div')
    title.className = 'jump-over-title'
    title.textContent = 'GAME OVER'
    const score = document.createElement('div')
    score.className = 'jump-over-score'
    score.textContent = 'SCORE: ' + this.score
    box.appendChild(title)
    box.appendChild(score)
    box.appendChild(createButton({
      label: '再来一次',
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
