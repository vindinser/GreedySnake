// 霓虹 3D 贪吃蛇：HTML 模板
const GAME_TEMPLATE = `
<div class="ns">
  <!-- 顶部：标题与计数 -->
  <div class="ns-top">
    <div class="ns-brand">
      <div class="ns-title">霓虹贪吃蛇</div>
      <div class="ns-sub">NEON SNAKE 3D</div>
    </div>
    <div class="ns-hud" id="hudSlot"></div>
  </div>

  <!-- 画面 -->
  <div class="ns-stage">
    <canvas id="canvas"></canvas>
  </div>

  <!-- 方向键：手机上唯一的操控入口 -->
  <div class="ns-controls">
    <div class="ns-dpad">
      <button type="button" class="ns-key ns-key--up" data-dir="up" aria-label="上">▲</button>
      <button type="button" class="ns-key ns-key--left" data-dir="left" aria-label="左">◀</button>
      <button type="button" class="ns-key ns-key--down" data-dir="down" aria-label="下">▼</button>
      <button type="button" class="ns-key ns-key--right" data-dir="right" aria-label="右">▶</button>
    </div>
    <div class="ns-hint">键盘方向键 / WASD ／ 手机上用方向键或在画面上滑动<br>吃到光点变长并加速，撞墙或撞到自己就结束</div>
  </div>
</div>
`

export default GAME_TEMPLATE