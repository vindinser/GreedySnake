import { GameLoop } from '../../core/loop'
import { InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createHud, createOverlay, Hud, Overlay } from '../../ui'
import type { Stage, ThreeKit } from '../three-kit'
import {
  BASE_SPEED,
  CAR_HALF,
  LANE_X,
  SPAWN_Z,
  createRace,
  stepRace,
  switchLane,
  RaceState
} from './logic'
import mountRaceConsole from './template'

const BEST_KEY = 'race3d.best'
const DIVIDER_SEGMENTS = 24
const DIVIDER_SEG_LEN = 8
const OBSTACLE_CAPACITY = 24

export default class Race3D {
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
  private carMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private dividerMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private obstacleMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private dummy!: InstanceType<ThreeKit['THREE']['Object3D']>

  private state: RaceState = createRace()
  private accelHeld = false
  private brakeHeld = false
  private over = false
  private best = 0
  private random: () => number = Math.random

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.canvas = container.querySelector<HTMLCanvasElement>('#canvas')!
    this.best = storage.get<number>(BEST_KEY, 0)

    this.hud = createHud([
      { label: 'DIST', value: 0 },
      { label: 'SPEED', value: BASE_SPEED },
      { label: 'BEST', value: this.best }
    ])
    const hudSlot = container.querySelector('#hudSlot')!
    hudSlot.innerHTML = ''
    hudSlot.appendChild(this.hud.el)

    this.overlay = createOverlay({ html: '<div class="race-over"></div>' })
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
      clear: 0x08101e,
      fov: 62,
      near: 0.1,
      far: 220,
      bloom: { strength: 0.5, radius: 0.45, threshold: 0.5 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera

    this.scene.add(new THREE.AmbientLight(0xbcd4f5, 0.9))
    const key = new THREE.DirectionalLight(0xffffff, 1.1)
    key.position.set(4, 7, 5)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0x1565c0, 0.7)
    rim.position.set(-4, 3, -6)
    this.scene.add(rim)

    const roadGeo = new THREE.PlaneGeometry(3.8, 200)
    roadGeo.rotateX(-Math.PI / 2)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x141c2a, roughness: 0.95 })
    const road = new THREE.Mesh(roadGeo, roadMat)
    road.position.z = -95
    this.scene.add(road)

    // 车道分割线：两列长段随距离滚动回收
    const dividerGeo = new THREE.BoxGeometry(0.05, 0.03, DIVIDER_SEG_LEN)
    const dividerMat = new THREE.MeshBasicMaterial({ color: 0x8fb4e8 })
    this.dividerMesh = new THREE.InstancedMesh(dividerGeo, dividerMat, DIVIDER_SEGMENTS * 2)
    this.dividerMesh.frustumCulled = false
    this.scene.add(this.dividerMesh)

    // 赛车：车身 + 驾驶舱
    const bodyGeo = new THREE.BoxGeometry(0.7, 0.3, 1.3)
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1565c0, roughness: 0.4, metalness: 0.3 })
    this.carMesh = new THREE.Mesh(bodyGeo, bodyMat)
    this.carMesh.position.y = 0.2
    const cabinGeo = new THREE.BoxGeometry(0.5, 0.24, 0.7)
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x2f80ed, roughness: 0.3, metalness: 0.4 })
    const cabin = new THREE.Mesh(cabinGeo, cabinMat)
    cabin.position.set(0, 0.47, -0.12)
    this.carMesh.add(cabin)
    this.scene.add(this.carMesh)

    // 障碍：红色路障箱
    const blockGeo = new THREE.BoxGeometry(0.9, 0.6, 0.6)
    const blockMat = new THREE.MeshStandardMaterial({ color: 0xff5a3c, roughness: 0.5 })
    this.obstacleMesh = new THREE.InstancedMesh(blockGeo, blockMat, OBSTACLE_CAPACITY)
    this.obstacleMesh.frustumCulled = false
    this.scene.add(this.obstacleMesh)

    this.dummy = new THREE.Object3D()
  }

  private setupInput() {
    this.input = new InputManager(this.root)
    this.input.onDirection((dir) => {
      if (this.over) return
      if (dir === 'left') this.state = switchLane(this.state, -1)
      else if (dir === 'right') this.state = switchLane(this.state, 1)
    })
    this.input.onSwipe(this.canvas, (dir) => {
      if (this.over) return
      if (dir === 'left') this.state = switchLane(this.state, -1)
      else if (dir === 'right') this.state = switchLane(this.state, 1)
    })

    // 掌机方向键直接绑定（按钮点击不产生键盘事件）
    const press = (selector: string, fn: () => void) => {
      const key = this.root.querySelector<HTMLElement>(selector)
      if (!key) return
      const down = (event: Event) => {
        event.preventDefault()
        fn()
      }
      key.addEventListener('pointerdown', down)
    }
    press('.cn-key[data-dir="left"]', () => {
      if (!this.over) this.state = switchLane(this.state, -1)
    })
    press('.cn-key[data-dir="right"]', () => {
      if (!this.over) this.state = switchLane(this.state, 1)
    })

    const bindHold = (selector: string, set: (v: boolean) => void) => {
      const key = this.root.querySelector<HTMLElement>(selector)
      if (!key) return
      const down = (event: PointerEvent) => {
        event.preventDefault()
        try {
          key.setPointerCapture(event.pointerId)
        } catch {
          // 合成事件没有活动指针，捕获失败不影响按住状态
        }
        set(true)
      }
      const up = (event: PointerEvent) => {
        set(false)
      }
      key.addEventListener('pointerdown', down)
      key.addEventListener('pointerup', up)
      key.addEventListener('pointercancel', up)
    }
    bindHold('.cn-key[data-hold="accel"]', (v) => { this.accelHeld = v })
    bindHold('.cn-key[data-hold="brake"]', (v) => { this.brakeHeld = v })

    const start = this.root.querySelector<HTMLElement>('.cn-key[data-action="start"]')
    if (start) {
      const down = (event: Event) => {
        event.preventDefault()
        this.reset()
      }
      start.addEventListener('pointerdown', down)
    }

    this.overlay.el.addEventListener('click', (event) => {
      if ((event.target as HTMLElement).closest('.race-btn')) this.reset()
    })
  }

  private reset() {
    this.state = createRace()
    this.accelHeld = false
    this.brakeHeld = false
    this.over = false
    this.overlay.hide()
    this.syncMeshes()
  }

  private update(dt: number) {
    if (!this.over) {
      this.state = stepRace(this.state, dt, this.random, this.accelHeld, this.brakeHeld)
      if (this.state.over) {
        this.over = true
        audio.play('boom')
        this.saveBest()
        this.overlay.el.querySelector('.race-over')!.innerHTML =
          '<h2>撞车!</h2><p>行驶 <strong>0</strong> 米</p>' +
          '<button class="race-btn" type="button">再来一局</button>'
        const p = this.overlay.el.querySelector('.race-over strong')!
        p.textContent = String(Math.floor(this.state.distance))
        this.overlay.show()
      }
    }
    this.syncMeshes()
  }

  private render() {
    this.stage.render()
  }

  private syncMeshes() {
    const { THREE } = this.kit
    const s = this.state

    this.carMesh.position.x = s.x
    this.carMesh.rotation.y = 0

    // 障碍实例
    let count = 0
    for (const o of s.obstacles) {
      if (!o.active || count >= OBSTACLE_CAPACITY) continue
      this.dummy.position.set(LANE_X[o.lane], 0.3, o.z)
      this.dummy.updateMatrix()
      this.obstacleMesh.setMatrixAt(count, this.dummy.matrix)
      count++
    }
    this.obstacleMesh.count = count
    this.obstacleMesh.instanceMatrix.needsUpdate = true

    // 车道分割线滚动
    const phase = s.distance % DIVIDER_SEG_LEN
    for (let i = 0; i < DIVIDER_SEGMENTS; i++) {
      const z = -i * DIVIDER_SEG_LEN + phase - DIVIDER_SEG_LEN / 2
      for (let side = 0; side < 2; side++) {
        const idx = i * 2 + side
        this.dummy.position.set(side === 0 ? -0.6 : 0.6, 0.015, z)
        this.dummy.updateMatrix()
        this.dividerMesh.setMatrixAt(idx, this.dummy.matrix)
      }
    }
    this.dividerMesh.instanceMatrix.needsUpdate = true

    // 相机跟随
    this.camera.position.set(s.x * 0.25, 1.1, 2.6)
    this.camera.lookAt(s.x * 0.25, 0.2, -8)

    // HUD
    this.hud.setScore([Math.floor(s.distance), Math.round(s.speed), this.best])
  }

  private saveBest() {
    const dist = Math.floor(this.state.distance)
    if (dist > this.best) {
      this.best = dist
      storage.set(BEST_KEY, dist)
    }
  }

  destroy() {
    this.loop.stop()
    this.input.destroy()
    this.stage.dispose()
    this.overlay.hide()
    this.root.innerHTML = ''
  }
}
