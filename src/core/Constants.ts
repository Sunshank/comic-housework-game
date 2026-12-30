/** 全局常量与渲染倍率工具 */

/** 逻辑分辨率(竖屏设计基准 720x1280) */
export const VIEW_W = 720;
export const VIEW_H = 1280;

/**
 * 离屏画布渲染倍率:与设备 DPR 对齐(上限 cap),
 * 兼顾清晰度与低端机内存占用(小游戏端后续可下调)
 */
export function getRenderScale(cap = 2): number {
  const dpr = (globalThis as any).devicePixelRatio || 1;
  return Math.min(cap, Math.max(1, dpr));
}
