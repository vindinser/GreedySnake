// Conway 生命游戏：HTML 模板
const GAME_TEMPLATE = `
<div class="life">
  <!-- 顶部：标题与计数 -->
  <div class="life-top">
    <div class="life-brand">
      <div class="life-title">生命游戏</div>
      <div class="life-sub">CONWAY'S GAME OF LIFE</div>
    </div>
    <div class="life-hud" id="hudSlot"></div>
  </div>

  <!-- 工具栏 -->
  <div class="life-toolbar" id="toolbar"></div>

  <!-- 画面 -->
  <div class="life-stage">
    <canvas id="canvas"></canvas>
  </div>

  <!-- 图案库 -->
  <div class="life-patterns" id="patterns"></div>

  <!-- 提示 -->
  <div class="life-hint" id="hint">点格子手动编辑 · 选中图案后点棋盘放置</div>
</div>
`

export default GAME_TEMPLATE
