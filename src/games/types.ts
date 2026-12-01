// 游戏实例：游戏挂载后返回，切换视图时调用 destroy 释放资源
export interface GameInstance {
  destroy(): void;
}

// 游戏分类：用于主页的分类筛选
export type GameCategory = 'arcade' | 'puzzle' | 'card' | 'board' | '3d';

// 分类的中文名，主页筛选芯片直接用这份
export const CATEGORY_LABELS: Record<GameCategory, string> = {
  arcade: '街机',
  puzzle: '益智',
  card: '卡牌',
  board: '棋盘',
  '3d': '3D'
};

// 最高成绩：主页卡片右上角那个小标签
export interface GameRecord {
  // core/storage 里的键
  key: string;
  // 把存档值格式化成一行短标签；返回空字符串表示还没有记录
  format(value: unknown): string;
}

// 游戏模块：新增小游戏只需实现该接口并登记到 src/games/index.ts
export interface GameModule {
  // 唯一标识，同时作为路由片段（#/游戏id）
  id: string;
  // 中文名称
  name: string;
  // 英文标题
  title: string;
  // 简介
  description: string;
  // 卡片图标（HTML 片段）
  icon: string;
  // 分类，用于主页筛选
  category?: GameCategory;
  // 标签，预留给主页搜索
  tags?: string[];
  // 主题名：挂载时外壳会给 body 加 theme-<theme>，退出时移除
  theme?: string;
  // 强调色（十六进制）。主页卡片用它着色，须与该游戏主题里的 --gs-accent 保持一致
  accent?: string;
  // 最高成绩。有记录的游戏会在主页卡片上显示一个小标签
  record?: GameRecord;
  // 挂载游戏到容器，返回游戏实例
  mount(container: HTMLElement): GameInstance;
}