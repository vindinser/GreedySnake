
import { GameLoop } from "../../core/loop"
import { InputManager, Direction } from "../../core/input"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  createBalls,
  stepTable,
  isSettled,
  shoot,
  respawnCue,
  pocketedCount,
  TABLE_HALF_X,
  TABLE_HALF_Z,
  BALL_R,
  POCKETS,
  Ball
} from "./logic"
import type { Stage, ThreeKit } from "../three-kit"

const BEST_KEY = "pool3d.best"
const CHARGE_RATE = 1.5 // 每秒蓄力
const AIM_ROTATE = 2.4 // 键盘瞄准旋转速度（度/帧）

export default class Pool3D {
  private kit: ThreeKit
  private root: HTMLElement
  private stage!: Stage
  private loop!: GameLoop
  private input!: InputManager

  private scene!: InstanceType<ThreeKit["THREE"]["Scene"]>
  private camera!: InstanceType<ThreeKit["THREE"]["PerspectiveCamera"]>
  private table!: InstanceType<ThreeKit["THREE"]["Mesh"]>
  private ballMesh!: InstanceType<ThreeKit["THREE"]["InstancedMesh"]>
  private aimLine!: InstanceType<ThreeKit["THREE"]["Line"]>
  private cueStick!: InstanceType<ThreeKit["THREE"]["Mesh"]>
  private dummy!: InstanceType<ThreeKit["THREE"]["Object3D"]>
  private colorScratch!: InstanceType<ThreeKit["THREE"]["Color"]>

  private balls: Ball[] = []
  private aimX = 1
  private aimZ = 0
  private charging = false
  private power = 0
  private aiming = false // 正在拖动瞄准
  private over = false
  private score = 0
  private pocketFlash = 0
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.balls = createBalls()
    this.setupScene()
    this.bindInput()
    this.updateAimVisuals()
    this.syncBalls()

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
      fov: 45,
      clear: 0x0a1218,
      bloom: { strength: 0.5, radius: 0.4, threshold: 0.72 }
    })
    const scene = this.stage.scene
    this.scene = this.stage.scene
    this.camera = this.stage.camera

    // 桌面
    const tableGeo = new THREE.BoxGeometry((TABLE_HALF_X + 0.1) * 2, 0.06, (TABLE_HALF_Z + 0.1) * 2)
    const tableMat = new THREE.MeshStandardMaterial({ color: 0x0f5139, roughness: 0.85 })
    this.table = new THREE.Mesh(tableGeo, tableMat)
    this.table.position.y = -0.04
    this.table.receiveShadow = true
    scene.add(this.table)

    // 库边（木框）
    const railMat = new THREE.MeshStandardMaterial({ color: 0x5a3a1e, roughness: 0.7 })
    const railH = 0.09
    const mkRail = (w: number, d: number, x: number, z: number) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, railH, d), railMat)
      rail.position.set(x, railH / 2 - 0.04, z)
      scene.add(rail)
    }
    mkRail((TABLE_HALF_X + 0.1) * 2 + 0.12, 0.12, 0, -TABLE_HALF_Z - 0.06)
    mkRail((TABLE_HALF_X + 0.1) * 2 + 0.12, 0.12, 0, TABLE_HALF_Z + 0.06)
    mkRail(0.12, (TABLE_HALF_Z + 0.1) * 2, -TABLE_HALF_X - 0.06, 0)
    mkRail(0.12, (TABLE_HALF_Z + 0.1) * 2, TABLE_HALF_X + 0.06, 0)

    // 袋口（深色圆）
    const pocketMat = new THREE.MeshStandardMaterial({ color: 0x05080c, roughness: 1 })
    for (const pocket of POCKETS) {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 20), pocketMat)
      hole.position.set(pocket.x, -0.015, pocket.z)
      scene.add(hole)
    }

    // 球：InstancedMesh（16 容量）
    this.dummy = new THREE.Object3D()
    this.colorScratch = new THREE.Color()
    const ballGeo = new THREE.SphereGeometry(BALL_R, 20, 16)
    const ballMat = new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.05 })
    this.ballMesh = new THREE.InstancedMesh(ballGeo, ballMat, 16)
    this.ballMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(this.ballMesh)

    // 瞄准线
    const aimGeo = new THREE.BufferGeometry()
    aimGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3))
    const aimMat = new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.75 })
    this.aimLine = new THREE.Line(aimGeo, aimMat)
    scene.add(this.aimLine)

    // 球杆
    const stickGeo = new THREE.CylinderGeometry(0.008, 0.014, 0.66, 10)
    const stickMat = new THREE.MeshStandardMaterial({ color: 0xb98a4a, roughness: 0.5 })
    stickGeo.rotateX(Math.PI / 2) // 圆柱几何直接躺平沿 z
    this.cueStick = new THREE.Mesh(stickGeo, stickMat)
    scene.add(this.cueStick)

    // 灯光
    const light = new THREE.DirectionalLight(0xffffff, 1.4)
    light.position.set(0.6, 2.4, 1.2)
    scene.add(light)
    scene.add(new THREE.AmbientLight(0x8090a8, 0.7))

    this.camera.position.set(0, 1.45, 1.5)
    this.camera.lookAt(0, 0, 0.1)
  }

  private bindInput(): void {
    this.input = new InputManager(this.root)
    this.disposers.push(this.input.onDirection((dir: Direction) => {
      const angle = this.aimAngle()
      const next = angle + (dir === "left" ? -0.05 : dir === "right" ? 0.05 : 0)
      if (dir === "up" || dir === "down") return
      this.aimX = Math.cos(next)
      this.aimZ = Math.sin(next)
      this.updateAimVisuals()
    }))

    // 拖动瞄准：在桌面上拖动设定方向
    const stage = this.root.querySelector(".cn-stage")!
    const onDown = (event: Event) => {
      const pointer = event as PointerEvent
      if (!this.isSettledNow()) return
      this.aiming = true
      this.updateAimFromPointer(pointer)
    }
    const onMove = (event: Event) => {
      if (this.aiming) this.updateAimFromPointer(event as PointerEvent)
    }
    const onUp = () => { this.aiming = false }
    stage.addEventListener("pointerdown", onDown)
    stage.addEventListener("pointermove", onMove)
    stage.addEventListener("pointerup", onUp)
    stage.addEventListener("pointercancel", onUp)
    this.disposers.push(() => {
      stage.removeEventListener("pointerdown", onDown)
      stage.removeEventListener("pointermove", onMove)
      stage.removeEventListener("pointerup", onUp)
      stage.removeEventListener("pointercancel", onUp)
    })

    // A 按住蓄力、松开击球
    const press = (selector: string, fn: (down: boolean) => void) => {
      const key = this.root.querySelector<HTMLElement>(selector)
      if (!key) return
      const down = (event: Event) => { event.preventDefault(); fn(true) }
      const up = (event: Event) => { event.preventDefault(); fn(false) }
      key.addEventListener("pointerdown", down)
      key.addEventListener("pointerup", up)
      key.addEventListener("pointercancel", up)
      this.disposers.push(() => {
        key.removeEventListener("pointerdown", down)
        key.removeEventListener("pointerup", up)
        key.removeEventListener("pointercancel", up)
      })
    }
    press('.cn-key[data-hold="charge"]', (down) => { this.setCharging(down) })
    this.disposers.push(this.input.onHold("Space", (down) => { this.setCharging(down) }))
    this.disposers.push(this.input.onKey("Enter", () => { this.setCharging(false) }))
  }

  private aimAngle(): number {
    return Math.atan2(this.aimZ, this.aimX)
  }

  private normalizeAim(): void {
    const len = Math.sqrt(this.aimX * this.aimX + this.aimZ * this.aimZ) || 1
    this.aimX /= len
    this.aimZ /= len
  }

  private updateAimFromPointer(event: PointerEvent): void {
    const rect = this.root.querySelector(".cn-stage")!.getBoundingClientRect()
    const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1
    const ndcY = -((event.clientY - rect.top) / rect.height) * 2 + 1
    const THREE = this.kit.THREE
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera)
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BALL_R)
    const hit = new THREE.Vector3()
    if (ray.ray.intersectPlane(plane, hit)) {
      const cue = this.balls[0]
      this.aimX = hit.x - cue.x
      this.aimZ = hit.z - cue.z
      this.normalizeAim()
      this.updateAimVisuals()
    }
  }

  private setCharging(down: boolean): void {
    if (!this.isSettledNow()) return
    this.charging = down
    if (!down && this.power > 0.02) {
      this.fire()
    } else if (!down) {
      this.power = 0
      this.updatePowerBar()
    }
  }

  private fire(): void {
    const cue = this.balls[0]
    this.balls = shoot(this.balls, this.power, this.aimX, this.aimZ)
    this.power = 0
    this.charging = false
    audio.play("hit")
    this.updatePowerBar()
    this.updateAimVisuals()
  }

  private isSettledNow(): boolean {
    return isSettled(this.balls) && !this.over
  }

  private update(dt: number): void {
    if (!this.over) {
      const wasMoving = !isSettled(this.balls)
      stepTable(this.balls, dt)
      if (wasMoving && isSettled(this.balls)) {
        // 一杆结束：白球进袋则重置
        if (this.balls[0].pocketed) {
          respawnCue(this.balls)
          audio.play("error")
        }
        this.afterShot()
      }
      this.syncBalls()
    }

    if (this.charging) {
      this.power = Math.min(1, this.power + CHARGE_RATE * dt)
      this.updatePowerBar()
      this.updateAimVisuals()
    }
    this.stage.render()
  }

  private afterShot(): void {
    const pocketed = pocketedCount(this.balls)
    if (pocketed > this.score) {
      this.score = pocketed
      audio.play("coin")
    }
    this.updateHud()
    this.saveBest()
  }

  private syncBalls(): void {
    const THREE = this.kit.THREE
    this.balls.forEach((ball, i) => {
      this.dummy.position.set(ball.x, BALL_R, ball.z)
      this.dummy.scale.setScalar(ball.pocketed ? 0.001 : 1)
      this.dummy.updateMatrix()
      this.ballMesh.setMatrixAt(i, this.dummy.matrix)
      this.colorScratch.set(ball.pocketed ? 0x111111 : ball.color)
      this.ballMesh.setColorAt(i, this.colorScratch)
    })
    this.ballMesh.instanceMatrix.needsUpdate = true
    if (this.ballMesh.instanceColor) this.ballMesh.instanceColor.needsUpdate = true
  }

  private updateAimVisuals(): void {
    const THREE = this.kit.THREE
    const cue = this.balls[0]
    const len = Math.sqrt(this.aimX * this.aimX + this.aimZ * this.aimZ) || 1
    const dx = this.aimX / len
    const dz = this.aimZ / len
    const settled = this.isSettledNow()

    // 瞄准线
    const positions = this.aimLine.geometry.getAttribute("position") as InstanceType<ThreeKit["THREE"]["BufferAttribute"]>
    positions.setXYZ(0, cue.x, BALL_R, cue.z)
    positions.setXYZ(1, cue.x + dx * 0.55, BALL_R, cue.z + dz * 0.55)
    positions.needsUpdate = true
    this.aimLine.visible = settled

    // 球杆：停在白球后方，蓄力时后拉
    const pullback = this.power * 0.22
    const stickLen = 0.66
    this.cueStick.position.set(
      cue.x - dx * (BALL_R + 0.03 + pullback + stickLen / 2),
      BALL_R + 0.012,
      cue.z - dz * (BALL_R + 0.03 + pullback + stickLen / 2)
    )
    this.cueStick.rotation.y = Math.atan2(dx, dz)
    this.cueStick.visible = settled
  }

  private updatePowerBar(): void {
    const fill = this.root.querySelector(".pool-power-fill") as HTMLElement
    if (fill) fill.style.width = Math.round(this.power * 100) + "%"
  }

  private updateHud(): void {
    const score = this.root.querySelector(".pool-score strong")
    if (score) score.textContent = String(this.score)
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.score > best) storage.set(BEST_KEY, this.score)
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
