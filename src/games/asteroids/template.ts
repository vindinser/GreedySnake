// 小行星：HTML 模板
const GAME_TEMPLATE = `
<div class="as">
  <!-- 顶部：标题与计数 -->
  <div class="as-top">
    <div class="as-brand">
      <div class="as-title">小行星</div>
      <div class="as-sub">ASTEROIDS</div>
    </div>
    <div class="as-hud" id="hudSlot"></div>
  </div>

  <!-- 画面 -->
  <div class="as-stage">
    <canvas id="canvas"></canvas>
  </div>

  <!-- 触屏按键：手机上也能转向、推进、开火 -->
  <div class="as-controls">
    <div class="as-pad">
      <button type="button" class="as-key as-key--turn" data-hold="left" aria-label="左转">◀</button>
      <button type="button" class="as-key as-key--turn" data-hold="right" aria-label="右转">▶</button>
    </div>
    <button type="button" class="as-key as-key--wide" data-hold="thrust" aria-label="推进">▲ 推进</button>
    <button type="button" class="as-key as-key--fire" data-hold="fire" aria-label="开火">开火</button>
  </div>

  <!-- 操作提示 -->
  <div class="as-hint">键盘：← → 转向 · ↑ 推进 · 空格射击 ／ 手机：用下面的按键</div>
</div>
`

export default GAME_TEMPLATE