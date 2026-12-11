import { GameLoop } from '../../core/loop'
import { InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createButton, createHud, createOverlay, Hud, Overlay } from '../../ui'
import type { Stage, ThreeKit } from '../three-kit'
import {
  BALL_RADIUS,
  EXIT_RADIUS,
  HOLE_RADIUS,
  cellCenter,
  generateMaze,
  stepBall,
  type Ball,
  type Maze
} from './logic'

const BEST_KEY = 'mazeball.best'
const LEVEL_SIZES = [9, 11, 13]
const LEVEL_SEEDS = [11, 29, 47]
const MAX_WALLS = 15 * 15
const MAX_HOLES = 32

export default class MazeBall {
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
  private mazeGroup!: InstanceType<ThreeKit['THREE']['Group']>
  private floorMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private wallMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private holeMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private exitMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private ballMesh!: InstanceType<ThreeKit['THREE']['Mesh']>
  private dummy!: InstanceType<ThreeKit['THREE']['Object3D']>
  private colorScratch!: InstanceType<ThreeKit['THREE']['Color']>
  private cameraTarget!: InstanceType<ThreeKit['THREE']['Vector3']>
  private cameraPosition!: InstanceType<ThreeKit['THREE']['Vector3']>

  private levels: Maze[] = LEVEL_SIZES.map((size, index) => generateMaze(size, LEVEL_SEEDS[index]))
  private maze = this.levels[0]
  private levelIndex = 0
  private ball: Ball = { x: 0, z: 0, vx: 0, vz: 0 }
  private tiltX = 0
  private tiltZ = 0
  private targetTiltX = 0
  private targetTiltZ = 0
  private elapsed = 0
  private falls = 0
  private best = 0
  private phase: 'playing' | 'won' = 'playing'
  private viewIndex = 0

  private moveLeft = false
  private moveRight = false
  private moveUp = false
  private moveDown = false

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.canvas = container.querySelector<HTMLCanvasElement>('#canvas')!
    this.best = storage.get<number>(BEST_KEY, 0)

    this.hud = createHud([
      { label: 'LEVEL', value: '1/3' },
      { label: 'TIME', value: '0.0s' },
      { label: 'FALLS', value: 0 },
      { label: 'BEST', value: this.best > 0 ? this.best.toFixed(1) + 's' : '--' }
    ])
    const hudSlot = container.querySelector('#hudSlot')!
    hudSlot.innerHTML = ''
    hudSlot.appendChild(this.hud.el)

    this.overlay = createOverlay({ html: '<div class="maze-over"></div>' })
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
      clear: 0x061410,
      fov: 45,
      near: 0.1,
      far: 100,
      bloom: { strength: 0.45, radius: 0.4, threshold: 0.6 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera
    this.cameraTarget = new THREE.Vector3(0, 0, 0)
    this.cameraPosition = new THREE.Vector3(0, 14, 7)
    this.camera.position.copy(this.cameraPosition)
    this.camera.lookAt(this.cameraTarget)

    this.scene.add(new THREE.AmbientLight(0xbfffd8, 0.9))
    const key = new THREE.DirectionalLight(0xffffff, 1.2)
    key.position.set(4, 12, 6)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0x00d084, 0.55)
    rim.position.set(-6, 6, -8)
    this.scene.add(rim)

    this.mazeGroup = new THREE.Group()
    this.scene.add(this.mazeGroup)

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x102a20, roughness: 0.85, metalness: 0.08 })
    this.floorMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1), floorMat)
    this.floorMesh.position.y = -0.1
    this.mazeGroup.add(this.floorMesh)

    const wallGeo = new THREE.BoxGeometry(1, 0.5, 1)
    const wallMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.15 })
    this.wallMesh = new THREE.InstancedMesh(wallGeo, wallMat, MAX_WALLS)
    this.wallMesh.frustumCulled = false
    this.mazeGroup.add(this.wallMesh)

    const holeGeo = new THREE.CylinderGeometry(HOLE_RADIUS, HOLE_RADIUS, 0.06, 20)
    const holeMat = new THREE.MeshStandardMaterial({
      color: 0x050a08, emissive: 0x5c0f0f, emissiveIntensity: 0.5, roughness: 0.9
    })
    this.holeMesh = new THREE.InstancedMesh(holeGeo, holeMat, MAX_HOLES)
    this.holeMesh.frustumCulled = false
    this.mazeGroup.add(this.holeMesh)

    const exitMat = new THREE.MeshStandardMaterial({
      color: 0x00d084, emissive: 0x00d084, emissiveIntensity: 1.1, roughness: 0.3
    })
    this.exitMesh = new THREE.Mesh(new THREE.CylinderGeometry(EXIT_RADIUS, EXIT_RADIUS, 0.08, 24), exitMat)
    this.mazeGroup.add(this.exitMesh)

    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xd8ffe8, emissive: 0x00d084, emissiveIntensity: 1.3, roughness: 0.2, metalness: 0.2
    })
    this.ballMesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS, 24, 16), ballMat)
    this.mazeGroup.add(this.ballMesh)

    this.dummy = new THREE.Object3D()
    this.colorScratch = new THREE.Color()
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
    this.input.onKey('KeyR', () => this.resetLevel())
    this.input.onKey('KeyV', () => this.toggleView())
    this.input.onKey('Enter', () => {
      if (this.phase === 'won') this.reset()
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
    this.root.querySelector<HTMLElement>('.cn-key[data-hold="reset"]')
      ?.addEventListener('click', () => this.resetLevel())
    this.root.querySelector<HTMLElement>('.cn-key[data-hold="view"]')
      ?.addEventListener('click', () => this.toggleView())
  }

  private reset() {
    this.levelIndex = 0
    this.elapsed = 0
    this.falls = 0
    this.phase = 'playing'
    this.viewIndex = 0
    this.overlay.hide()
    this.loadLevel(0)
  }

  private loadLevel(index: number) {
    this.levelIndex = index
    this.maze = this.levels[index]
    const start = cellCenter(this.maze, this.maze.start)
    this.ball = { x: start.x, z: start.z, vx: 0, vz: 0 }
    this.tiltX = 0
    this.tiltZ = 0
    this.targetTiltX = 0
    this.targetTiltZ = 0
    this.phase = 'playing'
    this.mazeGroup.rotation.set(0, 0, 0)
    this.floorMesh.scale.set(this.maze.width, 1, this.maze.height)
    this.updateMazeMeshes()
    this.applyView()
    this.updateHud()
  }

  private updateMazeMeshes() {
    let walls = 0
    for (let row = 0; row < this.maze.height; row++) {
      for (let col = 0; col < this.maze.width; col++) {
        if (!this.maze.walls[row][col]) continue
        if (walls >= MAX_WALLS) break
        const center = cellCenter(this.maze, [col, row])
        this.dummy.position.set(center.x, 0.25, center.z)
        this.dummy.rotation.set(0, 0, 0)
        this.dummy.scale.set(1, 1, 1)
        this.dummy.updateMatrix()
        this.wallMesh.setMatrixAt(walls, this.dummy.matrix)
        this.colorScratch.setHex((col + row) % 2 === 0 ? 0x1d4a3a : 0x173c2f)
        this.wallMesh.setColorAt(walls, this.colorScratch)
        walls++
      }
    }
    this.wallMesh.count = walls
    this.wallMesh.instanceMatrix.needsUpdate = true
    if (this.wallMesh.instanceColor) this.wallMesh.instanceColor.needsUpdate = true

    let holes = 0
    for (const hole of this.maze.holes) {
      if (holes >= MAX_HOLES) break
      const center = cellCenter(this.maze, hole)
      this.dummy.position.set(center.x, 0.03, center.z)
      this.dummy.rotation.set(0, 0, 0)
      this.dummy.scale.set(1, 1, 1)
      this.dummy.updateMatrix()
      this.holeMesh.setMatrixAt(holes, this.dummy.matrix)
      holes++
    }
    this.holeMesh.count = holes
    this.holeMesh.instanceMatrix.needsUpdate = true

    const exit = cellCenter(this.maze, this.maze.exit)
    this.exitMesh.position.set(exit.x, 0.04, exit.z)
    this.ballMesh.position.set(this.ball.x, BALL_RADIUS, this.ball.z)
  }

  private update(dt: number) {
    if (this.phase !== 'playing') return
    this.elapsed += dt

    this.targetTiltX = (this.moveRight ? 1 : 0) - (this.moveLeft ? 1 : 0)
    this.targetTiltZ = (this.moveDown ? 1 : 0) - (this.moveUp ? 1 : 0)
    const smooth = Math.min(1, dt * 8)
    this.tiltX += (this.targetTiltX - this.tiltX) * smooth
    this.tiltZ += (this.targetTiltZ - this.tiltZ) * smooth
    this.mazeGroup.rotation.z = -this.tiltX * 0.07
    this.mazeGroup.rotation.x = this.tiltZ * 0.07

    const result = stepBall(this.ball, this.tiltX, this.tiltZ, dt, this.maze)
    this.ball = result.ball
    this.ballMesh.position.set(this.ball.x, BALL_RADIUS, this.ball.z)

    if (result.fell) {
      this.falls++
      audio.play('lose')
      const start = cellCenter(this.maze, this.maze.start)
      this.ball = { x: start.x, z: start.z, vx: 0, vz: 0 }
      this.tiltX = 0
      this.tiltZ = 0
      this.targetTiltX = 0
      this.targetTiltZ = 0
      this.ballMesh.position.set(this.ball.x, BALL_RADIUS, this.ball.z)
    } else if (result.reached) {
      audio.play('coin')
      if (this.levelIndex + 1 >= this.levels.length) {
        this.finish()
        return
      }
      this.loadLevel(this.levelIndex + 1)
      return
    }

    this.updateHud()
    this.updateCamera(dt)
  }

  private resetLevel() {
    if (this.phase !== 'playing') return
    const start = cellCenter(this.maze, this.maze.start)
    this.ball = { x: start.x, z: start.z, vx: 0, vz: 0 }
    this.tiltX = 0
    this.tiltZ = 0
    this.targetTiltX = 0
    this.targetTiltZ = 0
    this.ballMesh.position.set(this.ball.x, BALL_RADIUS, this.ball.z)
    audio.play('click')
  }

  private finish() {
    this.phase = 'won'
    audio.play('win')
    if (this.best === 0 || this.elapsed < this.best) {
      this.best = this.elapsed
      storage.set(BEST_KEY, this.best)
    }
    this.updateHud()
    this.showResult()
  }

  private toggleView() {
    this.viewIndex = (this.viewIndex + 1) % 2
    this.applyView()
    audio.play('click')
  }

  private applyView() {
    const size = this.maze.width
    if (this.viewIndex === 0) {
      this.cameraPosition.set(0, size * 1.5, size * 0.55)
      this.cameraTarget.set(0, 0, 0)
    } else {
      this.cameraPosition.set(0, size * 1.15, size * 0.95)
      this.cameraTarget.set(0, 0, -size * 0.05)
    }
    this.camera.position.copy(this.cameraPosition)
    this.camera.lookAt(this.cameraTarget)
  }

  private updateCamera(dt: number) {
    this.camera.position.lerp(this.cameraPosition, 1 - Math.exp(-dt * 6))
    this.camera.lookAt(this.cameraTarget)
  }

  private updateHud() {
    this.hud.setItem(0, `${Math.min(this.levels.length, this.levelIndex + 1)}/${this.levels.length}`)
    this.hud.setItem(1, this.elapsed.toFixed(1) + 's')
    this.hud.setItem(2, this.falls)
    this.hud.setItem(3, this.best > 0 ? this.best.toFixed(1) + 's' : '--')
  }

  private showResult() {
    const box = this.overlay.el.querySelector('.maze-over')!
    box.innerHTML = ''
    const title = document.createElement('div')
    title.className = 'maze-over-title'
    title.textContent = 'ALL CLEAR'
    const desc = document.createElement('div')
    desc.className = 'maze-over-desc'
    desc.textContent = `${this.elapsed.toFixed(1)}s · ${this.falls} falls`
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