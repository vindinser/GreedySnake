
import { GameLoop } from "../../core/loop"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  createState,
  step,
  spawnMole,
  hitMole,
  nextSpawnInterval,
  isOver,
  HOLE_COUNT,
  Whack3DState
} from "./logic"
import type { Stage, ThreeKit } from "../three-kit"

const BEST_KEY = "whack3d.best"
const GRID_HALF = 1.5
const HOLE_R = 0.34
const MOLE_BODY_R = 0.3
const MOLE_RISE_HEIGHT = 0.6

export default class Whack3D {
  private kit: ThreeKit
  private root: HTMLElement
  private stage!: Stage
  private loop!: GameLoop

  private scene!: InstanceType<ThreeKit["THREE"]["Scene"]>
  private camera!: InstanceType<ThreeKit["THREE"]["PerspectiveCamera"]>
  private holeMesh!: InstanceType<ThreeKit["THREE"]["InstancedMesh"]>
  private dummy!: InstanceType<ThreeKit["THREE"]["Object3D"]>
  private moleGroups: InstanceType<ThreeKit["THREE"]["Group"]>[] = []
  private hitRings: { ring: InstanceType<ThreeKit["THREE"]["Mesh"]>; life: number; maxLife: number }[] = []
  private fadingMoles: { group: InstanceType<ThreeKit["THREE"]["Group"]>; scale: number }[] = []

  private state: Whack3DState = createState()
  private spawnTimer = 0.5
  private disposers: (() => void)[] = []

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.setupScene()
    this.bindInput()
    this.render()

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
      fov: 55,
      clear: 0x0a161c,
      bloom: { strength: 0.5, radius: 0.4, threshold: 0.6 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera

    // 地面
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      new THREE.MeshStandardMaterial({ color: 0x123038, roughness: 0.9 })
    )
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.02
    this.scene.add(ground)

    // 洞（暗色凹槽，InstancedMesh）
    this.dummy = new THREE.Object3D()
    const holeGeo = new THREE.CylinderGeometry(HOLE_R, HOLE_R, 0.08, 24)
    const holeMat = new THREE.MeshStandardMaterial({ color: 0x04080a, roughness: 1 })
    this.holeMesh = new THREE.InstancedMesh(holeGeo, holeMat, HOLE_COUNT)
    this.holeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.holeMesh.frustumCulled = false
    this.scene.add(this.holeMesh)

    // 地鼠模型（共享几何/材质，每个洞一个组）
    const moleModel = this.buildMole(THREE)
    for (let i = 0; i < HOLE_COUNT; i++) {
      const group = new THREE.Group()
      moleModel.children.forEach((child) => group.add(child.clone()))
      group.visible = false
      this.scene.add(group)
      this.moleGroups.push(group)
    }

    // 初始化洞位矩阵
    for (let i = 0; i < HOLE_COUNT; i++) {
      const [hx, hz] = this.holePos(i)
      this.dummy.position.set(hx, 0.04, hz)
      this.dummy.scale.setScalar(1)
      this.dummy.updateMatrix()
      this.holeMesh.setMatrixAt(i, this.dummy.matrix)
    }
    this.holeMesh.instanceMatrix.needsUpdate = true
    this.holeMesh.count = HOLE_COUNT

    // 光照
    const light = new THREE.DirectionalLight(0xffffff, 2.0)
    light.position.set(2, 4, 2)
    this.scene.add(light)
    this.scene.add(new THREE.AmbientLight(0x4a90a8, 0.8))

    // 相机拉远 + 大 FOV，让 3×3 网格完整入框
    this.camera.position.set(0, 3.6, 5.8)
    this.camera.lookAt(0, 0.3, 0)
  }

  // 地鼠建模：原点在底部，从洞里冒出更自然；锥鼻/耳朵/爪子/尾巴
  private buildMole(THREE: ThreeKit["THREE"]): InstanceType<ThreeKit["THREE"]["Group"]> {
    const group = new THREE.Group()
    const furMat = new THREE.MeshStandardMaterial({
      color: 0x7a5230,
      roughness: 0.85,
      emissive: 0x241608,
      emissiveIntensity: 0.35
    })
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x4a2f18, roughness: 0.8 })
    // 身体（原点在底部：身体中心在 y=0.15）
    const body = new THREE.Mesh(new THREE.SphereGeometry(MOLE_BODY_R, 18, 14), furMat)
    body.position.set(0, 0.15, 0)
    body.scale.set(1, 0.8, 1.3)
    group.add(body)
    // 锥形鼻子
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 10), darkMat)
    snout.rotation.x = Math.PI / 2
    snout.position.set(0, 0.17, 0.42)
    group.add(snout)
    // 眼睛
    for (const sx of [-0.12, 0.12]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), darkMat)
      eye.position.set(sx, 0.26, 0.3)
      group.add(eye)
    }
    // 耳朵
    for (const sx of [-0.18, 0.18]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), furMat)
      ear.scale.set(0.6, 1, 0.5)
      ear.position.set(sx, 0.34, 0.05)
      group.add(ear)
    }
    // 前爪
    for (const sx of [-0.2, 0.2]) {
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), furMat)
      paw.position.set(sx, 0.07, 0.3)
      group.add(paw)
    }
    // 尾巴
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), furMat)
    tail.scale.set(0.7, 0.7, 1.4)
    tail.position.set(0, 0.13, -0.32)
    group.add(tail)
    return group
  }

  private bindInput(): void {
    const stage = this.root.querySelector(".cn-stage")!
    const onTap = (event: Event) => {
      event.preventDefault()
      this.tap(event as PointerEvent)
    }
    stage.addEventListener("pointerdown", onTap)
    this.disposers.push(() => stage.removeEventListener("pointerdown", onTap))

    const press = (selector: string, fn: () => void) => {
      const key = this.root.querySelector<HTMLElement>(selector)
      if (!key) return
      const down = (event: Event) => {
        event.preventDefault()
        fn()
      }
      key.addEventListener("pointerdown", down)
      this.disposers.push(() => key.removeEventListener("pointerdown", down))
    }
    press('.cn-key[data-hold="start"]', () => this.start())
    const again = this.root.querySelector(".wh3-again") as HTMLButtonElement
    again.addEventListener("click", () => this.start())
    this.disposers.push(() => again.removeEventListener("click", () => this.start()))
  }

  private tap(event: PointerEvent): void {
    if (this.state.over) return
    const THREE = this.kit.THREE
    const rect = this.root.querySelector(".cn-stage")!.getBoundingClientRect()
    const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1
    const ndcY = -((event.clientY - rect.top) / rect.height) * 2 + 1
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera)
    // 直接对地鼠几何做射线检测（地鼠悬在洞口上方，地面交点会偏）
    for (let i = 0; i < HOLE_COUNT; i++) {
      if (!this.state.holes[i].mole) continue
      const group = this.moleGroups[i]
      if (!group.visible) continue
      const hits = ray.intersectObjects(group.children, false)
      if (hits.length > 0) {
        const next = hitMole(this.state, i)
        if (next !== this.state) {
          audio.play("place")
          this.state = next
          this.spawnHitFx(i)
          this.render()
          this.saveBest()
        }
        return
      }
    }
    audio.play("error")
  }

  // 打击效果：命中处扩散光环 + 地鼠缩小退场
  private spawnHitFx(holeId: number): void {
    const THREE = this.kit.THREE
    const [hx, hz] = this.holePos(holeId)
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.26, 0.46, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd93d, transparent: true, opacity: 1, side: THREE.DoubleSide })
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.set(hx, 0.07, hz)
    this.scene.add(ring)
    this.hitRings.push({ ring, life: 0.6, maxLife: 0.6 })

    const group = this.moleGroups[holeId]
    group.visible = true
    this.fadingMoles.push({ group, scale: 1 })
  }

  private holePos(i: number): [number, number] {
    const c = i % 3
    const r = Math.floor(i / 3)
    return [(c - 1) * 1.5, (r - 1) * 1.5]
  }

  private start(): void {
    this.state = createState()
    this.spawnTimer = 0.5
    this.fadingMoles = []
    this.hitRings.forEach((h) => {
      this.scene.remove(h.ring)
      h.ring.geometry.dispose()
      ;(h.ring.material as InstanceType<ThreeKit["THREE"]["Material"]>).dispose()
    })
    this.hitRings = []
    this.moleGroups.forEach((g) => {
      g.visible = false
      g.scale.setScalar(1)
    })
    const overlay = this.root.querySelector(".wh3-overlay") as HTMLElement | null
    if (overlay) overlay.hidden = true
    this.render()
  }

  private update(dt: number): void {
    const next = step(this.state, dt)
    if (next !== this.state) {
      this.state = next
      this.render()
    }
    if (!this.state.over) {
      this.spawnTimer -= dt
      if (this.spawnTimer <= 0) {
        this.state = spawnMole(this.state, Math.random)
        this.spawnTimer = nextSpawnInterval(this.state)
        this.renderMoles()
      }
    }
    // 地鼠退场动画
    this.fadingMoles = this.fadingMoles.filter((f) => {
      f.scale *= 0.85
      f.group.scale.setScalar(f.scale)
      if (f.scale < 0.05) {
        f.group.visible = false
        return false
      }
      return true
    })
    // 打击光环
    this.hitRings = this.hitRings.filter((h) => {
      h.life -= dt
      if (h.life <= 0) {
        this.scene.remove(h.ring)
        h.ring.geometry.dispose()
        ;(h.ring.material as InstanceType<ThreeKit["THREE"]["Material"]>).dispose()
        return false
      }
      const t = h.life / h.maxLife
      h.ring.scale.setScalar(1 + (1 - t) * 1.6)
      ;(h.ring.material as InstanceType<ThreeKit["THREE"]["MeshBasicMaterial"]>).opacity = t
      return true
    })

    if (isOver(this.state) && !this.state.over) {
      this.state = { ...this.state, over: true }
      audio.play("lose")
      const overlay = this.root.querySelector(".wh3-overlay") as HTMLElement | null
      const final = this.root.querySelector(".wh3-overlay strong") as HTMLElement | null
      if (overlay) overlay.hidden = false
      if (final) final.textContent = String(this.state.score)
    }
    this.renderMoles()
    this.stage.render()
  }

  private renderMoles(): void {
    for (let i = 0; i < HOLE_COUNT; i++) {
      const hole = this.state.holes[i]
      const group = this.moleGroups[i]
      if (hole.mole && !this.fadingMoles.some((f) => f.group === group)) {
        const [hx, hz] = this.holePos(i)
        group.position.set(hx, (hole.rise - 1) * MOLE_RISE_HEIGHT, hz)
        group.visible = true
      }
    }
  }

  private render(): void {
    const score = this.root.querySelector(".wh3-score strong")
    if (score) score.textContent = String(this.state.score)
    const combo = this.root.querySelector(".wh3-combo")
    if (combo) combo.textContent = this.state.combo > 1 ? this.state.combo + " 连击" : ""
    const time = this.root.querySelector(".wh3-time")
    if (time) time.textContent = Math.ceil(this.state.timeLeft) + "s"
    const status = this.root.querySelector(".wh3-status")
    if (status) status.textContent = this.state.over ? "按 A 重开" : "点击冒出的地鼠"
    this.renderMoles()
  }

  private saveBest(): void {
    const best = storage.get<number | null>(BEST_KEY, null)
    if (best === null || this.state.score > best) storage.set(BEST_KEY, this.state.score)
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
