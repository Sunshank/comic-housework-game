/**
 * 厨房灶台背景(预渲染到离屏画布,避免每帧重绘静态场景)
 */
import { VIEW_H, VIEW_W } from '../../core/Constants';
import { fillRoundRect, OUTLINE } from '../../core/Draw';

export function renderKitchenBackground(scale: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(VIEW_W * scale);
  canvas.height = Math.round(VIEW_H * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 墙面
  ctx.fillStyle = '#F4E9D8';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // 防溅墙砖
  ctx.fillStyle = '#DCEBE4';
  ctx.fillRect(0, 100, VIEW_W, 270);
  ctx.strokeStyle = 'rgba(43,33,23,0.12)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= VIEW_W; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 100);
    ctx.lineTo(x, 370);
    ctx.stroke();
  }
  for (let y = 100; y <= 370; y += 67) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    ctx.stroke();
  }
  // 墙砖底边条
  ctx.fillStyle = '#B98A5A';
  ctx.fillRect(0, 356, VIEW_W, 22);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 356);
  ctx.lineTo(VIEW_W, 356);
  ctx.moveTo(0, 378);
  ctx.lineTo(VIEW_W, 378);
  ctx.stroke();

  // 台面 + 前缘
  ctx.fillStyle = '#E8D9BE';
  ctx.fillRect(0, 378, VIEW_W, 692);
  ctx.fillStyle = '#D9C6A5';
  ctx.fillRect(0, 1020, VIEW_W, 50);
  ctx.beginPath();
  ctx.moveTo(0, 1020);
  ctx.lineTo(VIEW_W, 1020);
  ctx.stroke();

  // 灶台面板
  fillRoundRect(ctx, 60, 410, 600, 560, 26, '#4E4A47', OUTLINE, 8);
  fillRoundRect(ctx, 76, 426, 568, 528, 18, 'rgba(255,255,255,0.07)', 'rgba(0,0,0,0)', 0);

  // 左右灶眼
  drawBurner(ctx, 230, 600, 105);
  drawBurner(ctx, 490, 600, 105);
  // 右灶眼上的不粘锅
  drawPan(ctx, 490, 600, 92);

  // 旋钮
  drawKnob(ctx, 250, 920);
  drawKnob(ctx, 430, 920);

  // 台面装饰:调味瓶
  drawBottle(ctx, 648, 982, '#E5484D');
  drawBottle(ctx, 688, 992, '#7CB342');

  return canvas;
}

function drawBurner(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#6A6560';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = '#3B3735';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.stroke();
  // 放射状灶爪
  for (let k = 0; k < 5; k++) {
    const ang = (k / 5) * Math.PI * 2 + 0.35;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r * 0.2, cy + Math.sin(ang) * r * 0.2);
    ctx.lineTo(cx + Math.cos(ang) * r * 0.92, cy + Math.sin(ang) * r * 0.92);
    ctx.lineWidth = 12;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#8A8580';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#8A8580';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
}

function drawPan(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  // 手柄(在锅身下层)
  fillRoundRect(ctx, cx + r - 10, cy - 13, 118, 26, 13, '#2B2117', OUTLINE, 6);
  // 锅身
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#3B3735';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  // 不粘涂层
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
  ctx.fillStyle = '#504A45';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.stroke();
  // 高光
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.55, -2.3, -1.2);
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.stroke();
}

function drawKnob(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#2B2117';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#6A6560';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy - 12);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#FFF8EC';
  ctx.stroke();
}

function drawBottle(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string): void {
  fillRoundRect(ctx, cx - 16, cy - 34, 32, 52, 8, color, OUTLINE, 5);
  fillRoundRect(ctx, cx - 8, cy - 48, 16, 16, 4, '#2B2117', OUTLINE, 4);
}
