import { GameLoop } from '../../core/loop'
import { Direction, InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createButton, createHud, createOverlay, Hud, Overlay } from '../../ui'
import type { ThreeKit } from '../three-kit'
import {
  BOOST_MAX,
  createBody,
  Dir,
  GRID,
  isOpposite,
  spawnFood,
  stepBoost,
  stepSnake,
  boostedInterval,
  Vec2
} from './logic'

// 最高分存储键
const BEST_KEY = 'neon-snake.best';
// 每格的世界尺寸
const CELL = 1.2;
// 蛇身管半径
const SNAKE_RADIUS = 0.3;
// 蛇身离地高度
const SNAKE_Y = 0.45;

export default class NeonSnake {
  private kit: ThreeKit;
  private root: HTMLElement;
  private canvas!: HTMLCanvasElement;
  private hud!: Hud;
  private overlay!: Overlay;
  private loop: GameLoop;
  private input!: InputManager;
  private resizeObserver?: ResizeObserver;

  // three.js 对象
  private renderer!: InstanceType<ThreeKit['THREE']['WebGLRenderer']>;
  private scene!: InstanceType<ThreeKit['THREE']['Scene']>;
  private camera!: InstanceType<ThreeKit['THREE']['PerspectiveCamera']>;
  private composer!: InstanceType<ThreeKit['EffectComposer']>;
  private snakeMesh: InstanceType<ThreeKit['THREE']['Mesh']> | null = null;
  private headMesh!: InstanceType<ThreeKit['THREE']['Mesh']>;
  private foodMesh!: InstanceType<ThreeKit['THREE']['Mesh']>;
  private snakeMaterial!: InstanceType<ThreeKit['THREE']['MeshStandardMaterial']>;

  // 游戏状态
  private body: Vec2[] = createBody();
  private food: Vec2 = { x: 0, z: 0 };
  // 本步实际生效的方向
  private dir: Dir = 'right';
  // 待生效的转向：一个 tick 内最多转一次，避免同帧内连转两次撞到自己
  private pendingDir: Dir | null = null;
  score = 0;
  best = 0;
  private over = false;
  private won = false;
  private stepAccumulator = 0;
  private elapsed = 0;
  private boostHeld = false;
  private boostEnergy = BOOST_MAX;
  private boosting = false;
  private viewWidth = 1;
  private viewHeight = 1;

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit;
    this.root = container;

    const canvas = container.querySelector<HTMLCanvasElement>('#canvas');
    if (!canvas) throw new Error('霓虹贪吃蛇缺少画布');
    this.canvas = canvas;

    this.best = storage.get<number>(BEST_KEY, 0);

    this.hud = createHud([
      { label: 'SCORE', value: 0 },
      { label: 'BEST', value: this.best },
      { label: 'LEN', value: 3 },
      { label: 'BOOST', value: BOOST_MAX }
    ]);
    const hudSlot = container.querySelector('#hudSlot')!;
    hudSlot.innerHTML = '';
    hudSlot.appendChild(this.hud.el);

    this.overlay = createOverlay({ html: '<div class="ns-over"></div>' });
    container.querySelector('.cn-stage')!.appendChild(this.overlay.el);

    this.setupThree();
    this.setupInput();

    this.loop = new GameLoop({ update: (dt) => this.update(dt), render: () => this.render() });
    this.resize();
    window.addEventListener('resize', this.resize);
    const stage = container.querySelector<HTMLElement>('.cn-stage')!;
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(stage);

    this.reset();
    this.loop.start();
  }

  // ========== three.js 场景 ==========
  private setupThree() {
    const { THREE } = this.kit;
    const size = GRID * CELL;

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x06040f, 1);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x06040f, size * 1.6, size * 2.8);

    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 200);
    this.camera.position.set(0, size * 0.95, size * 0.72);
    this.camera.lookAt(0, 0, 0);

    this.scene.add(new THREE.AmbientLight(0x2a2350, 2.6));
    const key = new THREE.DirectionalLight(0xd9ff9e, 1.7);
    key.position.set(6, 14, 8);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xff6ad5, 1.4);
    rim.position.set(-10, 8, -9);
    this.scene.add(rim);

    // 地板
    const floorGeo = new THREE.PlaneGeometry(size, size);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x0d0a18, roughness: 1, metalness: 0 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    this.scene.add(floor);

    // 霓虹网格
    const grid = new THREE.GridHelper(size, GRID, 0xb6ff3d, 0x3b5a1d);
    grid.position.y = 0.01;
    this.scene.add(grid);

    // 蛇身材质（管状体每步重建，材质复用）
    this.snakeMaterial = new THREE.MeshStandardMaterial({
      color: 0xc8ff5e,
      emissive: 0x7ac21f,
      emissiveIntensity: 1.8,
      roughness: 0.28,
      metalness: 0.25
    });

    // 头
    const headGeo = new THREE.SphereGeometry(SNAKE_RADIUS * 1.4, 16, 12);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xf4ffe0,
      emissive: 0xb6ff3d,
      emissiveIntensity: 2.6,
      roughness: 0.2
    });
    this.headMesh = new THREE.Mesh(headGeo, headMat);
    this.scene.add(this.headMesh);

    // 食物
    const foodGeo = new THREE.IcosahedronGeometry(0.34, 0);
    const foodMat = new THREE.MeshStandardMaterial({
      color: 0xff8ae8,
      emissive: 0xff2fb4,
      emissiveIntensity: 2.8,
      roughness: 0.25
    });
    this.foodMesh = new THREE.Mesh(foodGeo, foodMat);
    this.scene.add(this.foodMesh);

    // 泛光
    this.composer = new this.kit.EffectComposer(this.renderer);
    this.composer.addPass(new this.kit.RenderPass(this.scene, this.camera));
    this.composer.addPass(new this.kit.UnrealBloomPass(
      new THREE.Vector2(this.viewWidth, this.viewHeight),
      1.05,
      0.7,
      0.18
    ));
    this.composer.addPass(new this.kit.OutputPass());
  }

  // ========== 输入 ==========
  private setupInput() {
    this.input = new InputManager(document);
    // 方向键与 WASD 由 core/input 归一化
    this.input.onDirection(direction => this.turn(direction));
    // 在画面上滑动也能转
    this.input.onSwipe(this.canvas, direction => this.turn(direction));
    this.input.onKey('Enter', () => {
      if (this.over) this.reset();
    });
    this.input.onHold('Shift', down => this.setBoost(down));
    this.input.onHold(' ', down => this.setBoost(down));

    // 触屏方向键
    const keys = this.root.querySelectorAll<HTMLElement>('.cn-key[data-dir]');
    keys.forEach(key => {
      const dir = key.dataset.dir as Dir | undefined;
      if (!dir) return;
      const press = (event: Event) => {
        event.preventDefault();
        key.classList.add('is-down');
        this.turn(dir);
      };
      const release = (event: Event) => {
        event.preventDefault();
        key.classList.remove('is-down');
      };
      key.addEventListener('pointerdown', press);
      key.addEventListener('pointerup', release);
      key.addEventListener('pointerleave', release);
      key.addEventListener('pointercancel', release);
    });

    const boostKey = this.root.querySelector<HTMLElement>('.cn-key[data-hold="boost"]');
    if (boostKey) {
      const press = (event: Event) => {
        event.preventDefault();
        const e = event as PointerEvent;
        if (boostKey.setPointerCapture) {
          try { boostKey.setPointerCapture(e.pointerId); } catch (err) { /* 某些环境不支持 */ }
        }
        boostKey.classList.add('is-down');
        this.setBoost(true);
      };
      const release = (event: Event) => {
        event.preventDefault();
        boostKey.classList.remove('is-down');
        this.setBoost(false);
      };
      boostKey.addEventListener('pointerdown', press);
      boostKey.addEventListener('pointerup', release);
      boostKey.addEventListener('pointerleave', release);
      boostKey.addEventListener('pointercancel', release);
    }
  }

  private setBoost(down: boolean) {
    if (this.over) return;
    const wasBoosting = this.boosting;
    this.boostHeld = down;
    if (down && !wasBoosting && this.boostEnergy > 0) audio.play('blip');
  }

  // 转向：一个 tick 内只接受一次，且不允许 180° 反向
  private turn(direction: Direction) {
    if (this.over) return;
    const base = this.pendingDir || this.dir;
    if (direction === base) return;
    if (isOpposite(direction, base)) return;
    this.pendingDir = direction;
  }

  // ========== 开局 / 重开 ==========
  reset() {
    this.body = createBody();
    this.dir = 'right';
    this.pendingDir = null;
    this.food = spawnFood(this.body);
    this.score = 0;
    this.over = false;
    this.won = false;
    this.stepAccumulator = 0;
    this.elapsed = 0;
    this.boostHeld = false;
    this.boostEnergy = BOOST_MAX;
    this.boosting = false;
    this.foodMesh.visible = true;
    this.foodMesh.position.copy(this.cellToWorld(this.food));
    this.overlay.hide();
    this.rebuildSnake();
    this.updateHud();
  }

  // ========== 走一步 ==========
  private advance() {
    if (this.pendingDir) {
      this.dir = this.pendingDir;
      this.pendingDir = null;
    }

    const result = stepSnake(this.body, this.dir, this.food);
    if (result.dead) {
      this.over = true;
      audio.play('lose');
      this.showResult('游戏结束', '得分 ' + this.score + ' · 长度 ' + this.body.length);
      this.updateHud();
      return;
    }

    this.body = result.body;

    if (result.ate) {
      this.score += 10;
      audio.play('eat');
      const next = spawnFood(this.body);
      if (next.x < 0) {
        // 棋盘被占满 = 通关
        this.over = true;
        this.won = true;
        this.foodMesh.visible = false;
        audio.play('win');
        this.showResult('满屏通关！', '长度 ' + this.body.length + ' · 得分 ' + this.score);
        this.updateHud();
        return;
      }
      this.food = next;
      this.foodMesh.position.copy(this.cellToWorld(this.food));
    }

    this.rebuildSnake();
    this.updateHud();
  }

  // 按当前蛇身重建霓虹管
  private rebuildSnake() {
    const { THREE } = this.kit;

    if (this.snakeMesh) {
      this.scene.remove(this.snakeMesh);
      // 每步都会重建几何体，旧的一定要手动释放，否则显存会一路涨
      this.snakeMesh.geometry.dispose();
      this.snakeMesh = null;
    }

    const points = this.body.map(cell => this.cellToWorld(cell));
    // CatmullRomCurve3 至少要两个点
    if (points.length < 2) points.push(points[0].clone());
    const curve = new THREE.CatmullRomCurve3(points);
    const segments = Math.min(400, Math.max(12, this.body.length * 6));
    const geometry = new THREE.TubeGeometry(curve, segments, SNAKE_RADIUS, 8, false);

    this.snakeMesh = new THREE.Mesh(geometry, this.snakeMaterial);
    this.scene.add(this.snakeMesh);

    const head = this.cellToWorld(this.body[0]);
    this.headMesh.position.copy(head);
  }

  // 棋盘格 -> 世界坐标
  private cellToWorld(cell: Vec2, y = SNAKE_Y) {
    const { THREE } = this.kit;
    const half = (GRID - 1) / 2;
    return new THREE.Vector3((cell.x - half) * CELL, y, (cell.z - half) * CELL);
  }

  // ========== 每帧更新 ==========
  private update(dt: number) {
    this.elapsed += dt;

    // 食物自转与呼吸
    this.foodMesh.rotation.y += dt * 1.6;
    this.foodMesh.rotation.x += dt * 0.9;
    const pulse = 1 + Math.sin(this.elapsed * 4) * 0.12;
    this.foodMesh.scale.setScalar(pulse);

    if (this.over) return;

    const boost = stepBoost(this.boostEnergy, this.boostHeld, dt);
    this.boostEnergy = boost.energy;
    this.boosting = boost.active;
    this.snakeMaterial.emissiveIntensity = this.boosting ? 3.2 : 1.8;
    this.headMesh.scale.setScalar(this.boosting ? 1.25 : 1);
    this.updateBoostHud();

    this.stepAccumulator += dt;
    const interval = boostedInterval(this.score, this.boosting);
    let guard = 0;
    while (this.stepAccumulator >= interval && !this.over && guard < 4) {
      this.stepAccumulator -= interval;
      this.advance();
      guard++;
    }
  }

  // ========== 计数 ==========
  private updateHud() {
    if (this.score > this.best) {
      this.best = this.score;
      storage.set(BEST_KEY, this.best);
    }
    this.hud.setItem(0, this.score);
    this.hud.setItem(1, this.best);
    this.hud.setItem(2, this.body.length);
    this.updateBoostHud();
  }

  private updateBoostHud() {
    this.hud.setItem(3, Math.round(this.boostEnergy));
    const fill = this.root.querySelector<HTMLElement>('.ns-boost-fill');
    if (fill) fill.style.width = this.boostEnergy + '%';
  }

  private showResult(title: string, desc: string) {
    this.boostHeld = false;
    this.boosting = false;
    this.snakeMaterial.emissiveIntensity = 1.8;
    this.headMesh.scale.setScalar(1);
    const box = this.overlay.el.querySelector('.ns-over')!;
    box.innerHTML = '';
    const titleEl = document.createElement('div');
    titleEl.className = 'ns-over-title';
    titleEl.textContent = title;
    const descEl = document.createElement('div');
    descEl.className = 'ns-over-desc';
    descEl.textContent = desc;
    box.appendChild(titleEl);
    box.appendChild(descEl);
    box.appendChild(createButton({
      label: '再来一局',
      onClick: () => {
        audio.play('click');
        this.reset();
      }
    }));
    this.overlay.show();
  }

  // ========== 画布与渲染 ==========
  private resize = () => {
    const stage = this.canvas.parentElement!;
    const width = stage.clientWidth || 400;
    const height = stage.clientHeight || Math.round(width * 0.66);
    this.viewWidth = width;
    this.viewHeight = height;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.composer.setSize(width, height);
  };

  private render() {
    this.composer.render();
  }

  // ========== 销毁 ==========
  destroy() {
    this.loop.stop();
    this.input.destroy();
    window.removeEventListener('resize', this.resize);
    this.resizeObserver?.disconnect();

    // 释放 GPU 资源
    this.scene.traverse((object: any) => {
      if (object.geometry) object.geometry.dispose();
      const material = object.material;
      if (Array.isArray(material)) {
        for (const m of material) if (m.dispose) m.dispose();
      } else if (material && material.dispose) {
        material.dispose();
      }
    });
    this.scene.clear();
    this.snakeMesh = null;
    if (this.composer) this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}