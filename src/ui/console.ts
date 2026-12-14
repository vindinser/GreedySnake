import { audio } from '../core/audio'
import { storage } from '../core/storage'

export type ShellId = 'portrait' | 'hybrid' | 'wide' | 'arcade' | 'immersive'
export type BodyId = 'classic' | 'midnight' | 'ivory' | 'neon' | 'custom'
export type BodySelection = BodyId | 'auto'

export interface ConsoleButton {
  id: string
  label: string
  caption?: string
  hold?: boolean
  shape?: 'round' | 'wide' | 'pill'
  dir?: 'up' | 'down' | 'left' | 'right'
}

export interface ConsoleOptions {
  gameId: string
  accent: string
  shellDefault?: ShellId
  bodyDefault?: BodySelection
  brand?: string
  screenLabel?: string
  bottomText?: string
  dpad?: 'cross' | 'leftright' | 'none'
  center?: Array<'start' | 'select'>
  actions?: ConsoleButton[]
  hudSlot?: boolean
}

export interface ConsoleRefs {
  el: HTMLElement
  screen: HTMLElement
  stage: HTMLElement
  buttons: Record<string, HTMLElement>
  setShell(shell: ShellId): void
  setBody(body: BodySelection, customColor?: string): void
  dispose(): void
}

interface BodyPalette {
  shellA: string
  shellB: string
  shellC: string
  shellEdge: string
  shellText: string
  faceA: string
  faceB: string
  faceEdge: string
  faceText: string
  onA: string
  onB: string
  onGlow: string
  accentA: string
  accentB: string
}

const SHELLS: ShellId[] = ['portrait', 'hybrid', 'wide', 'arcade', 'immersive']
const BODIES: BodySelection[] = ['classic', 'midnight', 'ivory', 'neon', 'auto', 'custom']

const CLASSIC: BodyPalette = {
  shellA: '#3a3a3a', shellB: '#2c2c2c', shellC: '#1a1a1a', shellEdge: '#555', shellText: '#888',
  faceA: '#444', faceB: '#222', faceEdge: '#555', faceText: '#999',
  onA: '#222', onB: '#444', onGlow: 'rgba(255,255,255,.12)',
  accentA: '#cc3333', accentB: '#aa2222'
}

function parseHex(hex: string): [number, number, number] {
  const value = hex.replace('#', '')
  const full = value.length === 3 ? value.split('').map(c => c + c).join('') : value
  const n = Number.parseInt(full, 16)
  if (!Number.isFinite(n)) return [60, 60, 60]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function toHex(rgb: [number, number, number]): string {
  return '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
}

function mix(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function luminance(rgb: [number, number, number]): number {
  const values = rgb.map(v => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722
}

function textOn(rgb: [number, number, number]): string {
  const l = luminance(rgb)
  const whiteContrast = 1.05 / (l + 0.05)
  const blackContrast = (l + 0.05) / 0.05
  return whiteContrast >= blackContrast ? '#ffffff' : '#111111'
}

function rgba(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`
}

export function deriveBodyPalette(baseHex: string): BodyPalette {
  const base = parseHex(baseHex)
  const white: [number, number, number] = [255, 255, 255]
  const black: [number, number, number] = [0, 0, 0]
  const shellB = base
  const faceB = mix(base, black, 0.25)
  return {
    shellA: toHex(mix(base, white, 0.08)),
    shellB: toHex(shellB),
    shellC: toHex(mix(base, black, 0.55)),
    shellEdge: toHex(mix(base, white, 0.25)),
    shellText: textOn(shellB),
    faceA: toHex(mix(base, white, 0.12)),
    faceB: toHex(faceB),
    faceEdge: toHex(mix(base, white, 0.3)),
    faceText: textOn(faceB),
    onA: toHex(mix(base, white, 0.35)),
    onB: toHex(base),
    onGlow: rgba(base, 0.45),
    accentA: toHex(mix(base, white, 0.2)),
    accentB: toHex(mix(base, black, 0.15))
  }
}

function paletteFor(body: BodySelection, accent: string, customColor: string): BodyPalette {
  if (body === 'classic') return CLASSIC
  if (body === 'midnight') return deriveBodyPalette('#1b2233')
  if (body === 'ivory') return deriveBodyPalette('#e8e0d0')
  if (body === 'custom') return deriveBodyPalette(customColor)
  return deriveBodyPalette(accent)
}

function applyPalette(el: HTMLElement, palette: BodyPalette) {
  const values: Record<string, string> = {
    '--cn-shell-a': palette.shellA,
    '--cn-shell-b': palette.shellB,
    '--cn-shell-c': palette.shellC,
    '--cn-shell-edge': palette.shellEdge,
    '--cn-shell-text': palette.shellText,
    '--cn-face-a': palette.faceA,
    '--cn-face-b': palette.faceB,
    '--cn-face-edge': palette.faceEdge,
    '--cn-face-text': palette.faceText,
    '--cn-on-a': palette.onA,
    '--cn-on-b': palette.onB,
    '--cn-on-glow': palette.onGlow,
    '--cn-accent-a': palette.accentA,
    '--cn-accent-b': palette.accentB
  }
  for (const [key, value] of Object.entries(values)) el.style.setProperty(key, value)
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

function dpadMarkup(mode: ConsoleOptions['dpad']): string {
  if (mode === 'none') return ''
  const dirs = mode === 'cross'
    ? ['up', 'left', 'down', 'right']
    : ['left', 'right']
  const symbols: Record<string, string> = { up: '▲', left: '◀', down: '▼', right: '▶' }
  return `<div class="cn-pad cn-pad--${mode}">${dirs.map(dir =>
    `<button type="button" class="cn-key cn-key--${dir}" data-dir="${dir}" aria-label="${dir}">${symbols[dir]}</button>`
  ).join('')}${mode === 'cross' ? '<div class="cn-pad-center"></div>' : ''}</div>`
}

function centerMarkup(items: ConsoleOptions['center'] = []): string {
  if (!items.length) return ''
  return `<div class="cn-center">${items.map(item =>
    `<button type="button" class="cn-key cn-key--${item}" data-action="${item}">${item.toUpperCase()}</button>`
  ).join('')}</div>`
}

function actionsMarkup(actions: ConsoleButton[] = []): string {
  if (!actions.length) return ''
  return `<div class="cn-actions">${actions.map(action =>
    `<button type="button" class="cn-key cn-key--action cn-key--${action.shape || 'round'}" data-hold="${action.id}" aria-label="${escapeHtml(action.caption || action.label)}">
      <span class="cn-key-label">${escapeHtml(action.label)}</span>
      ${action.caption ? `<span class="cn-key-caption">${escapeHtml(action.caption)}</span>` : ''}
    </button>`
  ).join('')}</div>`
}

function pickerMarkup(): string {
  const shellCards = [
    ['portrait', '复古竖机', '小屏 · 装饰完整'],
    ['hybrid', '大屏掌机', '大屏 · 控制条'],
    ['wide', '横式掌机', '横屏 · 按键两侧'],
    ['arcade', '街机柜', '4:3 屏 · 斜面板'],
    ['immersive', '全幅沉浸', '占满视口 · 浮动按键']
  ]
  const bodyCards = [
    ['classic', '经典灰'],
    ['midnight', '午夜蓝'],
    ['ivory', '米白'],
    ['neon', '霓虹'],
    ['auto', '跟随游戏'],
    ['custom', '自定义']
  ]
  return `<div class="cn-picker gs-overlay" aria-hidden="true">
    <div class="cn-picker-panel">
      <div class="cn-picker-head">
        <span>外观</span>
        <button type="button" class="cn-picker-close" data-close-picker aria-label="关闭">×</button>
      </div>
      <div class="cn-picker-tabs">
        <button type="button" class="active" data-picker-tab="shell">外形</button>
        <button type="button" data-picker-tab="body">机身</button>
      </div>
      <div class="cn-picker-panel" data-picker-panel="shell">
        ${shellCards.map(([id, name, desc]) => `<button type="button" class="cn-choice" data-shell-choice="${id}">
          <span class="cn-choice-title">${name}</span><span class="cn-choice-desc">${desc}</span>
        </button>`).join('')}
        <div class="cn-immersive-tools" data-immersive-tools hidden>
          <button type="button" class="cn-choice cn-choice--tool" data-immersive-exit>退出全幅</button>
          <button type="button" class="cn-choice cn-choice--tool" data-immersive-toggle>隐藏按键</button>
        </div>
      </div>
      <div class="cn-picker-panel" data-picker-panel="body" hidden>
        ${bodyCards.map(([id, name]) => `<button type="button" class="cn-choice cn-choice--body" data-body-choice="${id}">${name}</button>`).join('')}
        <label class="cn-custom-color">自定义主色 <input type="color" data-custom-color value="#35e0d0"></label>
      </div>
      <button type="button" class="cn-picker-done" data-close-picker>完成</button>
    </div>
  </div>`
}

export function renderConsoleTemplate(options: ConsoleOptions): string {
  const shell = options.shellDefault || 'hybrid'
  return `<div class="console console--${shell}" data-shell="${shell}">
    <div class="cn-marquee">
      <span class="cn-brand">${escapeHtml(options.brand || 'ZhangShuang')}</span>
      <span class="cn-screen-label">${escapeHtml(options.screenLabel || '')}</span>
      <button type="button" class="cn-exit-btn cn-immersive-only" data-immersive-exit aria-label="退出全幅">退出</button>
      <button type="button" class="cn-appearance-btn" aria-label="更改外壳与机身">外观</button>
    </div>
    <div class="cn-screen">
      ${options.hudSlot ? '<div class="cn-hud" id="hudSlot"></div>' : ''}
      <div class="cn-stage"><canvas id="canvas"></canvas></div>
    </div>
    <div class="cn-controls">
      ${dpadMarkup(options.dpad)}
      ${centerMarkup(options.center)}
      ${actionsMarkup(options.actions)}
    </div>
    <div class="cn-decor">
      <div class="speaker-grille"><span></span><span></span><span></span><span></span><span></span></div>
      <div class="led-light on"></div>
      <span class="cn-bottom-text">${escapeHtml(options.bottomText || '')}</span>
    </div>
    ${pickerMarkup()}
  </div>`
}

export function createConsole(container: HTMLElement, options: ConsoleOptions): ConsoleRefs {
  container.innerHTML = renderConsoleTemplate(options)
  const el = container.querySelector<HTMLElement>('.console')!
  const screen = container.querySelector<HTMLElement>('.cn-screen')!
  const stage = container.querySelector<HTMLElement>('.cn-stage')!
  const appearanceBtn = container.querySelector<HTMLElement>('.cn-appearance-btn')!
  const marqueeExit = container.querySelector<HTMLElement>('.cn-marquee [data-immersive-exit]')
  const picker = container.querySelector<HTMLElement>('.cn-picker')!
  const customColor = container.querySelector<HTMLInputElement>('[data-custom-color]')!
  const buttons: Record<string, HTMLElement> = {}
  container.querySelectorAll<HTMLElement>('.cn-key').forEach(button => {
    const id = button.dataset.dir || button.dataset.hold || button.dataset.action
    if (id) buttons[id] = button
  })

  const allowedShells = SHELLS
  const storedShell = storage.get<ShellId>(`shell.${options.gameId}`, options.shellDefault || 'hybrid')
  let currentShell = allowedShells.includes(storedShell) ? storedShell : (options.shellDefault || 'hybrid')
  const immersiveTools = container.querySelector<HTMLElement>('[data-immersive-tools]')!
  const immersiveToggle = container.querySelector<HTMLElement>('[data-immersive-toggle]')!
  // 退出全幅要回到玩家上一套有边框的外壳
  let lastWindowedShell: ShellId = currentShell === 'immersive' ? (options.shellDefault || 'hybrid') : currentShell
  let controlsHidden = false
  const storedBody = storage.get<BodySelection>(`console.body.${options.gameId}`, options.bodyDefault || 'auto')
  let currentBody = BODIES.includes(storedBody) ? storedBody : (options.bodyDefault || 'auto')
  let currentColor = storage.get<string>(`console.color.${options.gameId}`, options.accent)
  if (!/^#[0-9a-fA-F]{6}$/.test(currentColor)) currentColor = options.accent
  customColor.value = currentColor

  const applyShell = (shell: ShellId, persist = true) => {
    currentShell = shell
    if (shell !== 'immersive') lastWindowedShell = shell
    el.classList.remove(...SHELLS.map(id => `console--${id}`))
    el.classList.add(`console--${shell}`)
    el.dataset.shell = shell
    immersiveTools.hidden = shell !== 'immersive'
    // 按键浮层只在全幅模式下可隐藏；换壳时恢复显示，避免切到别的外壳后按键消失
    controlsHidden = false
    el.classList.remove('cn-ctrl-hidden')
    immersiveToggle.textContent = '隐藏按键'
    if (persist) storage.set(`shell.${options.gameId}`, shell)
  }
  const applyBody = (body: BodySelection, persist = true) => {
    currentBody = body
    applyPalette(el, paletteFor(body, options.accent, currentColor))
    el.dataset.body = body
    if (persist) storage.set(`console.body.${options.gameId}`, body)
  }
  applyShell(currentShell, false)
  applyBody(currentBody, false)

  const openPicker = () => {
    picker.classList.add('show')
    picker.setAttribute('aria-hidden', 'false')
    audio.play('click')
  }
  const closePicker = () => {
    picker.classList.remove('show')
    picker.setAttribute('aria-hidden', 'true')
  }
  const showTab = (tab: string) => {
    container.querySelectorAll<HTMLElement>('[data-picker-tab]').forEach(button => {
      button.classList.toggle('active', button.dataset.pickerTab === tab)
    })
    container.querySelectorAll<HTMLElement>('[data-picker-panel]').forEach(panel => {
      panel.hidden = panel.dataset.pickerPanel !== tab
    })
  }

  const exitImmersive = () => {
    applyShell(lastWindowedShell)
    closePicker()
    audio.play('click')
  }

  const onClick = (event: Event) => {
    const target = event.target as HTMLElement
    const shellChoice = target.closest<HTMLElement>('[data-shell-choice]')
    const bodyChoice = target.closest<HTMLElement>('[data-body-choice]')
    const tab = target.closest<HTMLElement>('[data-picker-tab]')
    if (shellChoice) {
      applyShell(shellChoice.dataset.shellChoice as ShellId)
      audio.play('click')
    } else if (target.closest('[data-immersive-exit]')) {
      exitImmersive()
    } else if (target.closest('[data-immersive-toggle]')) {
      controlsHidden = !controlsHidden
      el.classList.toggle('cn-ctrl-hidden', controlsHidden)
      immersiveToggle.textContent = controlsHidden ? '显示按键' : '隐藏按键'
      audio.play('click')
    } else if (bodyChoice) {
      applyBody(bodyChoice.dataset.bodyChoice as BodySelection)
      audio.play('click')
    } else if (tab) {
      showTab(tab.dataset.pickerTab!)
    } else if (target.closest('[data-close-picker]')) {
      closePicker()
    }
  }
  const onColor = () => {
    currentColor = customColor.value
    storage.set(`console.color.${options.gameId}`, currentColor)
    applyBody('custom')
  }

  appearanceBtn.addEventListener('click', openPicker)
  picker.addEventListener('click', onClick)
  marqueeExit?.addEventListener('click', exitImmersive)
  customColor.addEventListener('input', onColor)

  return {
    el,
    screen,
    stage,
    buttons,
    setShell(shell) { applyShell(shell) },
    setBody(body, custom) {
      if (custom && /^#[0-9a-fA-F]{6}$/.test(custom)) {
        currentColor = custom
        customColor.value = custom
        storage.set(`console.color.${options.gameId}`, custom)
      }
      applyBody(body)
    },
    dispose() {
      appearanceBtn.removeEventListener('click', openPicker)
      picker.removeEventListener('click', onClick)
      marqueeExit?.removeEventListener('click', exitImmersive)
      customColor.removeEventListener('input', onColor)
    }
  }
}
