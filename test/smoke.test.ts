import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import games from '../src/games'
import { CATEGORY_LABELS } from '../src/games/types'
import { FAKE_TIMERS } from './fake-timers'

describe('游戏注册表冒烟测试', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: FAKE_TIMERS });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('注册表非空', () => {
    expect(games.length).toBeGreaterThan(0);
  });

  it('每款游戏的 id 唯一', () => {
    const ids = games.map(g => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // 主页卡片墙依赖这两个字段，缺一个就会变成没有配色的灰卡片 / 不出现在任何分类里
  it('每款游戏都有合法的强调色', () => {
    for (const game of games) {
      expect(game.accent, `${game.id} 缺少 accent`).toBeDefined();
      expect(game.accent, `${game.id} 的 accent 不是合法十六进制`).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it('每款游戏都有分类，且分类都有中文名', () => {
    for (const game of games) {
      expect(game.category, `${game.id} 缺少 category`).toBeDefined();
      expect(Object.keys(CATEGORY_LABELS)).toContain(game.category);
    }
  });

  it('能检出未清理的 timer（检测手段本身有效）', () => {
    const interval = setInterval(() => { }, 1000);
    expect(vi.getTimerCount()).toBe(1);
    clearInterval(interval);
    expect(vi.getTimerCount()).toBe(0);
  });

  for (const game of games) {
    it(`${game.id}：连续两轮挂载 → 销毁，无异常且无残留 timer`, () => {
      const container = document.createElement('div');
      document.body.appendChild(container);

      for (let round = 0; round < 2; round++) {
        // 记录挂载前的定时器数量，作为"无残留"的基线
        const baseline = vi.getTimerCount();

        const instance = game.mount(container);

        // 游戏确实渲染出了内容
        expect(container.innerHTML.length).toBeGreaterThan(0);

        instance.destroy();

        // 销毁后不允许新增残留的定时器
        expect(vi.getTimerCount()).toBe(baseline);
        container.innerHTML = '';
      }

      document.body.removeChild(container);
    });
  }
});
