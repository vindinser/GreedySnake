
import { GameLoop } from "../../core/loop"
import { audio } from "../../core/audio"
import { storage } from "../../core/storage"
import {
  spawnWave,
  stepFruit,
  removeGone,
  isSliced,
  registerSlice,
  isComboExpired,
  registerMiss,
  isGameOver,
  ComboState,
  Fruit,
  Vec3,
  FRUIT_R,
  SPAWN_Y,
  DESPAWN_Y,
  MISS_LIMIT
} from "./logic"
import type { Stage, ThreeKit } from "../three-kit"

const BEST_KEY = "fruit3d.best"
const WAVE_INTERVAL = 1.15 // 秒
const TRAIL_LIFE = 0.22 // 轨迹保留秒数
const MAX_PARTICLES = 160

export default class Fruit3D {
  private kit: ThreeKit
  private root: HTMLElement
  private stage!: Stage
  private loop!: GameLoop

  private scene!: InstanceType<ThreeKit["THREE"]["Scene"]>
  private camera!: InstanceType<ThreeKit["THREE"]["PerspectiveCamera"]>
  private fruitMeshes: InstanceType<ThreeKit["THREE"]["InstancedMesh"]>[] = []
  private stemMesh!: InstanceType<ThreeKit["THREE"]["InstancedMesh"]>
  private leafMesh!: InstanceType<ThreeKit["THREE"]["InstancedMesh"]>
  private trailLine!: InstanceType<ThreeKit["THREE"]["Line"]>
  private particles!: InstanceType<ThreeKit["THREE"]["Points"]>
  private knives: InstanceType<ThreeKit["THREE"]["Mesh"]>[] = []
  private effects: { knife: InstanceType<ThreeKit["THREE"]["Mesh"]>; life: number; maxLife: number }[] = []
  private particleActive: boolean[] = []
  private fruitMats: InstanceType<ThreeKit["THREE"]["MeshStandardMaterial"]>[] = []
  private halfMeshes: InstanceType<ThreeKit["THREE"]["InstancedMesh"]>[] = []
  private activeHalves: { mesh: InstanceType<ThreeKit["THREE"]["InstancedMesh"]>; x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number; life: number; maxLife: number; baseScale: number }[] = []
  private dummy!: InstanceType<ThreeKit["THREE"]["Object3D"]>
  private colorScratch!: InstanceType<ThreeKit["THREE"]["Color"]>

  private fruits: Fruit[] = []
  private nextId = 0
  private waveTimer = 0.6
  private score = 0
  private misses = 0
  private combo: ComboState = { count: 0, lastSliceAt: -99 }
  private elapsed = 0
  private over = false
  private trail: { pos: Vec3; at: number }[] = []
  private particleVel: number[] = []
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
      fov: 50,
      clear: 0x12081c,
      bloom: { strength: 0.8, radius: 0.6, threshold: 0.42 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera

    // 地面（暗色圆盘）
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 40),
      new THREE.MeshStandardMaterial({ color: 0x2a1230, roughness: 0.9 })
    )
    floor.rotation.x = -Math.PI / 2
    floor.position.y = SPAWN_Y - 0.34
    this.scene.add(floor)

    // 水果：六种各一个 InstancedMesh（贴图不同不能共用材质）
    this.dummy = new THREE.Object3D()
    this.colorScratch = new THREE.Color()
    const fruitGeo = new THREE.SphereGeometry(FRUIT_R, 24, 18)
    const kinds = [
      { base: "#2e9e4f", dark: "#1f7a3a", pattern: "stripes" }, // 西瓜
      { base: "#ff9433", dark: "#d97a1e", pattern: "speckle" }, // 甜橙
      { base: "#ffd93d", dark: "#e0b82a", pattern: "speckle" }, // 柠檬
      { base: "#ff4d5a", dark: "#d93848", pattern: "gradient" }, // 苹果
      { base: "#c266f5", dark: "#a24ad0", pattern: "speckle" }, // 葡萄
      { base: "#4dabf7", dark: "#3a8fd0", pattern: "speckle" }  // 蓝莓
    ]
    kinds.forEach((k) => {
      const mat = new THREE.MeshStandardMaterial({
        map: this.makeFruitTexture(k.base, k.dark, k.pattern),
        roughness: 0.5,
        metalness: 0.08,
        emissive: new THREE.Color(k.base),
        emissiveIntensity: 0.14
      })
      const mesh = new THREE.InstancedMesh(fruitGeo, mat, 8)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.frustumCulled = false
      this.scene.add(mesh)
      this.fruitMeshes.push(mesh)
      this.fruitMats.push(mat)
    })

    // 切开的半片：两个半球几何（剖面互补），每种水果复用自己的材质
    const halfGeoA = new THREE.SphereGeometry(FRUIT_R, 18, 12, 0, Math.PI)
    const halfGeoB = new THREE.SphereGeometry(FRUIT_R, 18, 12, Math.PI, Math.PI)
    this.fruitMats.forEach((mat) => {
      for (let half = 0; half < 2; half++) {
        const geo = half === 0 ? halfGeoA : halfGeoB
        const mesh = new THREE.InstancedMesh(geo, mat, 6)
        mesh.count = 0
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        mesh.frustumCulled = false
        this.scene.add(mesh)
        this.halfMeshes.push(mesh)
      }
    })

    // 果柄（棕色小柱）
    const stemGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.1, 6)
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 })
    this.stemMesh = new THREE.InstancedMesh(stemGeo, stemMat, 24)
    this.stemMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.stemMesh.frustumCulled = false
    this.scene.add(this.stemMesh)

    // 叶片（压扁的椭球）
    const leafGeo = new THREE.SphereGeometry(0.075, 12, 10)
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4dbf58, roughness: 0.65, emissive: 0x1a4d20, emissiveIntensity: 0.25 })
    this.leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, 24)
    this.leafMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.leafMesh.frustumCulled = false
    this.scene.add(this.leafMesh)

    // 切痕轨迹线（最多 32 点）
    const trailGeo = new THREE.BufferGeometry()
    trailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(96), 3))
    const trailMat = new THREE.LineBasicMaterial({ color: 0xe84cff, transparent: true, opacity: 0.9 })
    this.trailLine = new THREE.Line(trailGeo, trailMat)
    this.trailLine.frustumCulled = false
    this.scene.add(this.trailLine)

    // 切片粒子
    const particleGeo = new THREE.BufferGeometry()
    const particlePos = new Float32Array(MAX_PARTICLES * 3)
    for (let i = 0; i < MAX_PARTICLES; i++) particlePos[i * 3 + 1] = -10
    const particleCol = new Float32Array(MAX_PARTICLES * 3)
    particleGeo.setAttribute("position", new THREE.BufferAttribute(particlePos, 3))
    particleGeo.setAttribute("color", new THREE.BufferAttribute(particleCol, 3))
    const particleMat = new THREE.PointsMaterial({
      size: 0.07,
      transparent: true,
      opacity: 0.95,
      vertexColors: true
    })
    this.particles = new THREE.Points(particleGeo, particleMat)
    this.particles.frustumCulled = false
    this.scene.add(this.particles)
    this.particleVel = new Array(MAX_PARTICLES * 3).fill(0)
    this.particleActive = new Array(MAX_PARTICLES).fill(false)

    // 背景漂浮微尘（纵深氛围）
    const moteGeo = new THREE.BufferGeometry()
    const motePos = new Float32Array(90 * 3)
    for (let i = 0; i < 90; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 7
      motePos[i * 3 + 1] = Math.random() * 3.4 - 1.2
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 4 - 1.5
    }
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3))
    const moteMat = new THREE.PointsMaterial({ color: 0xb08ad8, size: 0.03, transparent: true, opacity: 0.5 })
    const motes = new THREE.Points(moteGeo, moteMat)
    motes.frustumCulled = false
    this.scene.add(motes)

    // 刀光池（切水果特效）
    const bladeGeo = new THREE.BoxGeometry(0.028, 0.028, 0.62)
    const bladeMat = new THREE.MeshBasicMaterial({ color: 0xf2ecff, transparent: true, opacity: 0 })
    const glowGeo = new THREE.BoxGeometry(0.07, 0.07, 0.66)
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xe84cff, transparent: true, opacity: 0 })
    for (let i = 0; i < 6; i++) {
      const group = new THREE.Group()
      const blade = new THREE.Mesh(bladeGeo, bladeMat)
      const glow = new THREE.Mesh(glowGeo, glowMat)
      group.add(blade)
      group.add(glow)
      group.visible = false
      this.scene.add(group)
      this.knives.push(group as unknown as InstanceType<ThreeKit["THREE"]["Mesh"]>)
    }

    const key = new THREE.DirectionalLight(0xffffff, 2.2)
    key.position.set(1.2, 3.2, 2.2)
    this.scene.add(key)
    const fill = new THREE.DirectionalLight(0x8fb8ff, 0.55)
    fill.position.set(-2, 1.2, 1.4)
    this.scene.add(fill)
    this.scene.add(new THREE.AmbientLight(0x9050a8, 1.05))

    this.camera.position.set(0, 0.55, 3.0)
    this.camera.lookAt(0, 0.35, 0)
  }

  private bindInput(): void {
    const stage = this.root.querySelector(".cn-stage")!
    const onDown = (event: Event) => {
      event.preventDefault()
      this.addTrailPoint(event as PointerEvent)
    }
    const onMove = (event: Event) => {
      if ((event as PointerEvent).buttons === 0 && this.trail.length === 0) return
      this.addTrailPoint(event as PointerEvent)
    }
    const onUp = () => { /* 轨迹自然过期 */ }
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

    const restartKey = this.root.querySelector<HTMLElement>('.cn-key[data-hold="restart"]')
    if (restartKey) {
      const down = (event: Event) => {
        event.preventDefault()
        if (this.over) this.restart()
      }
      restartKey.addEventListener("pointerdown", down)
      this.disposers.push(() => restartKey.removeEventListener("pointerdown", down))
    }
  }

  private addTrailPoint(event: PointerEvent): void {
    const rect = this.root.querySelector(".cn-stage")!.getBoundingClientRect()
    const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1
    const ndcY = -((event.clientY - rect.top) / rect.height) * 2 + 1
    const THREE = this.kit.THREE
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera)
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
    const hit = new THREE.Vector3()
    if (ray.ray.intersectPlane(plane, hit)) {
      this.trail.push({ pos: { x: hit.x, y: hit.y, z: hit.z }, at: this.elapsed })
      if (this.trail.length > 32) this.trail.shift()
      this.trySlice()
    }
  }

  private trySlice(): void {
    if (this.trail.length < 2) return
    const cam: Vec3 = { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z }
    const recent = this.trail.slice(-2)
    const p1 = recent[0].pos
    const p2 = recent[1].pos
    let slicedAny = false
    for (const fruit of this.fruits) {
      if (isSliced(fruit, cam, p1, p2)) {
        fruit.sliced = true
        slicedAny = true
        const dx = p2.x - p1.x
        const dz = p2.z - p1.z
        this.sliceFx(fruit, dx, dz)
      }
    }
    if (slicedAny) {
      const recent = this.trail.slice(-2)
      if (recent.length === 2) this.spawnSlash(recent[0].pos, recent[1].pos)
      const gained = registerSlice(this.combo, this.elapsed)
      this.score += gained
      audio.play("place")
      this.updateHud()
      this.saveBest()
    }
  }

  // 切开特效：两半飞开 + 本色果汁
  private sliceFx(fruit: Fruit, dirX: number, dirZ: number): void {
    // 两个半片朝垂直于切痕方向飞开
    const perpX = -dirZ
    const perpZ = dirX
    for (let half = 0; half < 2; half++) {
      const mesh = this.halfMeshes.find((m) => m.count === 0)
      if (!mesh) break
      const sign = half === 0 ? 1 : -1
      mesh.count = 1
      this.dummy.position.set(fruit.x, fruit.y, fruit.z)
      this.dummy.rotation.set(fruit.spin * 0.4, fruit.spin, 0)
      this.dummy.scale.set(fruit.scale * (1 - half * 0.12), fruit.scale * 0.92, fruit.scale)
      this.dummy.updateMatrix()
      mesh.setMatrixAt(0, this.dummy.matrix)
      mesh.instanceMatrix.needsUpdate = true
      this.activeHalves.push({
        mesh,
        x: fruit.x,
        y: fruit.y,
        z: fruit.z,
        vx: perpX * sign * (0.9 + Math.random() * 0.5),
        vy: 1.2 + Math.random() * 0.8,
        vz: perpZ * sign * (0.9 + Math.random() * 0.5),
        spin: (Math.random() - 0.5) * 8,
        life: 0.85,
        maxLife: 0.85,
        baseScale: fruit.scale
      })
    }

    // 本色果汁粒子
    const positions = this.particles.geometry.getAttribute("position") as InstanceType<ThreeKit["THREE"]["BufferAttribute"]>
    const colors = this.particles.geometry.getAttribute("color") as InstanceType<ThreeKit["THREE"]["BufferAttribute"]>
    const c = new (this.kit.THREE as unknown as { Color: new (hex: string) => { r: number; g: number; b: number } }).Color(fruit.color)
    let placed = 0
    for (let i = 0; i < MAX_PARTICLES && placed < 16; i++) {
      if (this.particleActive[i]) continue
      positions.setXYZ(i, fruit.x, fruit.y, fruit.z)
      colors.setXYZ(i, c.r, c.g, c.b)
      this.particleVel[i * 3] = (Math.random() - 0.5) * 2.8
      this.particleVel[i * 3 + 1] = Math.random() * 2.6
      this.particleVel[i * 3 + 2] = (Math.random() - 0.5) * 2.8
      this.particleActive[i] = true
      placed++
    }
    positions.needsUpdate = true
    colors.needsUpdate = true
  }

  // 刀光：沿切痕方向划过
  private spawnSlash(p1: Vec3, p2: Vec3): void {
    const knife = this.knives.find((k) => !k.visible)
    if (!knife) return
    const midX = (p1.x + p2.x) / 2
    const midY = (p1.y + p2.y) / 2
    const midZ = (p1.z + p2.z) / 2
    knife.position.set(midX, midY, midZ)
    const dx = p2.x - p1.x
    const dy = p2.y - p1.y
    const dz = p2.z - p1.z
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
    const THREE = this.kit.THREE
    knife.lookAt(new THREE.Vector3(midX + dx / len, midY + dy / len, midZ + dz / len))
    knife.scale.set(1, 1, 1)
    knife.visible = true
    this.effects.push({ knife, life: 0.2, maxLife: 0.2 })
  }

  private updateEffects(dt: number): void {
    this.effects = this.effects.filter((effect) => {
      effect.life -= dt
      if (effect.life <= 0) {
        effect.knife.visible = false
        return false
      }
      const t = effect.life / effect.maxLife
      const blade = effect.knife.children[0] as InstanceType<ThreeKit["THREE"]["Mesh"]>
      const glow = effect.knife.children[1] as InstanceType<ThreeKit["THREE"]["Mesh"]>
      ;(blade.material as InstanceType<ThreeKit["THREE"]["MeshBasicMaterial"]>).opacity = t * 0.95 + 0.05
      ;(glow.material as InstanceType<ThreeKit["THREE"]["MeshBasicMaterial"]>).opacity = t * 0.55
      const stretch = 0.7 + (1 - t) * 0.9
      effect.knife.scale.set(stretch, 1, 1)
      return true
    })
  }

  private update(dt: number): void {
    this.elapsed += dt
    if (!this.over) {
      // 出题波
      this.waveTimer -= dt
      if (this.waveTimer <= 0) {
        this.fruits.push(...spawnWave(Math.random, this.nextId, 0))
        this.nextId += 4
        this.waveTimer = WAVE_INTERVAL
      }

      // 步进与清理：只有「落底且未切」才算漏切
      for (const fruit of this.fruits) stepFruit(fruit, dt)
      let missed = 0
      this.fruits = this.fruits.filter((fruit) => {
        if (fruit.sliced) return false
        if (fruit.y < DESPAWN_Y) {
          missed++
          return false
        }
        return true
      })
      if (missed > 0) {
        this.misses = registerMiss(this.misses)
        this.combo.count = 0
        audio.play("error")
        this.updateHud()
        if (isGameOver(this.misses)) {
          this.over = true
          audio.play("lose")
          this.showGameOver()
        }
      }

      if (isComboExpired(this.combo, this.elapsed)) this.combo.count = 0
      this.updateCombo()
    }

    this.syncFruits()
    this.updateTrail(dt)
    this.updateParticles(dt)
    this.updateEffects(dt)
    this.updateHalves(dt)
    this.stage.render()
  }

  // 程序化水果贴图：基色 + 暗纹（条纹/斑点/渐变）+ 顶部高光
  private makeFruitTexture(base: string, dark: string, pattern: string): InstanceType<ThreeKit["THREE"]["CanvasTexture"]> {
    const THREE = this.kit.THREE
    const size = 128
    const canvas = document.createElement("canvas")
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext("2d")!

    // 基色
    ctx.fillStyle = base
    ctx.fillRect(0, 0, size, size)

    if (pattern === "stripes") {
      // 西瓜：粗弯条纹（深浅两遍画出层次）
      ctx.strokeStyle = dark
      ctx.lineWidth = 11
      for (let x = 10; x < size; x += 22) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        for (let y = 0; y <= size; y += 12) {
          ctx.lineTo(x + Math.sin(y / 11) * 5, y)
        }
        ctx.stroke()
      }
      ctx.strokeStyle = "rgba(20,80,30,0.55)"
      ctx.lineWidth = 4
      for (let x = 15; x < size; x += 22) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        for (let y = 0; y <= size; y += 12) {
          ctx.lineTo(x + Math.sin(y / 11) * 5, y)
        }
        ctx.stroke()
      }
    } else if (pattern === "speckle") {
      // 表皮斑点（大中小三层）
      for (let i = 0; i < 130; i++) {
        const x = Math.random() * size
        const y = Math.random() * size
        const r = 1.5 + Math.random() * 3.6
        ctx.fillStyle = Math.random() < 0.55 ? dark : "rgba(255,255,255,0.18)"
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
      // 细高光颗粒
      for (let i = 0; i < 50; i++) {
        const x = Math.random() * size
        const y = Math.random() * size
        ctx.fillStyle = "rgba(255,255,255,0.3)"
        ctx.beginPath()
        ctx.arc(x, y, 0.8 + Math.random() * 1.2, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // 中色调斑（果皮自然不均）
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * size
      const y = Math.random() * size
      const r = 6 + Math.random() * 10
      ctx.fillStyle = "rgba(255,255,255,0.06)"
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }

    // 底部阴影（果蒂一侧更暗）
    const shade = ctx.createLinearGradient(0, size * 0.45, 0, size)
    shade.addColorStop(0, "rgba(0,0,0,0)")
    shade.addColorStop(1, "rgba(0,0,0,0.32)")
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, size, size)

    // 顶部高光（球面立体感）
    const grad = ctx.createRadialGradient(size * 0.34, size * 0.28, 3, size * 0.5, size * 0.5, size * 0.64)
    grad.addColorStop(0, "rgba(255,255,255,0.5)")
    grad.addColorStop(0.5, "rgba(255,255,255,0.1)")
    grad.addColorStop(1, "rgba(0,0,0,0.18)")
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)

    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    return texture
  }

  private syncFruits(): void {
    const THREE = this.kit.THREE
    // 六种水果各归各的 mesh
    const perKind: number[][] = [[], [], [], [], [], []]
    for (const fruit of this.fruits) perKind[fruit.kind].push(fruit.id)
    this.fruitMeshes.forEach((mesh, kind) => {
      const fruits = this.fruits.filter((f) => f.kind === kind)
      const n = Math.min(fruits.length, 8)
      mesh.count = n
      for (let i = 0; i < 8; i++) {
        if (i < n) {
          const fruit = fruits[i]
          this.dummy.position.set(fruit.x, fruit.y, fruit.z)
          this.dummy.rotation.set(fruit.spin * 0.4, fruit.spin, 0)
          this.dummy.scale.set(fruit.scale, fruit.scale * 0.92, fruit.scale)
          this.dummy.updateMatrix()
          mesh.setMatrixAt(i, this.dummy.matrix)
        } else {
          this.dummy.position.set(0, -10, 0)
          this.dummy.scale.setScalar(0.001)
          this.dummy.updateMatrix()
          mesh.setMatrixAt(i, this.dummy.matrix)
        }
      }
      mesh.instanceMatrix.needsUpdate = true
    })

    // 果柄与叶片跟随每颗水果
    const live = this.fruits.filter((f) => !f.sliced)
    this.stemMesh.count = Math.min(live.length, 24)
    this.leafMesh.count = Math.min(live.length, 24)
    for (let i = 0; i < 24; i++) {
      const fruit = live[i]
      if (fruit) {
        const top = fruit.y + FRUIT_R * fruit.scale * 0.92
        this.dummy.position.set(fruit.x, top + 0.05, fruit.z)
        this.dummy.rotation.set(0, fruit.spin, 0)
        this.dummy.scale.setScalar(1)
        this.dummy.updateMatrix()
        this.stemMesh.setMatrixAt(i, this.dummy.matrix)
        this.dummy.position.set(fruit.x + 0.03, top + 0.028, fruit.z - 0.02)
        this.dummy.rotation.set(Math.PI / 2.4, fruit.spin * 0.6, 0.5)
        this.dummy.scale.set(1.15, 0.5, 1.8)
        this.dummy.updateMatrix()
        this.leafMesh.setMatrixAt(i, this.dummy.matrix)
      } else {
        this.dummy.position.set(0, -10, 0)
        this.dummy.scale.setScalar(0.001)
        this.dummy.updateMatrix()
        this.stemMesh.setMatrixAt(i, this.dummy.matrix)
        this.leafMesh.setMatrixAt(i, this.dummy.matrix)
      }
    }
    this.stemMesh.instanceMatrix.needsUpdate = true
    this.leafMesh.instanceMatrix.needsUpdate = true
  }

  private updateHalves(dt: number): void {
    this.activeHalves = this.activeHalves.filter((half) => {
      half.life -= dt
      if (half.life <= 0) {
        half.mesh.count = 0
        half.mesh.instanceMatrix.needsUpdate = true
        return false
      }
      half.vy -= 5.2 * dt
      half.x += half.vx * dt
      half.y += half.vy * dt
      half.z += half.vz * dt
      half.spin += dt * 6
      const t = half.life / half.maxLife
      this.dummy.position.set(half.x, half.y, half.z)
      this.dummy.rotation.set(half.spin * 0.4, half.spin, 0)
      this.dummy.scale.set(half.baseScale * (0.4 + t * 0.6) * 1.05, half.baseScale * 0.92, half.baseScale * (0.4 + t * 0.6) * 1.05)
      this.dummy.updateMatrix()
      half.mesh.setMatrixAt(0, this.dummy.matrix)
      half.mesh.instanceMatrix.needsUpdate = true
      return true
    })
  }

  private updateTrail(dt: number): void {
    const THREE = this.kit.THREE
    this.trail = this.trail.filter((t) => this.elapsed - t.at < TRAIL_LIFE)
    const positions = this.trailLine.geometry.getAttribute("position") as InstanceType<ThreeKit["THREE"]["BufferAttribute"]>
    const n = Math.min(this.trail.length, 32)
    for (let i = 0; i < 32; i++) {
      if (i < n) {
        positions.setXYZ(i, this.trail[i].pos.x, this.trail[i].pos.y, this.trail[i].pos.z)
      } else {
        positions.setXYZ(i, 0, -10, 0)
      }
    }
    positions.needsUpdate = true
    this.trailLine.geometry.setDrawRange(0, n)
  }

  private updateParticles(dt: number): void {
    const THREE = this.kit.THREE
    const positions = this.particles.geometry.getAttribute("position") as InstanceType<ThreeKit["THREE"]["BufferAttribute"]>
    let dirty = false
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (!this.particleActive[i]) continue
      dirty = true
      const vx = this.particleVel[i * 3]
      const x = positions.getX(i) + vx * dt
      const y = positions.getY(i) + this.particleVel[i * 3 + 1] * dt - 4.9 * dt * dt
      const z = positions.getZ(i) + this.particleVel[i * 3 + 2] * dt
      positions.setXYZ(i, x, y, z)
      this.particleVel[i * 3 + 1] -= 9.8 * dt
      if (y < SPAWN_Y - 0.4) {
        positions.setXYZ(i, 0, -10, 0)
        this.particleVel[i * 3] = 0
        this.particleVel[i * 3 + 1] = 0
        this.particleVel[i * 3 + 2] = 0
        this.particleActive[i] = false
      }
    }
    if (dirty) positions.needsUpdate = true
  }

  private updateCombo(): void {
    const el = this.root.querySelector(".fruit-combo")
    if (el) el.textContent = this.combo.count > 1 ? this.combo.count + " 连击!" : ""
  }

  private updateHud(): void {
    const score = this.root.querySelector(".fruit-score strong")
    if (score) score.textContent = String(this.score)
    const miss = this.root.querySelector(".fruit-miss strong")
    if (miss) miss.textContent = String(Math.min(this.misses, MISS_LIMIT))
  }

  private showGameOver(): void {
    this.root.querySelectorAll(".fruit-over").forEach((el) => el.remove())
    const screen = this.root.querySelector(".cn-screen")!
    const overlay = document.createElement("div")
    overlay.className = "fruit-over"
    overlay.innerHTML =
      '<div class="fruit-over-content">' +
      "<h2>游戏结束</h2>" +
      "<p>得分 " + this.score + " · 漏切 " + this.misses + " 颗</p>" +
      '<button class="fruit-btn" type="button">再来一局</button>' +
      "</div>"
    screen.insertBefore(overlay, this.root.querySelector(".cn-stage"))
    overlay.querySelector("button")!.addEventListener("click", () => {
      overlay.remove()
      this.restart()
    })
    this.disposers.push(() => overlay.remove())
  }

  private restart(): void {
    this.root.querySelectorAll(".fruit-over").forEach((el) => el.remove())
    this.fruits = []
    this.score = 0
    this.misses = 0
    this.combo = { count: 0, lastSliceAt: -99 }
    this.waveTimer = 0.6
    this.over = false
    this.trail = []
    this.updateHud()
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
