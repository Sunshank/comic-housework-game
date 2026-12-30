import type { PlatformAdapter } from './PlatformAdapter';
import { createWebAdapter } from './web';
import { createWeChatAdapter } from './wechat';
import { createDouyinAdapter } from './douyin';

/** 根据运行环境自动选择平台适配器 */
export function createPlatform(): PlatformAdapter {
  const g = globalThis as any;
  if (g.wx && typeof g.wx.setStorageSync === 'function') return createWeChatAdapter();
  if (g.tt && typeof g.tt.setStorageSync === 'function') return createDouyinAdapter();
  return createWebAdapter();
}

export type { PlatformAdapter, KeyValueStorage } from './PlatformAdapter';
