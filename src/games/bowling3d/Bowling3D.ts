import { GameLoop } from '../../core/loop'
import { InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createButton, createHud, createOverlay, Hud, Overlay } from '../../ui'
import type { Stage, ThreeKit } from '../three-kit'
import {
  MAX_POWER,
  PIN_COUNT,
  PIN_POSITIONS,
  ballXAt,
  chargeToSpeed,
  clampAim,
  clampSpin,
  resolveThrow,
  scoreGame
} from './logic'

const BEST_KEY = 'bowling3d.best'
const CHARGE_PER_SEC = 62

type Phase = 'aim' | 'charging' | 'rolling' | 'settling' | 'over'

interface PinState {
  fallen: boolean
  fallTime: number
  direction: number
}

export default class Bowling3D {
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
  private pins: InstanceType<ThreeKit['THREE']['Mesh']>[] = []
  private pinStates: PinState[] = []
  private ballMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private aimLine!: InstanceType<ThreeKit['THREE']['Mesh']>
  private cameraTarget!: InstanceType<ThreeKit['THREE']['Vector3']>
  private cameraHome!: InstanceType<ThreeKit['THREE']['Vector3']>
  private lookHome!: InstanceType<ThreeKit['THREE']['Vector3']>

  private frames: number[][] = Array.from({ length: 10 }, () => [])
  private frameIndex = 0
  private standing: number[] = Array.from({ length: PIN_COUNT }, (_, i) => i)
  private phase: Phase = 'aim'
  private aim = 0
  private spin = 0
  private power = 0
  private speed = 0
  private throwTime = 0
  private settleTimer = 0
  private pendingFallen: number[] = []
  private over = false
  private best = 0

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.canvas = container.querySelector<HTMLCanvasElement>('#canvas')!
    this.best = storage.get<number>(BEST_KEY, 0)

    this.hud = createHud([
      { label: 'SCORE', value: 0 },
      { label: 'FRAME', value: '1/10' },
      { label: 'BALL', value: 1 },
      { label: 'POWER', value: 0 }
    ])
    const hudSlot = container.querySelector('#hudSlot')!
    hudSlot.innerHTML = ''
    hudSlot.appendChild(this.hud.el)

    this.overlay = createOverlay({ html: '<div class="bowling-over"></div>' })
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
      clear: 0x0a0d18,
      fov: 48,
      near: 0.1,
      far: 200,
      bloom: { strength: 0.45, radius: 0.4, threshold: 0.6 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera
    this.camera.position.set(0, 4.2, -6)
    this.camera.lookAt(0, 0.6, 10)
    this.cameraTarget = new THREE.Vector3(0, 0.6, 10)
    this.cameraHome = new THREE.Vector3(0, 4.2, -6)
    this.lookHome = new THREE.Vector3(0, 0.6, 10)

    this.scene.add(new THREE.AmbientLight(0xffe0c0, 0.9))
    const key = new THREE.DirectionalLight(0xfff1dd, 1.25)
    key.position.set(6, 12, 4)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0xff5a2a, 0.5)
    rim.position.set(-8, 6, -8)
    this.scene.add(rim)

    const laneMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.8, metalness: 0.05 })
    const lane = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 24), laneMat)
    lane.position.set(0, -0.1, 10)
    this.scene.add(lane)

    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 4.2), laneMat)
    deck.position.set(0, -0.09, 19.2)
    this.scene.add(deck)

    const gutterMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 })
    const gutterGeo = new THREE.BoxGeometry(0.28, 0.14, 24)
    const leftGutter = new THREE.Mesh(gutterGeo, gutterMat)
    leftGutter.position.set(-2.34, -0.12, 10)
    this.scene.add(leftGutter)
    const rightGutter = new THREE.Mesh(gutterGeo, gutterMat)
    rightGutter.position.set(2.34, -0.12, 10)
    this.scene.add(rightGutter)

    const foul = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.02, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0 })
    )
    foul.position.set(0, 0.01, 0.2)
    this.scene.add(foul)

    const pinGeo = new THREE.CylinderGeometry(0.11, 0.15, 0.9, 12)
    const pinMat = new THREE.MeshStandardMaterial({
      color: 0xf4f0e6, emissive: 0x2a2418, emissiveIntensity: 0.6, roughness: 0.38
    })
    PIN_POSITIONS.forEach((position, index) => {
      const pin = new THREE.Mesh(pinGeo, pinMat)
      pin.position.set(position.x, 0.45, position.z)
      pin.userData = { index, homeX: position.x, homeZ: position.z }
      this.pins.push(pin)
      this.pinStates.push({ fallen: false, fallTime: 0, direction: index % 2 === 0 ? 1 : -1 })
      this.scene.add(pin)
    })

    const ballGeo = new THREE.SphereGeometry(0.24, 24, 16)
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xff5a2a, emissive: 0x7a1600, emissiveIntensity: 0.8, roughness: 0.28, metalness: 0.35
    })
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat)
    this.ballMesh.position.set(0, 0.24, 0.1)
    this.scene.add(this.ballMesh)

    this.aimLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.02, 2.4),
      new THREE.MeshBasicMaterial({ color: 0xffd93d })
    )
    this.aimLine.position.set(0, 0.02, 1.4)
    this.scene.add(this.aimLine)
  }

  private setupInput() {
    this.input = new InputManager(document)
    this.input.onHold(' ', down => {
      if (down) this.startCharge()
      else this.releaseCharge()
    })
    this.input.onKey('ArrowLeft', () => this.adjust(-1))
    this.input.onKey('ArrowRight', () => this.adjust(1))
    this.input.onKey('KeyA', () => this.adjust(-1))
    this.input.onKey('KeyD', () => this.adjust(1))
    this.input.onKey('KeyB', () => this.throwNow())
    this.input.onKey('Enter', () => {
      if (this.over) this.reset()
    })

    const left = this.root.querySelector<HTMLElement>('.cn-key[data-dir="left"]')
    const right = this.root.querySelector<HTMLElement>('.cn-key[data-dir="right"]')
    const bindAdjust = (element: HTMLElement | null, direction: number) => {
      if (!element) return
      const press = (event: Event) => {
        event.preventDefault()
        element.classList.add('is-down')
        this.adjust(direction)
      }
      const release = (event: Event) => {
        event.preventDefault()
        element.classList.remove('is-down')
      }
      element.addEventListener('pointerdown', press)
      element.addEventListener('pointerup', release)
      element.addEventListener('pointercancel', release)
      element.addEventListener('pointerleave', release)
    }
    bindAdjust(left, -1)
    bindAdjust(right, 1)

    const charge = this.root.querySelector<HTMLElement>('.cn-key[data-hold="charge"]')
    if (charge) {
      const press = (event: Event) => {
        event.preventDefault()
        charge.classList.add('is-down')
        this.startCharge()
      }
      const release = (event: Event) => {
        event.preventDefault()
        charge.classList.remove('is-down')
        this.releaseCharge()
      }
      charge.addEventListener('pointerdown', press)
      charge.addEventListener('pointerup', release)
      charge.addEventListener('pointercancel', release)
      charge.addEventListener('pointerleave', release)
    }
    this.root.querySelector<HTMLElement>('.cn-key[data-hold="throw"]')
      ?.addEventListener('click', () => this.throwNow())
  }

  private reset() {
    this.frames = Array.from({ length: 10 }, () => [])
    this.frameIndex = 0
    this.standing = Array.from({ length: PIN_COUNT }, (_, i) => i)
    this.phase = 'aim'
    this.aim = 0
    this.spin = 0
    this.power = 0
    this.speed = 0
    this.throwTime = 0
    this.settleTimer = 0
    this.pendingFallen = []
    this.over = false
    this.resetPins()
    this.resetBall()
    this.overlay.hide()
    this.updateHud()
  }

  private resetPins() {
    this.pins.forEach((pin, index) => {
      const data = pin.userData as { homeX: number; homeZ: number }
      pin.position.set(data.homeX, 0.45, data.homeZ)
      pin.rotation.set(0, 0, 0)
      this.pinStates[index] = { fallen: false, fallTime: 0, direction: index % 2 === 0 ? 1 : -1 }
    })
  }

  private resetBall() {
    this.ballMesh.visible = true
    this.ballMesh.position.set(0, 0.24, 0.1)
    this.aim = 0
    this.spin = 0
    this.power = 0
    this.speed = 0
    this.throwTime = 0
    this.aimLine.position.x = 0
    this.phase = 'aim'
    this.updateAimStatus()
    this.updateHud()
  }

  private startCharge() {
    if (this.phase !== 'aim') return
    this.phase = 'charging'
    this.power = 0
    audio.play('click')
    this.updateHud()
  }

  private releaseCharge() {
    if (this.phase !== 'charging') return
    this.throwBall(this.power)
  }

  private throwNow() {
    if (this.phase === 'aim') this.throwBall(50)
    else if (this.phase === 'charging') this.throwBall(this.power)
  }

  private throwBall(power: number) {
    if (this.phase !== 'aim' && this.phase !== 'charging') return
    this.power = Math.max(0, Math.min(MAX_POWER, power))
    this.speed = chargeToSpeed(this.power)
    this.phase = 'rolling'
    this.throwTime = 0
    this.ballMesh.visible = true
    this.ballMesh.position.set(this.aim, 0.24, 0.1)
    audio.play('laser')
    this.updateHud()
  }

  private adjust(direction: number) {
    if (this.phase === 'charging') {
      this.spin = clampSpin(this.spin + direction * 0.12)
    } else if (this.phase === 'aim') {
      this.aim = clampAim(this.aim + direction * 0.15)
      this.aimLine.position.x = this.aim
      this.ballMesh.position.x = this.aim
    } else {
      return
    }
    this.updateAimStatus()
  }

  private update(dt: number) {
    if (this.phase === 'charging') {
      this.power = Math.min(MAX_POWER, this.power + CHARGE_PER_SEC * dt)
      this.updateHud()
    }

    if (this.phase === 'rolling') {
      this.throwTime += dt
      const z = Math.min(19.5, this.speed * this.throwTime)
      const x = ballXAt(z, this.aim, this.spin)
      this.ballMesh.position.set(x, 0.24, z)
      this.camera.position.set(x * 0.25, 4.2, Math.max(-6, z - 6.5))
      this.cameraTarget.set(x * 0.15, 0.6, Math.min(18.2, z + 8))
      this.camera.lookAt(this.cameraTarget)
      if (z >= 19.5) this.resolveThrow()
      return
    }

    if (this.phase === 'settling') {
      this.settleTimer += dt
      this.pins.forEach((pin, index) => {
        const state = this.pinStates[index]
        if (!state.fallen) return
        state.fallTime = Math.min(1, state.fallTime + dt / 0.45)
        const ease = state.fallTime * state.fallTime * (3 - 2 * state.fallTime)
        const data = pin.userData as { homeX: number; homeZ: number }
        pin.rotation.z = state.direction * (Math.PI / 2) * ease
        pin.position.x = data.homeX + state.direction * 0.16 * ease
        pin.position.y = 0.45 - 0.24 * ease
        pin.position.z = data.homeZ + 0.12 * ease
      })
      if (this.settleTimer >= 1.25) this.completeRoll()
      return
    }

    if (this.phase === 'aim') {
      this.camera.position.lerp(this.cameraHome, 1 - Math.exp(-dt * 4))
      this.cameraTarget.lerp(this.lookHome, 1 - Math.exp(-dt * 4))
      this.camera.lookAt(this.cameraTarget)
    }
  }

  private resolveThrow() {
    const fallen = resolveThrow(this.aim, this.spin, this.standing)
    this.pendingFallen = fallen
    for (const index of fallen) this.pinStates[index].fallen = true
    this.phase = 'settling'
    this.settleTimer = 0
    audio.play(fallen.length >= PIN_COUNT ? 'explode' : 'boom')
  }

  private completeRoll() {
    const count = this.pendingFallen.length
    this.frames[this.frameIndex].push(count)
    this.standing = this.standing.filter(index => !this.pendingFallen.includes(index))
    this.pendingFallen = []

    const rolls = this.frames[this.frameIndex]
    let frameDone = false
    let resetPins = false

    if (this.frameIndex < 9) {
      if (count === PIN_COUNT || rolls.length === 2) frameDone = true
    } else if (rolls.length === 1) {
      if (rolls[0] === PIN_COUNT) resetPins = true
    } else if (rolls.length === 2) {
      if (rolls[0] === PIN_COUNT) {
        if (rolls[1] === PIN_COUNT) resetPins = true
      } else if (rolls[0] + rolls[1] === PIN_COUNT) {
        resetPins = true
      } else {
        frameDone = true
      }
    } else {
      frameDone = true
    }

    if (frameDone) {
      this.frameIndex++
      if (this.frameIndex >= 10) {
        this.finishGame()
        return
      }
      resetPins = true
    }

    if (resetPins) {
      this.standing = Array.from({ length: PIN_COUNT }, (_, i) => i)
      this.resetPins()
    }
    this.resetBall()
    this.updateHud()
  }

  private finishGame() {
    this.over = true
    this.phase = 'over'
    const total = scoreGame(this.frames)
    if (total > this.best) {
      this.best = total
      storage.set(BEST_KEY, this.best)
    }
    this.updateHud()
    audio.play('win')
    this.showResult()
  }

  private updateHud() {
    const total = scoreGame(this.frames)
    const current = this.frames[this.frameIndex] ?? []
    this.hud.setItem(0, total)
    this.hud.setItem(1, `${Math.min(10, this.frameIndex + 1)}/10`)
    this.hud.setItem(2, Math.min(3, current.length + 1))
    this.hud.setItem(3, Math.round(this.power))
    const fill = this.root.querySelector<HTMLElement>('.bowling-power-fill')
    if (fill) fill.style.width = this.power + '%'
  }

  private updateAimStatus() {
    const status = this.root.querySelector<HTMLElement>('.bowling-status')
    if (status) status.textContent = `AIM ${this.aim.toFixed(1)} · SPIN ${this.spin.toFixed(1)}`
  }

  private showResult() {
    const box = this.overlay.el.querySelector('.bowling-over')!
    box.innerHTML = ''
    const title = document.createElement('div')
    title.className = 'bowling-over-title'
    title.textContent = 'GAME OVER'
    const desc = document.createElement('div')
    desc.className = 'bowling-over-desc'
    desc.textContent = `SCORE ${scoreGame(this.frames)}`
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