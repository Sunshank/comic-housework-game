import type { PlatformAdapter } from './PlatformAdapter';

/** 抖音小游戏适配器(阶段 4 接入小游戏构建,当前仅提供存储/震动桥接) */
export function createDouyinAdapter(): PlatformAdapter {
  const tt = (globalThis as any).tt;
  return {
    kind: 'douyin',
    storage: {
      get: (key) => {
        try {
          const v = tt.getStorageSync(key);
          return v == null || v === '' ? null : String(v);
        } catch {
          return null;
        }
      },
      set: (key, value) => {
        try {
          tt.setStorageSync(key, value);
        } catch {
          /* 忽略写入失败 */
        }
      },
    },
    vibrate: () => {
      try {
        tt.vibrateShort();
      } catch {
        /* 忽略 */
      }
    },
  };
}
