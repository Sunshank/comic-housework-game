/**
 * 平台薄适配层:Web / 微信小游戏 / 抖音小游戏 统一接口
 * (阶段 1 仅 Web 实现,微信/抖音适配器已就位,阶段 4 接入构建)
 */

export interface KeyValueStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

export interface PlatformAdapter {
  readonly kind: 'web' | 'wechat' | 'douyin';
  readonly storage: KeyValueStorage;
  /** 轻震动反馈(不可用时静默忽略) */
  vibrate?(ms: number): void;
}
