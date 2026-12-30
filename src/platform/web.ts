import type { PlatformAdapter } from './PlatformAdapter';

/** Web / H5 适配器 */
export function createWebAdapter(): PlatformAdapter {
  let canStorage = false;
  try {
    localStorage.setItem('__probe', '1');
    localStorage.removeItem('__probe');
    canStorage = true;
  } catch {
    canStorage = false; // 隐私模式等场景下降级为无存储
  }
  return {
    kind: 'web',
    storage: {
      get: (key) => (canStorage ? localStorage.getItem(key) : null),
      set: (key, value) => {
        if (canStorage) localStorage.setItem(key, value);
      },
    },
    vibrate: (ms) => navigator.vibrate?.(ms),
  };
}
