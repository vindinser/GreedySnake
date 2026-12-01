// 五子棋：HTML 模板
const GAME_TEMPLATE = `
<div class="gm">
  <!-- 顶部：标题与计数 -->
  <div class="gm-top">
    <div class="gm-brand">
      <div class="gm-title">五子棋</div>
      <div class="gm-sub">GOMOKU</div>
    </div>
    <div class="gm-hud" id="hudSlot"></div>
  </div>

  <!-- 工具栏 -->
  <div class="gm-toolbar" id="toolbar"></div>

  <!-- 棋盘 -->
  <div class="gm-stage">
    <canvas id="canvas"></canvas>
  </div>

  <!-- 状态提示 -->
  <div class="gm-hint" id="hint">轮到你落子</div>
</div>
`

export default GAME_TEMPLATE
