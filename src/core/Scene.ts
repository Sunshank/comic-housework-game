import type { Game } from './Game';

/** 统一的指针信息(逻辑坐标系 720x1280) */
export interface PointerInfo {
  x: number;
  y: number;
  type: 'mouse' | 'touch' | 'pen';
  id: number;
}

/** 游戏场景接口:主循环 + 输入回调 */
export interface Scene {
  enter?(game: Game): void;
  exit?(): void;
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D): void;
  pointerDown(p: PointerInfo): void;
  pointerMove(p: PointerInfo): void;
  pointerUp(p: PointerInfo): void;
  pointerCancel?(): void;
}
