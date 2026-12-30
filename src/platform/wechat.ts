import type { PlatformAdapter } from './PlatformAdapter';

/** 微信小游戏适配器(阶段 4 接入小游戏构建,当前仅提供存储/震动桥接) */
export function createWeChatAdapter(): PlatformAdapter {
  const wx = (globalThis as any).wx;
  return {
    kind: 'wechat',
    storage: {
      get: (key) => {
        try {
          const v = wx.getStorageSync(key);
          return v == null || v === '' ? null : String(v);
        } catch {
          return null;
        }
      },
      set: (key, value) => {
        try {
          wx.setStorageSync(key, value);
        } catch {
          /* 忽略写入失败 */
        }
      },
    },
    vibrate: () => {
      try {
        wx.vibrateShort({ type: 'light' });
      } catch {
        /* 忽略 */
      }
    },
  };
}
