import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createButton, createHud, createLoading, createOverlay, createPanel, createConsole, deriveBodyPalette } from '../src/ui'

describe('ui/createButton', () => {
  it('渲染文案与默认样式类', () => {
    const btn = createButton({ label: '开始' });
    expect(btn.textContent).toBe('开始');
    expect(btn.className).toContain('gs-btn');
    expect(btn.className).toContain('gs-btn-primary');
    expect(btn.type).toBe('button');
  });

  it('支持变体与附加类名', () => {
    const btn = createButton({ label: '重试', variant: 'danger', className: 'extra' });
    expect(btn.className).toContain('gs-btn-danger');
    expect(btn.className).toContain('extra');
  });

  it('点击时触发回调', () => {
    let hits = 0;
    const btn = createButton({ label: '点我', onClick: () => hits++ });
    btn.click();
    expect(hits).toBe(1);
  });
});

describe('ui/createPanel', () => {
  it('无标题时内容容器就是自身', () => {
    const panel = createPanel();
    expect(panel.body).toBe(panel.el);
  });

  it('有标题时提供独立的正文区', () => {
    const panel = createPanel({ title: '比分' });
    expect(panel.el.querySelector('.gs-panel-title')?.textContent).toBe('比分');
    expect(panel.body.className).toContain('gs-panel-body');
    expect(panel.body.parentElement).toBe(panel.el);
  });
});

describe('ui/createOverlay', () => {
  it('默认不可见，show / hide 切换状态', () => {
    const overlay = createOverlay({ html: '<p>hi</p>' });
    expect(overlay.visible).toBe(false);
    expect(overlay.el.classList.contains('show')).toBe(false);
    overlay.show();
    expect(overlay.visible).toBe(true);
    expect(overlay.el.classList.contains('show')).toBe(true);
    overlay.hide();
    expect(overlay.visible).toBe(false);
  });

  it('hide 时触发 onClose', () => {
    const onClose = vi.fn();
    const overlay = createOverlay({ onClose });
    overlay.show();
    overlay.hide();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('ui/createHud', () => {
  it('渲染标签与初值', () => {
    const hud = createHud([{ label: 'BEST:', value: 12 }]);
    expect(hud.el.querySelector('.gs-hud-label')?.textContent).toBe('BEST:');
    expect(hud.el.querySelector('.gs-hud-value')?.textContent).toBe('12');
  });

  it('setScore 接受单值与数组', () => {
    const hud = createHud([{ label: 'A', value: 0 }, { label: 'B', value: 0 }]);
    hud.setScore(5);
    expect(hud.el.querySelectorAll('.gs-hud-value')[0].textContent).toBe('5');
    hud.setScore([1, 2]);
    expect(hud.el.querySelectorAll('.gs-hud-value')[0].textContent).toBe('1');
    expect(hud.el.querySelectorAll('.gs-hud-value')[1].textContent).toBe('2');
  });

  it('setItem 按下标写入', () => {
    const hud = createHud([{ label: 'A', value: 0 }]);
    hud.setItem(0, '8 : 3');
    expect(hud.el.querySelector('.gs-hud-value')?.textContent).toBe('8 : 3');
  });
});

describe('ui/createLoading', () => {
  it('渲染转圈与提示文案', () => {
    const el = createLoading('载入中…');
    expect(el.className).toContain('gs-loading');
    expect(el.querySelector('.gs-loading-spinner')).toBeTruthy();
    expect(el.querySelector('.gs-loading-text')?.textContent).toBe('载入中…');
  });
});

describe('ui/deriveBodyPalette', () => {
  it('相同输入得到相同调色板', () => {
    expect(deriveBodyPalette('#35e0d0')).toEqual(deriveBodyPalette('#35e0d0'));
  });

  it('黑色与白色机身使用不同文字色', () => {
    const black = deriveBodyPalette('#000000');
    const white = deriveBodyPalette('#ffffff');
    expect(black.faceText).not.toBe(white.faceText);
  });

  it('输出都是合法颜色值', () => {
    const palette = deriveBodyPalette('#35e0d0');
    for (const value of Object.values(palette)) {
      expect(value).toMatch(/^(#[0-9a-f]{6}|rgba\([\d.,]+\))$/i);
    }
  });
});

describe('ui/createConsole', () => {
  beforeEach(() => localStorage.clear());

  it('按默认值渲染大屏外壳与机身', () => {
    const container = document.createElement('div');
    const shell = createConsole(container, {
      gameId: 'test', accent: '#35e0d0', shellDefault: 'hybrid', bodyDefault: 'auto',
      dpad: 'leftright', actions: [{ id: 'fire', label: 'A', hold: true }]
    });
    expect(shell.el.classList.contains('console--hybrid')).toBe(true);
    expect(shell.el.dataset.body).toBe('auto');
    expect(shell.buttons.left).toBeTruthy();
    expect(shell.buttons.right).toBeTruthy();
    expect(shell.buttons.fire).toBeTruthy();
    shell.dispose();
  });

  it('切换外壳与机身只改外观并写入存档', () => {
    const container = document.createElement('div');
    const shell = createConsole(container, { gameId: 'test', accent: '#35e0d0' });
    shell.setShell('portrait');
    shell.setBody('ivory');
    expect(shell.el.classList.contains('console--portrait')).toBe(true);
    expect(shell.el.dataset.shell).toBe('portrait');
    expect(shell.el.dataset.body).toBe('ivory');
    expect(localStorage.getItem('gs:shell.test')).toBe('"portrait"');
    expect(localStorage.getItem('gs:console.body.test')).toBe('"ivory"');
    shell.dispose();
  });

  it('外观按钮打开选择层，dispose 后不再响应', () => {
    const container = document.createElement('div');
    const shell = createConsole(container, { gameId: 'test', accent: '#35e0d0' });
    const button = container.querySelector<HTMLButtonElement>('.cn-appearance-btn')!;
    const picker = container.querySelector<HTMLElement>('.cn-picker')!;
    button.click();
    expect(picker.classList.contains('show')).toBe(true);
    container.querySelector<HTMLButtonElement>('[data-close-picker]')!.click();
    expect(picker.classList.contains('show')).toBe(false);
    shell.dispose();
    button.click();
    expect(picker.classList.contains('show')).toBe(false);
  });

  it('外壳选择层提供五套外壳', () => {
    const container = document.createElement('div');
    const shell = createConsole(container, { gameId: 'test', accent: '#35e0d0' });
    const ids = [...container.querySelectorAll<HTMLElement>('[data-shell-choice]')]
      .map(choice => choice.dataset.shellChoice)
    expect(ids).toEqual(['portrait', 'hybrid', 'wide', 'arcade', 'immersive'])
    shell.dispose();
  });

  it('街机柜与全幅沉浸都能切换并写入存档', () => {
    const container = document.createElement('div');
    const shell = createConsole(container, { gameId: 'test', accent: '#35e0d0' });
    shell.setShell('arcade');
    expect(shell.el.classList.contains('console--arcade')).toBe(true);
    expect(localStorage.getItem('gs:shell.test')).toBe('"arcade"')
    shell.setShell('immersive');
    expect(shell.el.classList.contains('console--immersive')).toBe(true);
    expect(shell.el.classList.contains('console--arcade')).toBe(false);
    expect(localStorage.getItem('gs:shell.test')).toBe('"immersive"')
    shell.dispose();
  });

  it('全幅模式下才能退出全幅，且回到上一套有边框的外壳', () => {
    const container = document.createElement('div');
    const shell = createConsole(container, { gameId: 'test', accent: '#35e0d0', shellDefault: 'wide' });
    const tools = container.querySelector<HTMLElement>('[data-immersive-tools]')!
    expect(tools.hidden).toBe(true);

    shell.setShell('immersive');
    expect(tools.hidden).toBe(false);
    container.querySelector<HTMLButtonElement>('[data-immersive-exit]')!.click();
    expect(shell.el.dataset.shell).toBe('wide');
    expect(tools.hidden).toBe(true);
    shell.dispose();
  });

  it('全幅模式下按键浮层可以隐藏，换壳后自动恢复', () => {
    const container = document.createElement('div');
    const shell = createConsole(container, { gameId: 'test', accent: '#35e0d0', dpad: 'cross' });
    shell.setShell('immersive');
    const toggle = container.querySelector<HTMLButtonElement>('[data-immersive-toggle]')!
    toggle.click();
    expect(shell.el.classList.contains('cn-ctrl-hidden')).toBe(true);
    expect(toggle.textContent).toBe('显示按键');
    toggle.click();
    expect(shell.el.classList.contains('cn-ctrl-hidden')).toBe(false);
    toggle.click();
    shell.setShell('hybrid');
    expect(shell.el.classList.contains('cn-ctrl-hidden')).toBe(false);
    shell.dispose();
  });
});
