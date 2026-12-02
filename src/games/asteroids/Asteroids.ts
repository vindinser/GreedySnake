import { GameLoop } from '../../core/loop'
import { InputManager } from '../../core/input'
import { audio } from '../../core/audio'
import { storage } from '../../core/storage'
import { createButton, createHud, createOverlay, Hud, Overlay } from '../../ui'
import {
  Asteroid,
  asteroidsForWave,
  BULLET_LIFE,
  BULLET_RADIUS,
  BULLET_SPEED,
  circlesOverlap,
  MAX_BULLETS,
  SHIP_RADIUS,
  Ship,
  shipForward,
  spawnAsteroids,
  splitAsteroid,
  stepAsteroid,
  stepShip,
  asteroidScore
} from './logic'

// three.js 的一整套依赖，由 runtime.ts 动态加载后注入
export interface ThreeKit {
  THREE: typeof import('three');
  EffectComposer: typeof import('three/examples/jsm/postprocessing/EffectComposer.js').EffectComposer;
  RenderPass: typeof import('three/examples/jsm/postprocessing/RenderPass.js').RenderPass;
  UnrealBloomPass: typeof import('three/examples/jsm/postprocessing/UnrealBloomPass.js').UnrealBloomPass;
  OutputPass: typeof import('three/examples/jsm/postprocessing/OutputPass.js').OutputPass;
}

// 最高分存储键
const BEST_KEY = 'asteroids.best';
// 实例上限
const MAX_ASTEROIDS = 64;
const MAX_PARTICLES = 400;
// 初始生命
const START_LIVES = 3;

interface Bullet {
  x: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export default class Asteroids {
  private kit: ThreeKit;
  private root: HTMLElement;
  private canvas!: HTMLCanvasElement;
  private hud!: Hud;
  private overlay!: Overlay;
  private loop: GameLoop;
  private input!: InputManager;

  // three.js 对象
  private renderer!: InstanceType<ThreeKit['THREE']['WebGLRenderer']>;
  private scene!: InstanceType<ThreeKit['THREE']['Scene']>;
  private camera!: InstanceType<ThreeKit['THREE']['PerspectiveCamera']>;
  private composer!: InstanceType<ThreeKit['EffectComposer']>;
  private shipMesh!: InstanceType<ThreeKit['THREE']['Mesh']>;
  private asteroidMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>;
  private bulletMesh!: InstanceType<ThreeKit['THREE']['InstancedMesh']>;
  private particlePoints!: InstanceType<ThreeKit['THREE']['Points']>;
  private particlePositions!: Float32Array;
  private dummy!: InstanceType<ThreeKit['THREE']['Object3D']>;

  // 游戏状态
  private ship: Ship = { x: 0, z: 0, vx: 0, vz: 0, heading: 0 };
  private asteroids: Asteroid[] = [];
  private bullets: Bullet[] = [];
  private particles: Particle[] = [];
  private nextId = 1;
  score = 0;
  best = 0;
  lives = START_LIVES;
  private wave = 1;
  private over = false;
  // 键盘 / 触屏按住状态
  private turnLeft = false;
  private turnRight = false;
  private thrusting = false;
  // 长按开火与射击冷却
  private fireHeld = false;
  private fireCooldown = 0;
  // 屏幕震动剩余时间与强度
  private shake = 0;
  // 画布尺寸
  private viewWidth = 1;
  private viewHeight = 1;

  constructor(container: HTMLElement, kit: ThreeKit) {
    this.kit = kit;
    this.root = container;

    const canvas = container.querySelector<HTMLCanvasElement>('#canvas');
    if (!canvas) throw new Error('小行星缺少画布');
    this.canvas = canvas;

    this.best = storage.get<number>(BEST_KEY, 0);

    this.hud = createHud([
      { label: 'SCORE', value: 0 },
      { label: 'BEST', value: this.best },
      { label: 'WAVE', value: 1 }
    ]);
    const hudSlot = container.querySelector('#hudSlot')!;
    hudSlot.innerHTML = '';
    hudSlot.appendChild(this.hud.el);

    this.overlay = createOverlay({ html: '<div class="as-over"></div>' });
    container.querySelector('.as-stage')!.appendChild(this.overlay.el);

    this.setupThree();
    this.setupInput();

    this.loop = new GameLoop({ update: (dt) => this.update(dt), render: () => this.render() });
    this.resize();
    window.addEventListener('resize', this.resize);

    this.reset();
    this.loop.start();
  }

  // ========== three.js 场景 ==========
  private setupThree() {
    const { THREE } = this.kit;

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false });
    // 移动端别把分辨率拉太满，否则发热掉帧
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x04060c, 1);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x04060c, 220, 420);

    this.camera = new THREE.PerspectiveCamera(50, 1, 1, 900);
    this.camera.position.set(0, 215, 155);
    this.camera.lookAt(0, 0, -6);

    this.scene.add(new THREE.AmbientLight(0x334466, 2.2));
    const key = new THREE.DirectionalLight(0x9fd8ff, 2.4);
    key.position.set(60, 140, 90);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xff7ad9, 1.1);
    rim.position.set(-80, 60, -110);
    this.scene.add(rim);

    // 飞船：圆锥顶点朝向 +z
    const shipGeo = new THREE.ConeGeometry(4.2, 12, 4);
    shipGeo.rotateX(Math.PI / 2);
    const shipMat = new THREE.MeshStandardMaterial({
      color: 0x7fe6ff,
      emissive: 0x1d7fa6,
      emissiveIntensity: 1.4,
      flatShading: true,
      metalness: 0.3,
      roughness: 0.4
    });
    this.shipMesh = new THREE.Mesh(shipGeo, shipMat);
    this.shipMesh.position.set(0, 2, 0);
    this.scene.add(this.shipMesh);

    // 陨石：一个多面体，按实例缩放
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x8e93b8,
      emissive: 0x241d3d,
      emissiveIntensity: 1,
      flatShading: true,
      metalness: 0.2,
      roughness: 0.85
    });
    this.asteroidMesh = new THREE.InstancedMesh(rockGeo, rockMat, MAX_ASTEROIDS);
    this.asteroidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.asteroidMesh.frustumCulled = false;
    this.scene.add(this.asteroidMesh);

    // 子弹：小方块
    const bulletGeo = new THREE.BoxGeometry(1.6, 1.6, 7);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0 });
    this.bulletMesh = new THREE.InstancedMesh(bulletGeo, bulletMat, MAX_BULLETS);
    this.bulletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bulletMesh.frustumCulled = false;
    this.scene.add(this.bulletMesh);

    // 爆炸粒子
    this.particlePositions = new Float32Array(MAX_PARTICLES * 3);
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0xffc78a,
      size: 3.2,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.particlePoints = new THREE.Points(particleGeo, particleMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    // 泛光
    this.composer = new this.kit.EffectComposer(this.renderer);
    this.composer.addPass(new this.kit.RenderPass(this.scene, this.camera));
    const bloom = new this.kit.UnrealBloomPass(
      new THREE.Vector2(this.viewWidth, this.viewHeight),
      0.85,
      0.6,
      0.22
    );
    this.composer.addPass(bloom);
    this.composer.addPass(new this.kit.OutputPass());

    this.dummy = new THREE.Object3D();
  }

  // ========== 输入 ==========
  private setupInput() {
    this.input = new InputManager(document);
    this.input.onHold('ArrowLeft', down => { this.turnLeft = down; });
    this.input.onHold('ArrowRight', down => { this.turnRight = down; });
    this.input.onHold('ArrowUp', down => { this.thrusting = down; });
    this.input.onKey(' ', () => this.fire());
    this.input.onKey('Enter', () => {
      if (this.over) this.reset();
    });
    this.setupTouchControls();
  }

  // 触屏 / 鼠标按键：按住持续转向与推进，开火可长按连发
  private setupTouchControls() {
    const keys = this.root.querySelectorAll<HTMLElement>('.as-key');
    keys.forEach(key => {
      const action = key.dataset.hold;
      if (!action) return;

      const press = (event: Event) => {
        event.preventDefault();
        // 捕获指针：手指滑出按钮也还能收到抬起事件
        const e = event as PointerEvent;
        if (key.setPointerCapture) {
          try { key.setPointerCapture(e.pointerId); } catch (err) { /* 某些环境不支持 */ }
        }
        this.setHold(action, true);
        key.classList.add('is-down');
      };

      const release = (event: Event) => {
        event.preventDefault();
        this.setHold(action, false);
        key.classList.remove('is-down');
      };

      key.addEventListener('pointerdown', press);
      key.addEventListener('pointerup', release);
      key.addEventListener('pointercancel', release);
      key.addEventListener('pointerleave', release);
      // 键盘可达性：聚焦后按空格 / 回车也能触发
      key.addEventListener('keydown', (event: KeyboardEvent) => {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          this.setHold(action, true);
          key.classList.add('is-down');
        }
      });
      key.addEventListener('keyup', (event: KeyboardEvent) => {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          this.setHold(action, false);
          key.classList.remove('is-down');
        }
      });
    });
  }

  private setHold(action: string, down: boolean) {
    if (action === 'left') this.turnLeft = down;
    else if (action === 'right') this.turnRight = down;
    else if (action === 'thrust') this.thrusting = down;
    else if (action === 'fire') this.fireHeld = down;
  }

  // ========== 开局 / 重开 ==========
  reset() {
    this.score = 0;
    this.lives = START_LIVES;
    this.wave = 1;
    this.over = false;
    this.bullets = [];
    this.particles = [];
    this.nextId = 1;
    this.fireCooldown = 0;
    this.ship = { x: 0, z: 0, vx: 0, vz: 0, heading: 0 };
    this.overlay.hide();
    this.startWave();
    this.updateHud();
  }

  private startWave() {
    const count = asteroidsForWave(this.wave);
    this.asteroids = spawnAsteroids(count, this.nextId, this.ship);
    this.nextId += count;
  }

  // ========== 开火 ==========
  private fire() {
    if (this.over) return;
    if (this.fireCooldown > 0) return;
    if (this.bullets.length >= MAX_BULLETS) return;
    const dir = shipForward(this.ship.heading);
    this.bullets.push({
      x: this.ship.x + dir.x * 10,
      z: this.ship.z + dir.z * 10,
      vx: this.ship.vx * 0.3 + dir.x * BULLET_SPEED,
      vz: this.ship.vz * 0.3 + dir.z * BULLET_SPEED,
      life: BULLET_LIFE
    });
    this.fireCooldown = 0.18;
    audio.play('laser');
  }

  // ========== 每帧更新 ==========
  private update(dt: number) {
    // 射击冷却与长按连发
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.fireHeld) this.fire();

    if (this.over) {
      this.updateParticles(dt);
      return;
    }

    // 飞船
    const turn = (this.turnRight ? 1 : 0) - (this.turnLeft ? 1 : 0);
    stepShip(this.ship, turn, this.thrusting, dt);
    this.shipMesh.position.set(this.ship.x, 2, this.ship.z);
    this.shipMesh.rotation.y = this.ship.heading;

    // 陨石
    for (const asteroid of this.asteroids) stepAsteroid(asteroid, dt);

    // 子弹
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bullet = this.bullets[i];
      bullet.life -= dt;
      if (bullet.life <= 0) {
        this.bullets.splice(i, 1);
        continue;
      }
      bullet.x += bullet.vx * dt;
      bullet.z += bullet.vz * dt;
    }

    this.resolveCollisions();
    this.updateParticles(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.4);

    // 一波清完
    if (this.asteroids.length === 0) {
      this.wave++;
      this.startWave();
      this.updateHud();
      audio.play('coin');
    }
  }

  private resolveCollisions() {
    // 子弹打陨石
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bullet = this.bullets[i];
      let hit = false;
      for (let j = this.asteroids.length - 1; j >= 0; j--) {
        const asteroid = this.asteroids[j];
        if (!circlesOverlap(bullet.x, bullet.z, BULLET_RADIUS, asteroid.x, asteroid.z, asteroid.radius)) continue;

        this.score += asteroidScore(asteroid.size);
        this.spawnBurst(asteroid.x, asteroid.z, asteroid.radius);
        this.asteroids.splice(j, 1);
        const pieces = splitAsteroid(asteroid, this.nextId);
        this.nextId += pieces.length;
        this.asteroids.push(...pieces);
        audio.play(asteroid.size === 1 ? 'boom' : 'explode');
        this.shake = Math.min(1, this.shake + (asteroid.size === 3 ? 0.7 : 0.35));
        hit = true;
        break;
      }
      if (hit) {
        this.bullets.splice(i, 1);
        this.updateHud();
      }
    }

    // 陨石撞飞船
    for (const asteroid of this.asteroids) {
      if (!circlesOverlap(this.ship.x, this.ship.z, SHIP_RADIUS, asteroid.x, asteroid.z, asteroid.radius)) continue;
      this.loseLife();
      return;
    }
  }

  private loseLife() {
    this.lives--;
    this.spawnBurst(this.ship.x, this.ship.z, 16);
    this.shake = 1;
    audio.play('lose');
    this.updateHud();

    if (this.lives <= 0) {
      this.over = true;
      this.showGameOver();
      return;
    }

    // 回到中心重新出发，给一点无敌期的效果：清掉附近的陨石
    this.ship.x = 0;
    this.ship.z = 0;
    this.ship.vx = 0;
    this.ship.vz = 0;
    this.ship.heading = 0;
    this.asteroids = this.asteroids.filter(a => Math.hypot(a.x, a.z) > 60);
  }

  // ========== 粒子 ==========
  private spawnBurst(x: number, z: number, radius: number) {
    const count = Math.min(26, 8 + Math.round(radius));
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 90;
      const life = 0.35 + Math.random() * 0.45;
      this.particles.push({
        x,
        y: 2,
        z,
        vx: Math.sin(angle) * speed,
        vy: 20 + Math.random() * 60,
        vz: Math.cos(angle) * speed,
        life,
        maxLife: life
      });
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y += p.vy * dt;
      p.vy -= 90 * dt;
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
    this.hud.setItem(2, this.wave);
  }

  private showGameOver() {
    const box = this.overlay.el.querySelector('.as-over')!;
    box.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'as-over-title';
    title.textContent = '游戏结束';
    const desc = document.createElement('div');
    desc.className = 'as-over-desc';
    desc.textContent = '得分 ' + this.score + ' · 第 ' + this.wave + ' 波';
    box.appendChild(title);
    box.appendChild(desc);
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
    const width = this.canvas.clientWidth || 400;
    const height = Math.round(width * 0.62);
    this.canvas.style.height = height + 'px';
    this.viewWidth = width;
    this.viewHeight = height;

    // 像素比可能随窗口在不同 DPR 的屏幕之间移动而变化，每次都重算，并封顶 2
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.composer.setSize(width, height);
  };

  private render() {
    const { THREE } = this.kit;

    // 陨石
    let index = 0;
    for (const asteroid of this.asteroids) {
      if (index >= MAX_ASTEROIDS) break;
      this.dummy.position.set(asteroid.x, 2, asteroid.z);
      this.dummy.rotation.set(asteroid.rx, asteroid.ry, asteroid.rz);
      this.dummy.scale.setScalar(asteroid.radius);
      this.dummy.updateMatrix();
      this.asteroidMesh.setMatrixAt(index, this.dummy.matrix);
      index++;
    }
    this.asteroidMesh.count = index;
    this.asteroidMesh.instanceMatrix.needsUpdate = true;

    // 子弹
    let bulletIndex = 0;
    for (const bullet of this.bullets) {
      if (bulletIndex >= MAX_BULLETS) break;
      this.dummy.position.set(bullet.x, 2, bullet.z);
      this.dummy.rotation.set(0, Math.atan2(bullet.vx, bullet.vz), 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.bulletMesh.setMatrixAt(bulletIndex, this.dummy.matrix);
      bulletIndex++;
    }
    this.bulletMesh.count = bulletIndex;
    this.bulletMesh.instanceMatrix.needsUpdate = true;

    // 粒子
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      const offset = i * 3;
      if (!p) {
        this.particlePositions[offset] = 0;
        this.particlePositions[offset + 1] = -9999;
        this.particlePositions[offset + 2] = 0;
        continue;
      }
      this.particlePositions[offset] = p.x;
      this.particlePositions[offset + 1] = p.y;
      this.particlePositions[offset + 2] = p.z;
    }
    (this.particlePoints.geometry.getAttribute('position') as InstanceType<ThreeKit['THREE']['BufferAttribute']>).needsUpdate = true;

    // 屏幕震动
    const shakeAmount = this.shake * 4;
    this.camera.position.set(
      (Math.random() * 2 - 1) * shakeAmount,
      215 + (Math.random() * 2 - 1) * shakeAmount,
      155 + (Math.random() * 2 - 1) * shakeAmount
    );
    this.camera.lookAt(0, 0, -6);

    this.composer.render();
  }

  // ========== 销毁 ==========
  destroy() {
    this.loop.stop();
    this.input.destroy();
    window.removeEventListener('resize', this.resize);

    // 释放 GPU 资源：几何体、材质、渲染器、后处理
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
    if (this.composer) this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.asteroids = [];
    this.bullets = [];
    this.particles = [];
  }
}