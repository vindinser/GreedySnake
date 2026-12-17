
import { GameLoop } from "../../core/loop"
import { InputManager } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  createState,
  stepTable,
  flipperTip,
  flipperPivot,
  BUMPERS,
  HALF_X,
  TABLE_H,
  BALL_R,
  BUMPER_R,
  FLIPPER_LEN,
  FLIPPER_THICK,
  START_BALLS,
  PinballState
} from "./logic"
import type { Stage, ThreeKit } from "../three-kit"

const BEST_KEY = "pinball3d.best"

export default class Pinball3D {
  private kit: ThreeKit
  private root: HTMLElement
  private stage!: Stage
  private loop!: GameLoop
  private input!: InputManager

  private scene!: InstanceType<ThreeKit["THREE"]["Scene"]>
  private camera!: InstanceType<ThreeKit["THREE"]["PerspectiveCamera"]>
  private ballMesh!: InstanceType<ThreeKit["THREE"]["InstancedMesh"]>
  private flipperL!: InstanceType<ThreeKit["THREE"]["Mesh"]>
  private flipperR!: InstanceType<ThreeKit["THREE"]["Mesh"]>
  private bumperMeshes!: InstanceType<ThreeKit["THREE"]["Mesh"]>[]
  private dummy!: InstanceType<ThreeKit["THREE"]["Object3D"]>

  private state: PinballState = createState()
  private leftHeld = false
  private rightHeld = false
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.setupScene()
    this.bindInput()

    this.loop = new GameLoop({
      update: (dt) => this.update(dt)
    })
    this.loop.start()
  }

  private setupScene(): void {
    const THREE = this.kit.THREE
    this.stage = this.kit.createStage(THREE, this.kit, {
      canvas: this.root.querySelector("canvas")!,
      observe: this.root.querySelector(".cn-stage")!,
      fov: 42,
      clear: 0x140d06,
      bloom: { strength: 0.55, radius: 0.5, threshold: 0.6 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera

    // 台面（竖直板）
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(HALF_X * 2 + 0.06, TABLE_H + 0.06, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x2a1a08, roughness: 0.85 })
    )
    table.position.set(0, TABLE_H / 2, -0.04)
    this.scene.add(table)

    // 边框（金黄）
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xffc24d, roughness: 0.4, metalness: 0.5 })
    const mkFrame = (w: number, h: number, x: number, y: number) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), frameMat)
      bar.position.set(x, y, -0.01)
      this.scene.add(bar)
    }
    mkFrame(HALF_X * 2 + 0.1, 0.05, 0, TABLE_H)
    mkFrame(HALF_X * 2 + 0.1, 0.05, 0, 0)
    mkFrame(0.05, TABLE_H, -HALF_X, TABLE_H / 2)
    mkFrame(0.05, TABLE_H, HALF_X, TABLE_H / 2)

    // 凸柱（金色圆柱 + 发光圈）
    this.bumperMeshes = []
    const bumperMat = new THREE.MeshStandardMaterial({
      color: 0xffc24d,
      emissive: 0x8a5a10,
      emissiveIntensity: 0.8,
      roughness: 0.3,
      metalness: 0.4
    })
    for (const bumper of BUMPERS) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(BUMPER_R, BUMPER_R, 0.08, 20), bumperMat)
      mesh.rotation.x = Math.PI / 2
      mesh.position.set(bumper.x, bumper.y, 0.02)
      this.scene.add(mesh)
      this.bumperMeshes.push(mesh)
    }

    // 球（InstancedMesh，容量 1）
    this.dummy = new THREE.Object3D()
    const ballGeo = new THREE.SphereGeometry(BALL_R, 20, 16)
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xf0f3f7,
      roughness: 0.15,
      metalness: 0.85
    })
    this.ballMesh = new THREE.InstancedMesh(ballGeo, ballMat, 1)
    this.ballMesh.count = 1
    this.ballMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.scene.add(this.ballMesh)

    // 挡板（两个胶囊体，绕枢轴旋转）
    const flipperGeo = new THREE.CapsuleGeometry(FLIPPER_THICK, FLIPPER_LEN - FLIPPER_THICK * 2, 6, 10)
    const flipperMat = new THREE.MeshStandardMaterial({
      color: 0xff5a3c,
      roughness: 0.4,
      metalness: 0.3,
      emissive: 0x551505,
      emissiveIntensity: 0.4
    })
    this.flipperL = new THREE.Mesh(flipperGeo, flipperMat)
    this.flipperR = new THREE.Mesh(flipperGeo, flipperMat)
    this.scene.add(this.flipperL)
    this.scene.add(this.flipperR)

    const light = new THREE.DirectionalLight(0xffffff, 2.0)
    light.position.set(0.8, 2.6, 2.4)
    this.scene.add(light)
    this.scene.add(new THREE.AmbientLight(0xffd0a0, 0.75))

    this.camera.position.set(0, TABLE_H / 2 + 0.1, 1.7)
    this.camera.lookAt(0, TABLE_H / 2, 0)
  }

  private bindInput(): void {
    this.input = new InputManager(this.root)
    this.disposers.push(this.input.onHold("KeyA", (down) => { this.leftHeld = down }))
    this.disposers.push(this.input.onHold("KeyB", (down) => { this.rightHeld = down }))

    const press = (selector: string, setter: (v: boolean) => void) => {
      const key = this.root.querySelector<HTMLElement>(selector)
      if (!key) return
      const down = (event: Event) => { event.preventDefault(); setter(true) }
      const up = (event: Event) => { event.preventDefault(); setter(false) }
      key.addEventListener("pointerdown", down)
      key.addEventListener("pointerup", up)
      key.addEventListener("pointercancel", up)
      this.disposers.push(() => {
        key.removeEventListener("pointerdown", down)
        key.removeEventListener("pointerup", up)
        key.removeEventListener("pointercancel", up)
      })
    }
    press('.cn-key[data-hold="leftflip"]', (v) => { this.leftHeld = v })
    press('.cn-key[data-hold="rightflip"]', (v) => {
      this.rightHeld = v
      if (v && this.state.over) this.restart()
    })
  }

  private update(dt: number): void {
    const prevScore = this.state.score
    stepTable(this.state, dt, this.leftHeld, this.rightHeld)
    if (this.state.score > prevScore) {
      audio.play("coin")
      this.saveBest()
    }
    if (this.state.over && !this.overShown) {
      this.overShown = true
      audio.play("lose")
    }
    this.syncMeshes()
    this.updateHud()
    this.stage.render()
  }

  private overShown = false

  private syncMeshes(): void {
    const THREE = this.kit.THREE
    // 球
    this.dummy.position.set(this.state.ballX, this.state.ballY, BALL_R)
    this.dummy.scale.setScalar(1)
    this.dummy.updateMatrix()
    this.ballMesh.setMatrixAt(0, this.dummy.matrix)
    this.ballMesh.instanceMatrix.needsUpdate = true

    // 挡板：胶囊几何沿局部 X 轴，旋转到角度
    const syncFlipper = (mesh: InstanceType<ThreeKit["THREE"]["Mesh"]>, side: "left" | "right") => {
      const pivot = flipperPivot(side)
      const angle = side === "left" ? this.state.leftFlipper : -this.state.rightFlipper
      // 胶囊长度沿局部 X，几何中心在长度一半处
      mesh.position.set(
        pivot.x + Math.cos(angle) * FLIPPER_LEN / 2,
        pivot.y + Math.sin(angle) * FLIPPER_LEN / 2,
        0.03
      )
      mesh.rotation.z = angle
    }
    syncFlipper(this.flipperL, "left")
    syncFlipper(this.flipperR, "right")
  }

  private updateHud(): void {
    const score = this.root.querySelector(".pin-score strong")
    if (score) score.textContent = String(this.state.score)
    const balls = this.root.querySelector(".pin-balls strong")
    if (balls) balls.textContent = String(Math.max(0, this.state.ballsLeft))
    const status = this.root.querySelector(".pin-status")
    if (status) {
      status.textContent = this.state.over ? "游戏结束 · 按 B 重开" : "A/B 控制左右挡板"
    }
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.state.score > best) storage.set(BEST_KEY, this.state.score)
  }

  private restart(): void {
    this.state = createState()
    this.overShown = false
    this.leftHeld = false
    this.rightHeld = false
  }

  destroy(): void {
    this.loop.stop()
    this.disposers.forEach((d) => d())
    this.disposers = []
    const THREE = this.kit.THREE
    this.scene.traverse((obj) => {
      const mesh = obj as InstanceType<ThreeKit["THREE"]["Mesh"]>
      if (mesh.geometry) mesh.geometry.dispose()
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        mats.forEach((m) => (m as InstanceType<ThreeKit["THREE"]["Material"]>).dispose())
      }
    })
    this.stage.dispose()
    this.root.innerHTML = ""
  }
}
