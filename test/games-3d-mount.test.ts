import { describe, it, expect, vi } from 'vitest'
import { mountLazy3d } from '../src/games/3d-mount'
import type { GameInstance } from '../src/games/types'

const flush = async () => {
  await Promise.resolve()
  await Promise.resolve()
}

describe('games/mountLazy3d', () => {
  it('立即显示加载占位，解析后接管容器', async () => {
    const container = document.createElement('div')
    let resolve!: (instance: GameInstance) => void
    const pending = new Promise<GameInstance>(r => { resolve = r })
    const mounted = mountLazy3d({ container, load: () => pending })
    expect(container.querySelector('.gs-loading')).toBeTruthy()

    const game = { destroy: vi.fn() }
    resolve(game)
    await flush()
    expect(container.querySelector('.gs-loading')).toBeNull()
    mounted.destroy()
    expect(game.destroy).toHaveBeenCalledTimes(1)
  })

  it('加载完成前离开，解析后仍销毁实例', async () => {
    const container = document.createElement('div')
    let resolve!: (instance: GameInstance) => void
    const pending = new Promise<GameInstance>(r => { resolve = r })
    const mounted = mountLazy3d({ container, load: () => pending })
    mounted.destroy()

    const game = { destroy: vi.fn() }
    resolve(game)
    await flush()
    expect(game.destroy).toHaveBeenCalledTimes(1)
  })

  it('失败后显示重试，点击重试重新加载', async () => {
    const container = document.createElement('div')
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const game = { destroy: vi.fn() }
    const load = vi.fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(game)
    const mounted = mountLazy3d({ container, load })
    await flush()

    expect(container.querySelector('.gs-error')).toBeTruthy()
    const retry = [...container.querySelectorAll('button')].find(button => button.textContent === '重试')
    expect(retry).toBeTruthy()
    retry!.click()
    await flush()
    expect(load).toHaveBeenCalledTimes(2)
    expect(container.querySelector('.gs-error')).toBeNull()
    mounted.destroy()
    errorSpy.mockRestore()
  })

  it('离开后发生的失败不显示错误层', async () => {
    const container = document.createElement('div')
    let reject!: (error: Error) => void
    const pending = new Promise<GameInstance>((_resolve, r) => { reject = r })
    const mounted = mountLazy3d({ container, load: () => pending })
    mounted.destroy()
    reject(new Error('boom'))
    await flush()
    expect(container.querySelector('.gs-error')).toBeNull()
  })
})
