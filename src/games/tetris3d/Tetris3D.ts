import { GameLoop } from '../../core/loop'
import { InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createButton, createHud, createOverlay, Hud, Overlay } from '../../ui'
import type { Stage, ThreeKit } from '../three-kit'
import {
  Board,
  HEIGHT,
  Piece,
  SHAPE_KEYS,
  ShapeKey,
  WIDTH,
  canPlace,
  cellsOf,
  clearLines,
  dropDistance,
  dropInterval,
  emptyBoard,
  isDead,
  levelFor,
  lockPiece,
  pieceColor,
  scoreFor,
  spawnPiece
} from './logic'

const BEST_KEY = 'tetris3d.best'
const CELL = 0.94
const COLORS = [0x00e5ff, 0xffd93d, 0xb07cff, 0x3ddc84, 0xff4d6d, 0x4dabf7, 0xff9f1c]

export default class Tetris3D {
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
  private boardGroup!: InstanceType<ThreeKit['THREE']['Group']>
  private lockedMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private activeMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private dummy!: InstanceType<ThreeKit['THREE']['Object3D']>
  private colorScratch!: InstanceType<ThreeKit['THREE']['Color']>

  private board: Board = emptyBoard()
  private piece: Piece = spawnPiece('T')
  private score = 0
  private best = 0
  private lines = 0
  private level = 1
  private over = false

  private dropAccumulator = 0
  private holdLeft = false
  private holdRight = false
  private holdDown = false
  private moveRepeat = 0
  private softRepeat = 0
  private viewIndex = 0
  private viewTargetX = 0
  private viewTargetY = 0
  private random: () => number = Math.random

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.canvas = container.querySelector<HTMLCanvasElement>('#canvas')!
    this.best = storage.get<number>(BEST_KEY, 0)

    this.hud = createHud([
      { label: 'SCORE', value: 0 },
      { label: 'BEST', value: this.best },
      { label: 'LEVEL', value: 1 },
      { label: 'LINES', value: 0 }
    ])
    const hudSlot = container.querySelector('#hudSlot')!
    hudSlot.innerHTML = ''
    hudSlot.appendChild(this.hud.el)

    this.overlay = createOverlay({ html: '<div class="tetris-over"></div>' })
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
      clear: 0x080b1c,
      fov: 42,
      near: 0.1,
      far: 200,
      bloom: { strength: 0.5, radius: 0.45, threshold: 0.55 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera
    this.camera.position.set(0, 10.5, 27)
    this.camera.lookAt(0, 10, 0)

    this.scene.add(new THREE.AmbientLight(0xaab8ff, 0.95))
    const key = new THREE.DirectionalLight(0xffffff, 1.25)
    key.position.set(6, 18, 14)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0x6a7bff, 0.55)
    rim.position.set(-8, 4, -10)
    this.scene.add(rim)

    this.boardGroup = new THREE.Group()
    this.scene.add(this.boardGroup)

    const backGeo = new THREE.PlaneGeometry(WIDTH, HEIGHT)
    const backMat = new THREE.MeshBasicMaterial({ color: 0x0b1026 })
    const back = new THREE.Mesh(backGeo, backMat)
    back.position.set(0, HEIGHT / 2, -0.56)
    this.boardGroup.add(back)

    const grid = new THREE.GridHelper(HEIGHT, HEIGHT, 0x263a77, 0x16224a)
    grid.rotation.x = Math.PI / 2
    grid.position.set(0, HEIGHT / 2, -0.54)
    grid.scale.x = WIDTH / HEIGHT
    this.boardGroup.add(grid)

    const railGeo = new THREE.BoxGeometry(0.24, HEIGHT + 0.4, 0.8)
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1b2650, roughness: 0.7, metalness: 0.2 })
    const leftRail = new THREE.Mesh(railGeo, railMat)
    leftRail.position.set(-WIDTH / 2 - 0.12, HEIGHT / 2, 0)
    this.boardGroup.add(leftRail)
    const rightRail = new THREE.Mesh(railGeo, railMat)
    rightRail.position.set(WIDTH / 2 + 0.12, HEIGHT / 2, 0)
    this.boardGroup.add(rightRail)

    const floorGeo = new THREE.BoxGeometry(WIDTH + 0.5, 0.24, 0.8)
    const floor = new THREE.Mesh(floorGeo, railMat)
    floor.position.set(0, -0.12, 0)
    this.boardGroup.add(floor)

    const boxGeo = new THREE.BoxGeometry(CELL, CELL, CELL)
    const blockMat = new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.12 })
    this.lockedMesh = new THREE.InstancedMesh(boxGeo, blockMat, WIDTH * HEIGHT)
    this.lockedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.lockedMesh.frustumCulled = false
    this.boardGroup.add(this.lockedMesh)

    this.activeMesh = new THREE.InstancedMesh(boxGeo, blockMat, 4)
    this.activeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.activeMesh.frustumCulled = false
    this.boardGroup.add(this.activeMesh)

    this.dummy = new THREE.Object3D()
    this.colorScratch = new THREE.Color()
  }

  private setupInput() {
    this.input = new InputManager(document)
    this.input.onDirection(direction => {
      if (direction === 'left') this.move(-1)
      else if (direction === 'right') this.move(1)
      else if (direction === 'up') this.rotate()
      else this.softDrop()
    })
    this.input.onKey(' ', () => this.hardDrop())
    this.input.onKey('KeyV', () => this.toggleView())
    this.input.onKey('Enter', () => {
      if (this.over) this.reset()
    })

    const keys = this.root.querySelectorAll<HTMLElement>('.cn-key[data-dir]')
    keys.forEach(key => {
      const dir = key.dataset.dir
      if (!dir) return
      const press = (event: Event) => {
        event.preventDefault()
        const e = event as PointerEvent
        if (key.setPointerCapture) {
          try { key.setPointerCapture(e.pointerId) } catch (err) { /* 某些环境不支持 */ }
        }
        key.classList.add('is-down')
        if (dir === 'left') { this.holdLeft = true; this.move(-1) }
        else if (dir === 'right') { this.holdRight = true; this.move(1) }
        else if (dir === 'down') { this.holdDown = true; this.softDrop() }
        else this.rotate()
      }
      const release = (event: Event) => {
        event.preventDefault()
        key.classList.remove('is-down')
        if (dir === 'left') this.holdLeft = false
        if (dir === 'right') this.holdRight = false
        if (dir === 'down') this.holdDown = false
      }
      key.addEventListener('pointerdown', press)
      key.addEventListener('pointerup', release)
      key.addEventListener('pointercancel', release)
      key.addEventListener('pointerleave', release)
    })

    const hard = this.root.querySelector<HTMLElement>('.cn-key[data-hold="hard"]')
    const view = this.root.querySelector<HTMLElement>('.cn-key[data-hold="view"]')
    hard?.addEventListener('click', () => this.hardDrop())
    view?.addEventListener('click', () => this.toggleView())
  }

  private reset() {
    this.board = emptyBoard()
    this.score = 0
    this.lines = 0
    this.level = 1
    this.over = false
    this.dropAccumulator = 0
    this.moveRepeat = 0
    this.softRepeat = 0
    this.holdLeft = false
    this.holdRight = false
    this.holdDown = false
    this.viewIndex = 0
    this.viewTargetX = 0
    this.viewTargetY = 0
    this.boardGroup.rotation.set(0, 0, 0)
    this.overlay.hide()
    this.spawn()
    this.updateHud()
  }

  private spawn() {
    const key = SHAPE_KEYS[Math.floor(this.random() * SHAPE_KEYS.length) % SHAPE_KEYS.length] as ShapeKey
    this.piece = spawnPiece(key)
    this.dropAccumulator = 0
    this.updateMeshes()
    if (isDead(this.board, this.piece)) {
      this.over = true
      this.activeMesh.count = 0
      audio.play('lose')
      this.showResult()
    }
  }

  private update(dt: number) {
    this.boardGroup.rotation.x += (this.viewTargetX - this.boardGroup.rotation.x) * Math.min(1, dt * 8)
    this.boardGroup.rotation.y += (this.viewTargetY - this.boardGroup.rotation.y) * Math.min(1, dt * 8)
    if (this.over) return

    if (this.holdLeft || this.holdRight) {
      this.moveRepeat += dt
      if (this.moveRepeat >= 0.12) {
        this.moveRepeat = 0
        this.move(this.holdLeft ? -1 : 1)
      }
    } else {
      this.moveRepeat = 0
    }

    if (this.holdDown) {
      this.softRepeat += dt
      if (this.softRepeat >= 0.05) {
        this.softRepeat = 0
        this.softDrop()
      }
    } else {
      this.softRepeat = 0
    }

    this.dropAccumulator += dt
    const interval = dropInterval(this.level)
    let guard = 0
    while (this.dropAccumulator >= interval && !this.over && guard < 4) {
      this.dropAccumulator -= interval
      this.tickDown()
      guard++
    }
  }

  private tickDown() {
    if (canPlace(this.board, { ...this.piece, y: this.piece.y + 1 })) {
      this.piece = { ...this.piece, y: this.piece.y + 1 }
      this.updateMeshes()
    } else {
      this.lock()
    }
  }

  private move(dx: number) {
    if (this.over) return
    if (canPlace(this.board, { ...this.piece, x: this.piece.x + dx })) {
      this.piece = { ...this.piece, x: this.piece.x + dx }
      this.updateMeshes()
      audio.play('move')
    }
  }

  private rotate() {
    if (this.over) return
    const rotation = (this.piece.rotation + 1) % 4
    for (const offset of [0, -1, 1, -2, 2]) {
      const candidate = { ...this.piece, rotation, x: this.piece.x + offset }
      if (canPlace(this.board, candidate)) {
        this.piece = candidate
        this.updateMeshes()
        audio.play('flip')
        return
      }
    }
  }

  private softDrop() {
    if (this.over) return
    this.dropAccumulator = 0
    this.tickDown()
  }

  private hardDrop() {
    if (this.over) return
    this.piece = { ...this.piece, y: dropDistance(this.board, this.piece) }
    this.lock()
  }

  private lock() {
    this.board = lockPiece(this.board, this.piece)
    const result = clearLines(this.board)
    if (result.lines > 0) {
      this.board = result.board
      this.lines += result.lines
      this.score += scoreFor(result.lines, this.level)
      this.level = levelFor(this.score)
      audio.play(result.lines >= 4 ? 'explode' : 'clear')
    } else {
      audio.play('place')
    }
    if (this.score > this.best) {
      this.best = this.score
      storage.set(BEST_KEY, this.best)
    }
    this.updateHud()
    this.spawn()
  }

  private toggleView() {
    this.viewIndex = (this.viewIndex + 1) % 3
    if (this.viewIndex === 0) {
      this.viewTargetX = 0
      this.viewTargetY = 0
    } else if (this.viewIndex === 1) {
      this.viewTargetX = 0.14
      this.viewTargetY = -0.6
    } else {
      this.viewTargetX = -0.14
      this.viewTargetY = 0.6
    }
    audio.play('click')
  }

  private updateMeshes() {
    let index = 0
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        const value = this.board[y][x]
        if (!value) continue
        this.dummy.position.set(this.worldX(x), this.worldY(y), 0)
        this.dummy.updateMatrix()
        this.lockedMesh.setMatrixAt(index, this.dummy.matrix)
        this.colorScratch.setHex(COLORS[value - 1] ?? 0xffffff)
        this.lockedMesh.setColorAt(index, this.colorScratch)
        index++
      }
    }
    this.lockedMesh.count = index
    this.lockedMesh.instanceMatrix.needsUpdate = true
    if (this.lockedMesh.instanceColor) this.lockedMesh.instanceColor.needsUpdate = true

    if (this.over) {
      this.activeMesh.count = 0
      return
    }
    const cells = this.pieceCells()
    for (let i = 0; i < 4; i++) {
      const cell = cells[i]
      this.dummy.position.set(this.worldX(cell[0]), this.worldY(cell[1]), 0)
      this.dummy.updateMatrix()
      this.activeMesh.setMatrixAt(i, this.dummy.matrix)
      this.colorScratch.setHex(COLORS[pieceColor(this.piece.key) - 1])
      this.activeMesh.setColorAt(i, this.colorScratch)
    }
    this.activeMesh.count = 4
    this.activeMesh.instanceMatrix.needsUpdate = true
    if (this.activeMesh.instanceColor) this.activeMesh.instanceColor.needsUpdate = true
  }

  private pieceCells(): [number, number][] {
    return cellsOf(this.piece)
  }

  private worldX(x: number): number {
    return x - (WIDTH - 1) / 2
  }

  private worldY(y: number): number {
    return HEIGHT - y - 0.5
  }

  private updateHud() {
    this.hud.setScore([this.score, this.best, this.level, this.lines])
  }

  private showResult() {
    const box = this.overlay.el.querySelector('.tetris-over')!
    box.innerHTML = ''
    const title = document.createElement('div')
    title.className = 'tetris-over-title'
    title.textContent = 'GAME OVER'
    const desc = document.createElement('div')
    desc.className = 'tetris-over-desc'
    desc.textContent = `SCORE ${this.score} · LINES ${this.lines}`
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