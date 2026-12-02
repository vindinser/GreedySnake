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

  <!-- 操作提示 -->
  <div class="as-hint">← → 转向 · ↑ 推进 · 空格射击</div>
</div>
`

export default GAME_TEMPLATE