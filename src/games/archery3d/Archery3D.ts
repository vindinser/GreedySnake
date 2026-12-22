
import { GameLoop } from "../../core/loop"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  shoot,
  stepArrow,
  scoreHit,
  isFallen,
  makeWind,
  normalizeAim,
  TARGET_Z,
  TARGET_Y,
  RING_RADII,
  Arrow,
  Wind
} from "./logic"
import type { Stage, ThreeKit } from "../three-kit"

const BEST_KEY = "archery3d.best"
const CHARGE_RATE = 1.5

export default class Archery3D {
  private kit: ThreeKit
  private root: HTMLElement
  private stage!: Stage
  private loop!: GameLoop

  private scene!: InstanceType<ThreeKit["THREE"]["Scene"]>
  private camera!: InstanceType<ThreeKit["THREE"]["PerspectiveCamera"]>
  private arrowMesh!: InstanceType<ThreeKit["THREE"]["Mesh"]>
  private bowMesh!: InstanceType<ThreeKit["THREE"]["Mesh"]>
  private aimLine!: InstanceType<ThreeKit["THREE"]["Mesh"]>
  private targetGroup!: InstanceType<ThreeKit["THREE"]["Group"]>

  private wind: Wind = { x: 0 }
  private aimX = 0
  private aimY = 0
  private charging = false
  private power = 0
  private aiming = false
  private arrow: Arrow | null = null
  private score = 0
  private over = false
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.setupScene()
    this.bindInput()
    this.newRound()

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
      fov: 48,
      clear: 0x0c141f,
      bloom: { strength: 0.5, radius: 0.4, threshold: 0.62 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera

    // 地面
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ color: 0x10202c, roughness: 0.9 })
    )
    ground.rotation.x = -Math.PI / 2
    this.scene.add(ground)

    // 箭靶（同心环）
    this.targetGroup = new THREE.Group()
    this.targetGroup.position.y = TARGET_Y
    const ringColors = [0xff5a3c, 0xffd93d, 0x3ddc84, 0x4dabf7, 0xff8fab]
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(
        new THREE.CircleGeometry(RING_RADII[i], 40),
        new THREE.MeshStandardMaterial({ color: ringColors[i], roughness: 0.6, side: THREE.DoubleSide })
      )
      ring.position.z = TARGET_Z + i * 0.015 // 内环在前，避免共面遮挡
      this.targetGroup.add(ring)
    }
    // 靶架
    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.6, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x5a3a1e, roughness: 0.8 })
    )
    stand.position.set(0, 0.5, TARGET_Z)
    this.targetGroup.add(stand)
    this.scene.add(this.targetGroup)

    // 弓：YZ 平面内的圆弧（朝靶心弯曲）+ 弦
    const bowR = 0.7
    const bowCy = 0.8
    const bowCz = -0.7
    const bowPts: InstanceType<ThreeKit["THREE"]["Vector3"]>[] = []
    for (let a = -70; a <= 70; a += 10) {
      const rad = (a * Math.PI) / 180
      bowPts.push(new THREE.Vector3(0, bowCy + bowR * Math.sin(rad), bowCz + bowR * Math.cos(rad)))
    }
    const bowCurve = new THREE.CatmullRomCurve3(bowPts, false, "catmullrom", 0.5)
    const bowGeo = new THREE.TubeGeometry(bowCurve, 48, 0.05, 10, false)
    const bow = new THREE.Mesh(
      bowGeo,
      new THREE.MeshStandardMaterial({ color: 0xb98a4a, roughness: 0.5, emissive: 0x3a2410, emissiveIntensity: 0.4 })
    )
    // 弦：两 tips 之间的细条
    const stringGeo = new THREE.BoxGeometry(0.015, bowR * 2 * Math.sin((70 * Math.PI) / 180), 0.015)
    const string = new THREE.Mesh(
      stringGeo,
      new THREE.MeshStandardMaterial({ color: 0xf0f3f7, roughness: 0.7 })
    )
    string.position.set(0, bowCy, bowCz + bowR * Math.cos((70 * Math.PI) / 180))
    this.scene.add(string)
    this.bowMesh = bow
    this.scene.add(bow)

    // 瞄准线：管状弹道轨迹
    const aimMat = new THREE.MeshBasicMaterial({ color: 0x7df9ff, transparent: true, opacity: 0.9 })
    this.aimLine = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.8, 0), new THREE.Vector3(0, 0.8, 0.1)]), 2, 0.015, 6, false), aimMat)
    this.aimLine.frustumCulled = false
    this.scene.add(this.aimLine)

    // 箭（飞行中用）
    const arrowGeo = new THREE.CylinderGeometry(0.012, 0.02, 1.2, 6)
    arrowGeo.rotateX(Math.PI / 2)
    const arrowMat = new THREE.MeshStandardMaterial({ color: 0xf0f3f7, roughness: 0.4 })
    this.arrowMesh = new THREE.Mesh(arrowGeo, arrowMat)
    this.arrowMesh.visible = false
    this.scene.add(this.arrowMesh)

    const light = new THREE.DirectionalLight(0xffffff, 1.8)
    light.position.set(-2, 4, -3)
    this.scene.add(light)
    this.scene.add(new THREE.AmbientLight(0x6a8fb8, 0.7))

    this.camera.position.set(0.6, 1.0, -2.6)
    this.camera.lookAt(0, TARGET_Y, TARGET_Z)
  }

  private bindInput(): void {
    const stage = this.root.querySelector(".cn-stage")!
    const onDown = (event: Event) => {
      const pointer = event as PointerEvent
      const rect = stage.getBoundingClientRect()
      const ndcX = ((pointer.clientX - rect.left) / rect.width) * 2 - 1
      const ndcY = -((pointer.clientY - rect.top) / rect.height) * 2 + 1
      this.aimX = ndcX * 2.2
      this.aimY = ndcY * 2.2
      this.aiming = true
      this.updateAim()
    }
    const onMove = (event: Event) => {
      if (!this.aiming) return
      const pointer = event as PointerEvent
      const rect = stage.getBoundingClientRect()
      const ndcX = ((pointer.clientX - rect.left) / rect.width) * 2 - 1
      const ndcY = -((pointer.clientY - rect.top) / rect.height) * 2 + 1
      this.aimX = ndcX * 2.2
      this.aimY = ndcY * 2.2
      this.updateAim()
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

    // 按住 A 蓄力、松开射箭
    const press = (selector: string, fn: (v: boolean) => void) => {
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
    press('.cn-key[data-hold="charge"]', (v) => this.setCharging(v))
  }

  private updateAim(): void {
    if (this.arrow) return
    // 瞄准线：真实弹道轨迹（含重力下坠与风偏），与箭的飞行完全一致
    const THREE = this.kit.THREE
    const [ax, ay] = normalizeAim(this.aimX, this.aimY)
    const power = this.charging && this.power > 0.02 ? this.power : 0.5
    let traj = shoot(ax, ay, power)
    const pts: InstanceType<ThreeKit["THREE"]["Vector3"]>[] = []
    for (let i = 0; i < 24; i++) {
      pts.push(new THREE.Vector3(traj.x, traj.y, traj.z))
      traj = stepArrow(traj, 0.08, this.wind)
      if (traj.z >= TARGET_Z || traj.y < 0) break
    }
    const old = this.aimLine.geometry
    const curve = new THREE.CatmullRomCurve3(pts)
    this.aimLine.geometry = new THREE.TubeGeometry(curve, 24, 0.015, 6, false)
    if (old) old.dispose()
    this.aimLine.visible = this.aiming || this.charging
  }

  private setCharging(down: boolean): void {
    if (this.arrow) return
    this.charging = down
    if (!down && this.power > 0.02) {
      this.fire()
    } else if (!down) {
      this.power = 0
      this.updatePowerBar()
    }
  }

  private fire(): void {
    const [ax, ay] = normalizeAim(this.aimX, this.aimY)
    this.arrow = shoot(ax, ay, this.power)
    this.arrowMesh.visible = true
    this.arrowMesh.position.set(this.arrow.x, this.arrow.y, this.arrow.z)
    this.power = 0
    this.charging = false
    audio.play("hit")
    this.updatePowerBar()
    this.updateStatus()
  }

  private newRound(): void {
    this.wind = makeWind(Math.random)
    this.arrow = null
    this.arrowMesh.visible = false
    if (this.aimLine) this.aimLine.visible = false
    this.updateWind()
    this.updateStatus()
  }

  private update(dt: number): void {
    const THREE = this.kit.THREE
    if (this.charging) {
      this.power = Math.min(1, this.power + CHARGE_RATE * dt)
      this.updatePowerBar()
    }

    if (this.arrow) {
      const prev = this.arrow
      const next = stepArrow(prev, dt, this.wind)
      this.arrowMesh.position.set(next.x, next.y, next.z)
      // 箭体沿 +Z：用四元数对准速度方向
      const dir = new THREE.Vector3(next.vx, next.vy, next.vz).normalize()
      this.arrowMesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        dir
      )

      const score = scoreHit(next, prev)
      if (score !== null) {
        this.score += score
        audio.play(score >= 80 ? "coin" : "click")
        this.saveBest()
        this.arrow = null
        this.arrowMesh.visible = false
        this.updateHud()
        setTimeout(() => this.newRound(), 700)
      } else if (isFallen(next)) {
        this.arrow = null
        this.arrowMesh.visible = false
        audio.play("error")
        setTimeout(() => this.newRound(), 400)
      } else {
        this.arrow = next
      }
    }
    this.stage.render()
  }

  private updateHud(): void {
    const score = this.root.querySelector(".ar-score strong")
    if (score) score.textContent = String(this.score)
  }

  private updateWind(): void {
    const el = this.root.querySelector(".ar-wind")
    if (el) el.textContent = "风 " + (this.wind.x >= 0 ? "+" : "") + this.wind.x.toFixed(1)
  }

  private updatePowerBar(): void {
    const fill = this.root.querySelector(".ar-power-fill") as HTMLElement
    if (fill) fill.style.width = Math.round(this.power * 100) + "%"
  }

  private updateStatus(): void {
    const el = this.root.querySelector(".ar-status")
    if (el) el.textContent = this.arrow ? "箭在飞行…" : "拖动瞄准 · 按住 A 蓄力松开射箭"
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
