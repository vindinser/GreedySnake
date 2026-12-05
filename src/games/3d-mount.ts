import type { GameInstance } from './types'
import { createButton, createLoading, createOverlay } from '../ui'

export interface Lazy3dOptions {
  container: HTMLElement
  load: () => Promise<GameInstance>
  errorLabel?: string
}

// 3D 游戏异步挂载：加载占位、取消保护、失败重试只写这一份。
export function mountLazy3d(options: Lazy3dOptions): GameInstance {
  const { container } = options
  let cancelled = false
  let loading = false
  let game: GameInstance | null = null

  const showError = (err: unknown, retry: () => void) => {
    const overlay = createOverlay({
      html: '<div class="gs-error"><div class="gs-error-title">3D 引擎加载失败</div><div class="gs-error-msg"></div></div>'
    })
    const msgEl = overlay.el.querySelector('.gs-error-msg')
    if (msgEl) msgEl.textContent = err instanceof Error ? err.message : String(err)
    const box = overlay.el.querySelector('.gs-error')
    if (box) {
      box.appendChild(createButton({
        label: '重试',
        onClick: () => {
          overlay.hide()
          retry()
        }
      }))
    }
    container.innerHTML = ''
    container.appendChild(overlay.el)
    overlay.show()
  }

  const load = () => {
    if (cancelled || loading) return
    loading = true
    container.innerHTML = ''
    container.appendChild(createLoading('正在准备 3D 场景…'))

    options.load()
      .then(instance => {
        loading = false
        container.querySelector('.gs-loading')?.remove()
        if (cancelled) {
          instance.destroy()
          return
        }
        game = instance
      })
      .catch(err => {
        loading = false
        if (cancelled) return
        console.error(`${options.errorLabel || '3D 游戏'}加载失败:`, err)
        showError(err, load)
      })
  }

  load()

  return {
    destroy() {
      cancelled = true
      if (game) {
        game.destroy()
        game = null
      }
    }
  }
}
