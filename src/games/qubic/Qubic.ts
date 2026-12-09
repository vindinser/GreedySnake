import { GameLoop } from '../../core/loop'
import { InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createButton, createHud, createOverlay, Hud, Overlay } from '../../ui'
import type { Stage, ThreeKit } from '../three-kit'
import {
  AI,
  CELL_COUNT,
  HUMAN,
  SIZE,
  bestMove,
  cellOf,
  emptyBoard,
  indexOf,
  isFull,
  winningLine
} from './logic'

const BEST_KEY = 'qubic.best'
const SPACING = 1.25
const CELL_SIZE = 1
const HUMAN_COLOR = 0x4dabf7
const AI_COLOR = 0xff4d6d
const WIN_COLOR = 0xffd93d
const CELL_IDLE = 0x16213d
const CELL_ACTIVE = 0x2e4a7a

interface HistoryEntry {
  index: number
  player: number
}

export default class Qubic {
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
  private cellMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private cellEdges!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private pieceMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>
  private winLine!: InstanceType<ThreeKit['THREE']['Line']>
  private dummy!: InstanceType<ThreeKit['THREE']['Object3D']>
  private colorScratch!: InstanceType<ThreeKit['THREE']['Color']>
  private raycaster!: InstanceType<ThreeKit['THREE']['Raycaster']>
  private pointerNdc!: InstanceType<ThreeKit['THREE']['Vector2']>

  private board: number[] = emptyBoard()
  private history: HistoryEntry[] = []
  private turn = HUMAN
  private aiThinking = false
  private over = false
  private winnerPlayer = 0
  private winCells: number[] = []
  private streak = 0
  private bestStreak = 0
  private activeLayer = 0
  private selectedIndex: number | null = null
  private orbitTarget = 0
  private aiTimer: ReturnType<typeof setTimeout> | null = null

  private pointerDown = false
  private dragging = false
  private lastX = 0
  private lastY = 0
  private startX = 0
  private startY = 0

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit
    this.root = container
    this.canvas = container.querySelector<HTMLCanvasElement>('#canvas')!
    this.bestStreak = storage.get<number>(BEST_KEY, 0)

    this.hud = createHud([
      { label: 'TURN', value: '你' },
      { label: 'MOVES', value: 0 },
      { label: 'STREAK', value: this.bestStreak },
      { label: 'LAYER', value: 1 }
    ])
    const hudSlot = container.querySelector('#hudSlot')!
    hudSlot.innerHTML = ''
    hudSlot.appendChild(this.hud.el)

    this.overlay = createOverlay({ html: '<div class="qubic-over"></div>' })
    container.querySelector('.cn-stage')!.appendChild(this.overlay.el)

    this.setupThree()
    this.setupInput()
    this.loop = new GameLoop({ update: dt => this.update(dt), render: () => this.render() })
    this.newGame()
    this.loop.start()
  }

  private setupThree() {
    const { THREE } = this.kit
    const stageElement = this.root.querySelector<HTMLElement>('.cn-stage')!
    this.stage = this.kit.createStage(THREE, this.kit, {
      canvas: this.canvas,
      observe: stageElement,
      clear: 0x0a0616,
      fov: 42,
      near: 0.1,
      far: 100,
      bloom: { strength: 0.55, radius: 0.4, threshold: 0.55 }
    })
    this.scene = this.stage.scene
    this.camera = this.stage.camera
    this.camera.position.set(6.5, 6.5, 9.5)
    this.camera.lookAt(0, 0, 0)

    this.scene.add(new THREE.AmbientLight(0xc9b8ff, 0.95))
    const key = new THREE.DirectionalLight(0xffffff, 1.25)
    key.position.set(6, 10, 8)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0xe839ff, 0.5)
    rim.position.set(-6, -4, -8)
    this.scene.add(rim)

    this.boardGroup = new THREE.Group()
    this.scene.add(this.boardGroup)

    const cellGeo = new THREE.BoxGeometry(CELL_SIZE, CELL_SIZE, CELL_SIZE)
    const cellMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.12,
      depthWrite: false
    })
    this.cellMesh = new THREE.InstancedMesh(cellGeo, cellMat, CELL_COUNT)
    this.cellMesh.frustumCulled = false
    this.boardGroup.add(this.cellMesh)

    const edgeMat = new THREE.MeshBasicMaterial({
      wireframe: true,
      transparent: true,
      opacity: 0.4
    })
    this.cellEdges = new THREE.InstancedMesh(cellGeo, edgeMat, CELL_COUNT)
    this.cellEdges.frustumCulled = false
    this.boardGroup.add(this.cellEdges)

    const pieceGeo = new THREE.BoxGeometry(CELL_SIZE * 0.9, CELL_SIZE * 0.9, CELL_SIZE * 0.9)
    const pieceMat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.12 })
    this.pieceMesh = new THREE.InstancedMesh(pieceGeo, pieceMat, CELL_COUNT)
    this.pieceMesh.count = 0
    this.pieceMesh.frustumCulled = false
    this.boardGroup.add(this.pieceMesh)

    const bounds = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(SIZE * SPACING, SIZE * SPACING, SIZE * SPACING)),
      new THREE.LineBasicMaterial({ color: 0x3a5a9a })
    )
    this.boardGroup.add(bounds)

    this.winLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: WIN_COLOR })
    )
    this.winLine.visible = false
    this.boardGroup.add(this.winLine)

    this.dummy = new THREE.Object3D()
    this.colorScratch = new THREE.Color()
    this.raycaster = new THREE.Raycaster()
    this.pointerNdc = new THREE.Vector2()
    this.updateCells()
  }

  private setupInput() {
    this.input = new InputManager(document)
    this.input.onKey('ArrowUp', () => this.changeLayer(1))
    this.input.onKey('ArrowDown', () => this.changeLayer(-1))
    this.input.onKey('ArrowLeft', () => this.orbit(-0.35))
    this.input.onKey('ArrowRight', () => this.orbit(0.35))
    this.input.onKey('KeyU', () => this.undo())
    this.input.onKey('KeyN', () => this.newGame())
    this.input.onKey('Enter', () => {
      if (this.over) this.newGame()
    })

    const bind = (selector: string, handler: () => void) => {
      this.root.querySelector<HTMLElement>(selector)?.addEventListener('click', handler)
    }
    bind('.cn-key[data-dir="up"]', () => this.changeLayer(1))
    bind('.cn-key[data-dir="down"]', () => this.changeLayer(-1))
    bind('.cn-key[data-dir="left"]', () => this.orbit(-0.35))
    bind('.cn-key[data-dir="right"]', () => this.orbit(0.35))
    bind('.cn-key[data-hold="place"]', () => this.placeAtSelection())
    bind('.cn-key[data-hold="undo"]', () => this.undo())
    bind('.cn-key[data-action="select"]', () => this.newGame())

    this.canvas.addEventListener('pointerdown', this.onPointerDown)
    this.canvas.addEventListener('pointermove', this.onPointerMove)
    this.canvas.addEventListener('pointerup', this.onPointerUp)
    this.canvas.addEventListener('pointercancel', this.onPointerUp)
  }

  private onPointerDown = (event: PointerEvent) => {
    event.preventDefault()
    this.pointerDown = true
    this.dragging = false
    this.startX = event.clientX
    this.startY = event.clientY
    this.lastX = event.clientX
    this.lastY = event.clientY
    if (this.canvas.setPointerCapture) {
      try { this.canvas.setPointerCapture(event.pointerId) } catch (err) { /* 某些环境不支持 */ }
    }
  }

  private onPointerMove = (event: PointerEvent) => {
    if (!this.pointerDown) return
    const dx = event.clientX - this.lastX
    const dy = event.clientY - this.lastY
    if (Math.abs(event.clientX - this.startX) > 6 || Math.abs(event.clientY - this.startY) > 6) {
      this.dragging = true
    }
    if (!this.dragging) return
    this.boardGroup.rotation.y += dx * 0.008
    this.boardGroup.rotation.x = Math.max(-1.2, Math.min(1.2, this.boardGroup.rotation.x + dy * 0.008))
    this.orbitTarget = this.boardGroup.rotation.y
    this.lastX = event.clientX
    this.lastY = event.clientY
  }

  private onPointerUp = (event: PointerEvent) => {
    if (!this.pointerDown) return
    this.pointerDown = false
    if (!this.dragging) {
      const index = this.pickCell(event)
      if (index !== null) {
        this.selectedIndex = index
        this.humanMove(index)
      }
    }
    this.dragging = false
  }

  private pickCell(event: PointerEvent): number | null {
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null
    this.pointerNdc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    )
    this.raycaster.setFromCamera(this.pointerNdc, this.camera)
    const hit = this.raycaster.intersectObject(this.cellMesh, false)[0]
    return hit && typeof hit.instanceId === 'number' ? hit.instanceId : null
  }

  private changeLayer(delta: number) {
    this.activeLayer = (this.activeLayer + delta + SIZE) % SIZE
    this.updateCells()
    this.updateHud()
    audio.play('move')
  }

  private orbit(delta: number) {
    this.orbitTarget += delta
    audio.play('click')
  }

  private placeAtSelection() {
    if (this.over || this.aiThinking || this.turn !== HUMAN) return
    if (this.selectedIndex !== null && this.board[this.selectedIndex] === 0) {
      this.humanMove(this.selectedIndex)
      return
    }
    for (let x = 0; x < SIZE; x++) {
      for (let z = 0; z < SIZE; z++) {
        const index = indexOf(x, this.activeLayer, z)
        if (this.board[index] === 0) {
          this.humanMove(index)
          return
        }
      }
    }
  }

  private humanMove(index: number) {
    if (this.over || this.aiThinking || this.turn !== HUMAN) return
    if (!this.place(index, HUMAN)) return
    audio.play('place')
    if (this.over) return
    this.aiThinking = true
    this.updateHud()
    this.aiTimer = setTimeout(() => {
      this.aiTimer = null
      if (this.over) {
        this.aiThinking = false
        return
      }
      const move = bestMove(this.board, AI)
      this.aiThinking = false
      if (move >= 0) {
        this.place(move, AI)
        audio.play('laser')
      }
      this.updateHud()
    }, 30)
  }

  private place(index: number, player: number): boolean {
    if (this.over || index < 0 || index >= CELL_COUNT || this.board[index] !== 0) return false
    this.board[index] = player
    this.history.push({ index, player })
    this.turn = player === HUMAN ? AI : HUMAN
    this.updatePieces()
    this.updateHud()

    const line = winningLine(this.board)
    if (line) {
      this.over = true
      this.winnerPlayer = player
      this.winCells = line
      this.updatePieces()
      this.updateWinLine()
      this.updateHud()
      if (player === HUMAN) {
        this.streak++
        if (this.streak > this.bestStreak) {
          this.bestStreak = this.streak
          storage.set(BEST_KEY, this.bestStreak)
        }
        audio.play('win')
      } else {
        this.streak = 0
        audio.play('lose')
      }
      this.showResult()
      return true
    }

    if (isFull(this.board)) {
      this.over = true
      this.winnerPlayer = 0
      this.streak = 0
      audio.play('place')
      this.showResult()
      return true
    }
    return true
  }

  private undo() {
    if (this.aiThinking || this.history.length === 0) return
    if (this.aiTimer) {
      clearTimeout(this.aiTimer)
      this.aiTimer = null
    }
    const remove = this.history.length % 2 === 0 ? 2 : 1
    for (let i = 0; i < remove && this.history.length > 0; i++) this.history.pop()
    this.board = emptyBoard()
    for (const entry of this.history) this.board[entry.index] = entry.player
    this.over = false
    this.winnerPlayer = 0
    this.winCells = []
    this.turn = HUMAN
    this.aiThinking = false
    this.overlay.hide()
    this.winLine.visible = false
    this.updatePieces()
    this.updateHud()
    audio.play('click')
  }

  private newGame() {
    if (this.aiTimer) {
      clearTimeout(this.aiTimer)
      this.aiTimer = null
    }
    this.board = emptyBoard()
    this.history = []
    this.turn = HUMAN
    this.aiThinking = false
    this.over = false
    this.winnerPlayer = 0
    this.winCells = []
    this.activeLayer = 0
    this.selectedIndex = null
    this.orbitTarget = 0
    this.boardGroup.rotation.set(0, 0, 0)
    this.overlay.hide()
    this.winLine.visible = false
    this.updateCells()
    this.updatePieces()
    this.updateHud()
  }

  private update(dt: number) {
    this.boardGroup.rotation.y += (this.orbitTarget - this.boardGroup.rotation.y) * Math.min(1, dt * 8)
  }

  private updateCells() {
    for (let i = 0; i < CELL_COUNT; i++) {
      const [x, y, z] = cellOf(i)
      this.dummy.position.set((x - 1.5) * SPACING, (y - 1.5) * SPACING, (z - 1.5) * SPACING)
      this.dummy.scale.setScalar(1)
      this.dummy.updateMatrix()
      this.cellMesh.setMatrixAt(i, this.dummy.matrix)
      this.colorScratch.setHex(y === this.activeLayer ? CELL_ACTIVE : CELL_IDLE)
      this.cellMesh.setColorAt(i, this.colorScratch)
      this.cellEdges.setMatrixAt(i, this.dummy.matrix)
      this.colorScratch.setHex(y === this.activeLayer ? 0x8fb0ff : 0x35508a)
      this.cellEdges.setColorAt(i, this.colorScratch)
    }
    this.cellMesh.instanceMatrix.needsUpdate = true
    if (this.cellMesh.instanceColor) this.cellMesh.instanceColor.needsUpdate = true
    this.cellEdges.instanceMatrix.needsUpdate = true
    if (this.cellEdges.instanceColor) this.cellEdges.instanceColor.needsUpdate = true
  }

  private updatePieces() {
    let count = 0
    for (let i = 0; i < CELL_COUNT; i++) {
      const value = this.board[i]
      if (!value) continue
      const [x, y, z] = cellOf(i)
      this.dummy.position.set((x - 1.5) * SPACING, (y - 1.5) * SPACING, (z - 1.5) * SPACING)
      this.dummy.scale.setScalar(1)
      this.dummy.updateMatrix()
      this.pieceMesh.setMatrixAt(count, this.dummy.matrix)
      const isWin = this.winCells.includes(i)
      this.colorScratch.setHex(isWin ? WIN_COLOR : value === HUMAN ? HUMAN_COLOR : AI_COLOR)
      this.pieceMesh.setColorAt(count, this.colorScratch)
      count++
    }
    this.pieceMesh.count = count
    this.pieceMesh.instanceMatrix.needsUpdate = true
    if (this.pieceMesh.instanceColor) this.pieceMesh.instanceColor.needsUpdate = true
  }

  private updateWinLine() {
    if (this.winCells.length !== 4) {
      this.winLine.visible = false
      return
    }
    const points = this.winCells.map(index => {
      const [x, y, z] = cellOf(index)
      return new this.kit.THREE.Vector3((x - 1.5) * SPACING, (y - 1.5) * SPACING, (z - 1.5) * SPACING)
    })
    this.winLine.geometry.dispose()
    this.winLine.geometry = new this.kit.THREE.BufferGeometry().setFromPoints(points)
    this.winLine.visible = true
  }

  private updateHud() {
    const turn = this.over
      ? this.winnerPlayer === HUMAN ? '你赢了' : this.winnerPlayer === AI ? 'AI 赢了' : '平局'
      : this.aiThinking ? 'AI…' : this.turn === HUMAN ? '你' : 'AI'
    this.hud.setItem(0, turn)
    this.hud.setItem(1, this.history.length)
    this.hud.setItem(2, this.bestStreak)
    this.hud.setItem(3, this.activeLayer + 1)
  }

  private showResult() {
    const box = this.overlay.el.querySelector('.qubic-over')!
    box.innerHTML = ''
    const title = document.createElement('div')
    title.className = 'qubic-over-title'
    title.textContent = this.winnerPlayer === HUMAN ? 'YOU WIN' : this.winnerPlayer === AI ? 'AI WINS' : 'DRAW'
    const desc = document.createElement('div')
    desc.className = 'qubic-over-desc'
    desc.textContent = this.winnerPlayer === HUMAN ? `连胜 ${this.streak}` : '再来一局？'
    box.appendChild(title)
    box.appendChild(desc)
    box.appendChild(createButton({
      label: '新一局',
      onClick: () => {
        audio.play('click')
        this.newGame()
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
    if (this.aiTimer) clearTimeout(this.aiTimer)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('pointercancel', this.onPointerUp)
    this.stage.dispose()
  }
}