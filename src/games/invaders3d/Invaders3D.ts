import { GameLoop } from '../../core/loop'
import { InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createButton, createHud, createOverlay, Hud, Overlay } from '../../ui'
import type { Stage, ThreeKit } from '../three-kit'
import {
  BULLET_SPEED,
  ENEMY_BULLET_SPEED,
  ENEMY_RADIUS,
  FIRE_COOLDOWN,
  FORMATION_Z,
  MAX_BULLETS,
  PLAYER_RADIUS,
  PLAYER_Z,
  ROW_SPACING,
  SHIELD_MAX,
  bulletHits,
  enemyPosition,
  enemyScore,
  enemyStep,
  formationSpeed,
  isLose,
  pickShooter,
  resolveBulletHits,
  shieldActive,
  shieldRemaining,
  stepBullet,
  stepPlayer,
  waveSpawn,
  type Bullet,
  type Enemy,
  type Formation,
  type WaveConfig
} from './logic'

const BEST_KEY = 'invaders3d.best'
const MAX_ENEMIES = 28
const MAX_PARTICLES = 240
const START_LIVES = 3
const PLAYER_Y = 0.7
const SHIELD_RADIUS = 1.15

interface Particle {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  life: number
  maxLife: number
}

export default class Invaders3D {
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
  private shieldMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private shieldWire!: InstanceType<ThreeKit['THREE']['Mesh']>
  private enemyMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private bulletMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private enemyBulletMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private particlePoints!: InstanceType<ThreeKit['THREE']['Points']>
  private particlePositions!: Float32Array
  private dummy!: InstanceType<ThreeKit['THREE']['Object3D']>
  private colorScratch!: InstanceType<ThreeKit['THREE']['Color']>

  private config: WaveConfig = waveSpawn(1)
  private formation: Formation = { x: 0, z: FORMATION_Z, dir: 1 }
  private alive: Enemy[] = []
  private bullets: Bullet[] = []
  private enemyBullets: Bullet[] = []
  private particles: Particle[] = []
  private playerX = 0
  private shieldEnergy = SHIELD_MAX
  private score = 0
  best = 0
  private lives = START_LIVES
  private wave = 1
  private over = false
  private fireCooldown = 0
  private enemyFireTimer = 1.2
  private shake = 0
  private elapsed = 0
  private moveLeft = false
  private moveRight = false
  private fireHeld = false
  private shieldHeld = false

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.canvas = container.querySelector<HTMLCanvasElement>('#canvas')!
    this.best = storage.get<number>(BEST_KEY, 0)

    this.hud = createHud([
      { label: 'SCORE', value: 0 },
      { label: 'WAVE', value: 1 },
      { label: 'LIVES', value: START_LIVES },
      { label: 'BEST', value: this.best }
    ])
    const hudSlot = container.querySelector('#hudSlot')!
    hudSlot.innerHTML = ''
    hudSlot.appendChild(this.hud.el)

    this.overlay = createOverlay({ html: '<div class="iv-over"></div>' })
    container.querySelector('.cn-stage')!.appendChild(this.overlay.el)

    this.setupThree()
    this.setupInput()
    this.loop = new GameLoop({ update: dt => this.update(dt), render: () => this.render() })
    this.reset()
    this.loop.start()
  }

  // ========== three.js 场景 ==========
  private setupThree() {
    const { THREE } = this.kit
    const stageElement = this.root.querySelector<HTMLElement>('.cn-stage')!
    this.stage = this.kit.createStage(THREE, this.kit, {
      canvas: this.canvas,
      observe: stageElement,
      clear: 0x0a0410,
      fov: 55,
      near: 0.1,
      far: 90,
      bloom: { strength: 0.68, radius: 0.5, threshold: 0.32 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera
    this.scene.fog = new THREE.Fog(0x0a0410, 22, 56)
    this.camera.position.set(0, 6.9, PLAYER_Z + 11)
    this.camera.lookAt(0, 0.3, -5.5)

    this.scene.add(new THREE.AmbientLight(0x9a86c8, 1.05))
    const key = new THREE.DirectionalLight(0xffffff, 1.35)
    key.position.set(6, 14, 9)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0xff3ea5, 0.7)
    rim.position.set(-9, 6, -12)
    this.scene.add(rim)

    // 地面与轨道网格
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x150a22, roughness: 0.92, metalness: 0.08 })
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(52, 62), groundMat)
    ground.rotation.x = -Math.PI / 2
    ground.position.z = -4
    this.scene.add(ground)

    const grid = new THREE.GridHelper(60, 30, 0xff3ea5, 0x2b1745)
    grid.position.set(0, 0.02, -4)
    this.scene.add(grid)

    // 玩家：锥体朝向敌方（-z）
    const shipGeo = new THREE.ConeGeometry(0.5, 1.5, 8)
    shipGeo.rotateX(-Math.PI / 2)
    const shipMat = new THREE.MeshStandardMaterial({
      color: 0xe8fbff,
      emissive: 0x35e0d0,
      emissiveIntensity: 0.6,
      flatShading: true,
      metalness: 0.3,
      roughness: 0.35
    })
    this.playerMesh = new THREE.Mesh(shipGeo, shipMat)
    this.playerMesh.position.set(0, PLAYER_Y, PLAYER_Z)
    this.scene.add(this.playerMesh)

    // 护盾：半透明球 + 线框
    const shieldGeo = new THREE.SphereGeometry(SHIELD_RADIUS, 20, 14)
    this.shieldMesh = new THREE.Mesh(shieldGeo, new THREE.MeshBasicMaterial({
      color: 0xff3ea5,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }))
    this.shieldMesh.position.set(0, PLAYER_Y, PLAYER_Z)
    this.shieldMesh.visible = false
    this.scene.add(this.shieldMesh)

    this.shieldWire = new THREE.Mesh(
      new THREE.SphereGeometry(SHIELD_RADIUS * 1.05, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xff8ed2, wireframe: true, transparent: true, opacity: 0.24 })
    )
    this.shieldWire.position.copy(this.shieldMesh.position)
    this.shieldWire.visible = false
    this.scene.add(this.shieldWire)

    // 敌方编队
    const enemyGeo = new THREE.OctahedronGeometry(ENEMY_RADIUS, 0)
    const enemyMat = new THREE.MeshStandardMaterial({
      color: 0xff3ea5,
      emissive: 0x8a1250,
      emissiveIntensity: 0.9,
      flatShading: true,
      metalness: 0.3,
      roughness: 0.45
    })
    this.enemyMesh = new THREE.InstancedMesh(enemyGeo, enemyMat, MAX_ENEMIES)
    this.enemyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.enemyMesh.frustumCulled = false
    this.scene.add(this.enemyMesh)

    // 玩家子弹
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0xfff4c2 })
    this.bulletMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 1.2), bulletMat, MAX_BULLETS)
    this.bulletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.bulletMesh.frustumCulled = false
    this.scene.add(this.bulletMesh)

    // 敌方子弹
    const enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xfff07a })
    this.enemyBulletMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.26, 10, 8), enemyBulletMat, MAX_BULLETS
    )
    this.enemyBulletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.enemyBulletMesh.frustumCulled = false
    this.scene.add(this.enemyBulletMesh)

    // 爆炸粒子
    this.particlePositions = new Float32Array(MAX_PARTICLES * 3)
    const particleGeo = new THREE.BufferGeometry()
    particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3))
    this.particlePoints = new THREE.Points(particleGeo, new THREE.PointsMaterial({
      color: 0xffb8e4,
      size: 0.28,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }))
    this.particlePoints.frustumCulled = false
    this.scene.add(this.particlePoints)

    this.dummy = new THREE.Object3D()
    this.colorScratch = new THREE.Color()
  }

  // ========== 输入 ==========
  private setupInput() {
    this.input = new InputManager(document)
    this.input.onHold('ArrowLeft', down => { this.moveLeft = down })
    this.input.onHold('KeyA', down => { this.moveLeft = down })
    this.input.onHold('ArrowRight', down => { this.moveRight = down })
    this.input.onHold('KeyD', down => { this.moveRight = down })
    this.input.onHold('Space', down => { this.fireHeld = down })
    this.input.onHold('KeyJ', down => { this.fireHeld = down })
    this.input.onHold('ShiftLeft', down => { this.shieldHeld = down })
    this.input.onHold('ShiftRight', down => { this.shieldHeld = down })
    this.input.onHold('KeyK', down => { this.shieldHeld = down })
    this.input.onKey('Enter', () => {
      if (this.over) this.reset()
    })
    this.bindConsoleKeys()
  }

  // 掌机按键：按住语义，指针捕获保证手指滑出也能收到抬起
  private bindConsoleKeys() {
    const bind = (selector: string, action: string) => {
      const keys = this.root.querySelectorAll<HTMLElement>(selector)
      keys.forEach(key => {
        const press = (event: Event) => {
          event.preventDefault()
          const pointer = event as PointerEvent
          if (key.setPointerCapture && typeof pointer.pointerId === 'number') {
            try { key.setPointerCapture(pointer.pointerId) } catch (error) { /* 环境不支持则忽略 */ }
          }
          this.setHold(action, true)
          key.classList.add('is-down')
        }
        const release = (event: Event) => {
          event.preventDefault()
          this.setHold(action, false)
          key.classList.remove('is-down')
        }
        key.addEventListener('pointerdown', press)
        key.addEventListener('pointerup', release)
        key.addEventListener('pointercancel', release)
        key.addEventListener('pointerleave', release)
      })
    }
    bind('.cn-key[data-dir="left"]', 'left')
    bind('.cn-key[data-dir="right"]', 'right')
    bind('.cn-key[data-hold="fire"]', 'fire')
    bind('.cn-key[data-hold="shield"]', 'shield')
  }

  private setHold(action: string, down: boolean) {
    if (action === 'left') this.moveLeft = down
    else if (action === 'right') this.moveRight = down
    else if (action === 'fire') this.fireHeld = down
    else if (action === 'shield') this.shieldHeld = down
  }

  // ========== 开局 / 波次 ==========
  private reset() {
    this.score = 0
    this.lives = START_LIVES
    this.wave = 1
    this.over = false
    this.playerX = 0
    this.shieldEnergy = SHIELD_MAX
    this.bullets = []
    this.enemyBullets = []
    this.particles = []
    this.fireCooldown = 0
    this.shake = 0
    this.elapsed = 0
    this.overlay.hide()
    this.startWave()
    this.updateHud()
  }

  private startWave() {
    this.config = waveSpawn(this.wave)
    this.formation = { x: 0, z: FORMATION_Z, dir: this.wave % 2 === 0 ? -1 : 1 }
    this.alive = []
    for (let row = 0; row < this.config.rows; row++) {
      for (let col = 0; col < this.config.cols; col++) {
        this.alive.push({ col, row })
      }
    }
    this.enemyBullets = []
    // 开局给一点缓冲：第一发敌弹不要和入场同时到达
    this.enemyFireTimer = this.config.fireInterval * 1.5
    this.applyEnemyColors()
  }

  // 每一行一个色调，便于在纵深里分辨行列
  private applyEnemyColors() {
    for (let i = 0; i < this.alive.length; i++) {
      const row = this.alive[i].row
      this.colorScratch.setHex(row % 2 === 0 ? 0xff3ea5 : 0xa855f7)
      this.enemyMesh.setColorAt(i, this.colorScratch)
    }
    if (this.enemyMesh.instanceColor) this.enemyMesh.instanceColor.needsUpdate = true
  }

  // ========== 开火 ==========
  private fire() {
    if (this.over || this.fireCooldown > 0) return
    if (this.bullets.length >= MAX_BULLETS) return
    this.bullets.push({ x: this.playerX, z: PLAYER_Z - 1.1, vz: -BULLET_SPEED })
    this.fireCooldown = FIRE_COOLDOWN
    audio.play('laser')
  }

  // ========== 每帧更新 ==========
  private update(dt: number) {
    if (this.over) {
      this.updateParticles(dt)
      return
    }
    this.elapsed += dt
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt)
    if (this.fireHeld) this.fire()

    // 玩家横向移动
    const dir = (this.moveRight ? 1 : 0) - (this.moveLeft ? 1 : 0)
    this.playerX = stepPlayer(this.playerX, dir, dt)
    this.playerMesh.position.x = this.playerX

    // 护盾能量
    this.shieldEnergy = shieldRemaining(this.shieldEnergy, dt, this.shieldHeld)
    const shielded = shieldActive(this.shieldEnergy, this.shieldHeld)
    this.shieldMesh.visible = shielded
    this.shieldWire.visible = shielded
    this.shieldMesh.position.set(this.playerX, PLAYER_Y, PLAYER_Z)
    this.shieldWire.position.copy(this.shieldMesh.position)
    this.shieldWire.rotation.y = this.elapsed * 0.8

    // 编队推进
    const speed = formationSpeed(this.config.speed, this.alive.length, this.config.rows * this.config.cols)
    const stepped = enemyStep(this.formation, dt, speed, this.config.cols)
    this.formation = stepped.formation
    if (stepped.bounced) audio.play('move')

    // 子弹推进
    const backLimit = this.formation.z - this.config.rows * ROW_SPACING - 5
    this.bullets = this.bullets
      .map(bullet => stepBullet(bullet, dt))
      .filter(bullet => bullet.z > backLimit)
    this.enemyBullets = this.enemyBullets
      .map(bullet => stepBullet(bullet, dt))
      .filter(bullet => bullet.z < PLAYER_Z + 3.5)

    this.resolveBulletHitsOnEnemies(dt)
    this.resolveEnemyBullets(shielded)

    // 敌方开火
    this.enemyFireTimer -= dt
    if (this.enemyFireTimer <= 0) {
      this.enemyFire()
      this.enemyFireTimer = this.config.fireInterval * (0.7 + Math.random() * 0.7)
    }

    this.updateParticles(dt)
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2)

    // 一波清空
    if (this.alive.length === 0) {
      this.score += this.wave * 20
      this.wave++
      this.startWave()
      audio.play('coin')
      this.updateHud()
      return
    }

    // 编队抵达防线：直接失败
    if (isLose(this.alive.map(enemy => enemyPosition(this.formation, this.config.cols, enemy)))) {
      this.finish('编队突破防线')
      return
    }

    this.updateHud()
  }

  private resolveBulletHitsOnEnemies(dt: number) {
    if (!this.bullets.length || !this.alive.length) return
    const targets = this.alive.map(enemy => {
      const position = enemyPosition(this.formation, this.config.cols, enemy)
      return { x: position.x, z: position.z, radius: ENEMY_RADIUS }
    })
    // 高速子弹单帧位移可能超过目标半径，用扫掠近似补偿
    const sweep = (BULLET_SPEED * Math.max(0, dt)) / 2
    const result = resolveBulletHits(this.bullets, targets, sweep)
    this.bullets = result.bullets
    if (!result.hits.length) return

    const taken = new Set(result.hits)
    const survivors: Enemy[] = []
    this.alive.forEach((enemy, index) => {
      if (!taken.has(index)) {
        survivors.push(enemy)
        return
      }
      this.score += enemyScore(enemy.row)
      this.spawnBurst(targets[index].x, 0.9, targets[index].z, 14)
    })
    this.alive = survivors
    this.shake = Math.min(1, this.shake + 0.2 * result.hits.length)
    audio.play(result.hits.length > 1 ? 'boom' : 'explode')
    this.updateHud()
  }

  private resolveEnemyBullets(shielded: boolean) {
    if (!this.enemyBullets.length) return
    const shieldTarget = { x: this.playerX, z: PLAYER_Z, radius: SHIELD_RADIUS }
    const playerTarget = { x: this.playerX, z: PLAYER_Z, radius: PLAYER_RADIUS + 0.12 }
    const survivors: Bullet[] = []
    for (const bullet of this.enemyBullets) {
      if (!bulletHits(bullet, shieldTarget, 0.4)) {
        survivors.push(bullet)
        continue
      }
      if (shielded) {
        this.spawnBurst(bullet.x, PLAYER_Y, bullet.z, 6)
        audio.play('blip')
        continue
      }
      if (bulletHits(bullet, playerTarget, 0.4)) {
        this.hitPlayer()
        continue
      }
      survivors.push(bullet)
    }
    this.enemyBullets = survivors
  }

  private enemyFire() {
    if (this.enemyBullets.length >= MAX_BULLETS) return
    const shooter = pickShooter(this.alive)
    if (!shooter) return
    const position = enemyPosition(this.formation, this.config.cols, shooter)
    this.enemyBullets.push({
      x: position.x,
      z: position.z + 0.4,
      vz: ENEMY_BULLET_SPEED + Math.min(4, (this.wave - 1) * 0.5)
    })
    audio.play('blip')
  }

  private hitPlayer() {
    this.lives--
    this.enemyBullets = []
    this.spawnBurst(this.playerX, PLAYER_Y, PLAYER_Z, 18)
    this.shake = 1
    audio.play('lose')
    this.updateHud()
    if (this.lives <= 0) {
      this.finish('战机被击毁')
      return
    }
    this.playerX = 0
    this.playerMesh.position.x = 0
  }

  // ========== 粒子 ==========
  private spawnBurst(x: number, y: number, z: number, count: number) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) break
      const angle = Math.random() * Math.PI * 2
      const speed = 2 + Math.random() * 6
      const life = 0.3 + Math.random() * 0.4
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * speed,
        vy: 2 + Math.random() * 5,
        vz: Math.sin(angle) * speed,
        life,
        maxLife: life
      })
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i]
      particle.life -= dt
      if (particle.life <= 0) {
        this.particles.splice(i, 1)
        continue
      }
      particle.x += particle.vx * dt
      particle.z += particle.vz * dt
      particle.y += particle.vy * dt
      particle.vy -= 14 * dt
    }
  }

  // ========== 计数与结算 ==========
  private updateHud() {
    if (this.score > this.best) {
      this.best = this.score
      storage.set(BEST_KEY, this.best)
    }
    this.hud.setItem(0, this.score)
    this.hud.setItem(1, this.wave)
    this.hud.setItem(2, Math.max(0, this.lives))
    this.hud.setItem(3, this.best)
    const fill = this.root.querySelector<HTMLElement>('.iv-shield-fill')
    if (fill) fill.style.width = `${Math.round((this.shieldEnergy / SHIELD_MAX) * 100)}%`
  }

  private finish(reason: string) {
    this.over = true
    this.shieldMesh.visible = false
    this.shieldWire.visible = false
    this.showGameOver(reason)
  }

  private showGameOver(reason: string) {
    const box = this.overlay.el.querySelector('.iv-over')!
    box.innerHTML = ''
    const title = document.createElement('div')
    title.className = 'iv-over-title'
    title.textContent = '游戏结束'
    const desc = document.createElement('div')
    desc.className = 'iv-over-desc'
    desc.textContent = `${reason} · 得分 ${this.score} · 第 ${this.wave} 波`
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

  // ========== 渲染 ==========
  private render() {
    let index = 0
    for (const enemy of this.alive) {
      if (index >= MAX_ENEMIES) break
      const position = enemyPosition(this.formation, this.config.cols, enemy)
      this.dummy.position.set(position.x, 0.9, position.z)
      this.dummy.rotation.set(0, this.elapsed * 1.4 + enemy.row * 0.4, 0)
      this.dummy.scale.set(1, 1, 1)
      this.dummy.updateMatrix()
      this.enemyMesh.setMatrixAt(index, this.dummy.matrix)
      index++
    }
    this.enemyMesh.count = index
    this.enemyMesh.instanceMatrix.needsUpdate = true

    let bulletIndex = 0
    for (const bullet of this.bullets) {
      if (bulletIndex >= MAX_BULLETS) break
      this.dummy.position.set(bullet.x, PLAYER_Y + 0.1, bullet.z)
      this.dummy.rotation.set(0, 0, 0)
      this.dummy.scale.set(1, 1, 1)
      this.dummy.updateMatrix()
      this.bulletMesh.setMatrixAt(bulletIndex, this.dummy.matrix)
      bulletIndex++
    }
    this.bulletMesh.count = bulletIndex
    this.bulletMesh.instanceMatrix.needsUpdate = true

    let enemyBulletIndex = 0
    for (const bullet of this.enemyBullets) {
      if (enemyBulletIndex >= MAX_BULLETS) break
      this.dummy.position.set(bullet.x, PLAYER_Y + 0.1, bullet.z)
      this.dummy.rotation.set(0, 0, 0)
      this.dummy.scale.set(1, 1, 1)
      this.dummy.updateMatrix()
      this.enemyBulletMesh.setMatrixAt(enemyBulletIndex, this.dummy.matrix)
      enemyBulletIndex++
    }
    this.enemyBulletMesh.count = enemyBulletIndex
    this.enemyBulletMesh.instanceMatrix.needsUpdate = true

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const particle = this.particles[i]
      const offset = i * 3
      if (!particle) {
        this.particlePositions[offset + 1] = -9999
        continue
      }
      this.particlePositions[offset] = particle.x
      this.particlePositions[offset + 1] = particle.y
      this.particlePositions[offset + 2] = particle.z
    }
    const attribute = this.particlePoints.geometry.getAttribute('position') as InstanceType<ThreeKit['THREE']['BufferAttribute']>
    attribute.needsUpdate = true

    // 越肩相机：轻微跟随玩家，命中时抖动
    const shakeAmount = this.shake * 0.35
    this.camera.position.set(
      this.playerX * 0.35 + (Math.random() * 2 - 1) * shakeAmount,
      6.9 + (Math.random() * 2 - 1) * shakeAmount,
      PLAYER_Z + 11 + (Math.random() * 2 - 1) * shakeAmount
    )
    this.camera.lookAt(this.playerX * 0.2, 0.3, -5.5)

    this.stage.render()
  }

  destroy() {
    this.loop.stop()
    this.input.destroy()
    this.stage.dispose()
    this.alive = []
    this.bullets = []
    this.enemyBullets = []
    this.particles = []
  }
}
