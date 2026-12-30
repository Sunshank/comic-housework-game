/**
 * UI 组件绘制:漫画按钮、进度条
 */
import { comicText, fillRoundRect } from '../core/Draw';
import { clamp, pointInRect } from '../core/utils';

export interface Btn {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  color: string;
  textColor?: string;
  fontSize?: number;
}

/** 漫画风按钮:底部厚阴影 + 圆角面板 + 文字 */
export function drawButton(ctx: CanvasRenderingContext2D, b: Btn, pressed = false): void {
  const off = pressed ? 5 : 0;
  fillRoundRect(ctx, b.x + 4, b.y + 7, b.w, b.h, 22, 'rgba(43,33,23,0.35)', 'rgba(0,0,0,0)', 0);
  fillRoundRect(ctx, b.x, b.y + off, b.w, b.h, 22, b.color);
  if (b.label) {
    comicText(ctx, b.label, b.x + b.w / 2, b.y + off + b.h / 2 + 1, b.fontSize ?? 30, {
      fill: b.textColor ?? '#2B2117',
      stroke: 'rgba(0,0,0,0)',
      lineWidth: 0,
    });
  }
}

export function hitBtn(b: Btn, x: number, y: number): boolean {
  return pointInRect(x, y, b.x, b.y, b.w, b.h);
}

/** 进度条(轨道 + 填充) */
export function drawProgressBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  color: string,
): void {
  fillRoundRect(ctx, x, y, w, h, h / 2, 'rgba(43,33,23,0.35)', 'rgba(255,255,255,0.55)', 3);
  const fw = (w - 8) * clamp(ratio, 0, 1);
  if (fw > 0) fillRoundRect(ctx, x + 4, y + 4, fw, h - 8, (h - 8) / 2, color, 'rgba(0,0,0,0)', 0);
}
