// 3D 游戏的公共 E2E 断言：挂载、主题、WebGL、非黑像素、色彩层次与返回清理
export async function check3dScene({
  id,
  name,
  theme,
  evaluate,
  check,
  sleep,
  minColors = 15
}) {
  await evaluate(`window.location.hash = '#/${id}'`)

  let mounted = false
  for (let i = 0; i < 60; i++) {
    await sleep(200)
    mounted = await evaluate(`!!document.querySelector('#gameContent canvas')`)
    if (mounted) break
  }
  check(`${name}挂载成功（three.js 按需加载完成）`, mounted === true)
  await sleep(1200)

  const themeOn = await evaluate(`document.body.classList.contains('theme-${theme}')`)
  check(`${name}应用 theme-${theme} 主题`, themeOn === true)

  const gl = await evaluate(`(() => {
    const c = document.querySelector('#gameContent canvas')
    if (!c) return { none: true }
    const context = c.getContext('webgl2') || c.getContext('webgl')
    return {
      size: c.width + 'x' + c.height,
      hasGL: !!context,
      version: context ? context.getParameter(context.VERSION) : ''
    }
  })()`)
  check(`${name}的 3D 画布拿到了 WebGL 上下文`, gl.hasGL === true && !gl.none, JSON.stringify(gl))

  const pixels = await evaluate(`new Promise(resolve => {
    requestAnimationFrame(() => {
      const c = document.querySelector('#gameContent canvas')
      if (!c) { resolve({ nonBlack: 0, colors: 0 }); return }
      const context = c.getContext('webgl2') || c.getContext('webgl')
      if (!context) { resolve({ nonBlack: 0, colors: 0 }); return }
      const w = c.width, h = c.height
      const px = new Uint8Array(w * h * 4)
      context.readPixels(0, 0, w, h, context.RGBA, context.UNSIGNED_BYTE, px)
      let nonBlack = 0
      const colors = new Set()
      for (let i = 0; i < px.length; i += 4 * 37) {
        if (px[i] + px[i + 1] + px[i + 2] > 24) nonBlack++
        colors.add(px[i] + ',' + px[i + 1] + ',' + px[i + 2])
      }
      resolve({ nonBlack, colors: colors.size })
    })
  })`)
  check(`${name}场景已渲染出内容`, pixels.nonBlack > 500, JSON.stringify(pixels))
  check(`${name}的辉光产生了色彩层次`, pixels.colors > minColors, `颜色数 ${pixels.colors}`)

  return { mounted, themeOn, gl, pixels }
}

export async function leave3dGame({ name, theme, evaluate, check, sleep }) {
  await evaluate(`document.getElementById('backBtn').click()`)
  await sleep(500)
  const themeOff = await evaluate(`!document.body.classList.contains('theme-${theme}')`)
  check(`返回主页后${name}主题已移除`, themeOff === true)
}
