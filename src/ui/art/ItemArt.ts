/**
 * 整理物品的漫画风程序绘制(全部用 Canvas 图形拼绘,无外部素材)
 */
import type { ItemState } from '../../data/types';
import { fillRoundRect, OUTLINE } from '../../core/Draw';

/** 以 (cx, cy) 为中心绘制指定物品 */
export function drawItem(
  ctx: CanvasRenderingContext2D,
  kind: string,
  cx: number,
  cy: number,
  w: number,
  h: number,
  state: ItemState,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const hw = w / 2;
  const hh = h / 2;
  switch (kind) {
    case 'takeout':
      drawTakeout(ctx, hw, hh, w, h);
      break;
    case 'cola':
      drawCola(ctx, hw, hh, w, h);
      break;
    case 'paper':
      drawPaper(ctx, hw, hh);
      break;
    case 'cable':
      drawCable(ctx, hw, hh, state);
      break;
    case 'book':
      drawBook(ctx, hw, hh, w, h);
      break;
    case 'pen':
      drawPen(ctx, hw, hh, w, h);
      break;
    case 'earphone':
      drawEarphone(ctx, hw, hh, w, h);
      break;
    default:
      break;
  }
  ctx.restore();
}

/** 外卖盒 */
function drawTakeout(ctx: CanvasRenderingContext2D, hw: number, hh: number, w: number, h: number): void {
  fillRoundRect(ctx, -hw, -hh + 14, w, h - 14, 10, '#F7F3E8', OUTLINE, 5);
  fillRoundRect(ctx, -hw - 3, -hh, w + 6, 24, 8, '#E8DFC8', OUTLINE, 5);
  ctx.fillStyle = '#E5484D';
  ctx.fillRect(-hw + 14, -hh + 38, w - 28, 14);
  // 筷子
  ctx.save();
  ctx.translate(hw * 0.45, -hh - 2);
  ctx.rotate(-0.12);
  fillRoundRect(ctx, -60, -4, 120, 7, 3, '#C9A46B', OUTLINE, 3);
  ctx.restore();
}

/** 可乐罐 */
function drawCola(ctx: CanvasRenderingContext2D, hw: number, hh: number, w: number, h: number): void {
  fillRoundRect(ctx, -hw, -hh, w, h, 10, '#E5484D', OUTLINE, 5);
  ctx.fillStyle = '#FFF8EC';
  ctx.fillRect(-hw + 2, -hh + h * 0.38, w - 4, h * 0.22);
  ctx.beginPath();
  ctx.ellipse(0, -hh + 4, hw - 3, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#C9C2B4';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-hw + 6, -hh + 14, 6, h - 30);
}

/** 纸团 */
function drawPaper(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  const pts: [number, number][] = [
    [0, -1],
    [0.75, -0.65],
    [1, 0.1],
    [0.6, 0.85],
    [0.05, 1],
    [-0.7, 0.75],
    [-1, 0.05],
    [-0.6, -0.8],
  ];
  ctx.beginPath();
  pts.forEach(([px, py], i) => {
    const x = px * hw * 0.95;
    const y = py * hh * 0.95;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = '#F2EFE9';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.strokeStyle = '#C9C2B4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.4, -hh * 0.3);
  ctx.lineTo(hw * 0.1, 0);
  ctx.lineTo(-hw * 0.2, hh * 0.5);
  ctx.stroke();
}

/** 数据线:乱线 → 盘绕线圈 */
function drawCable(ctx: CanvasRenderingContext2D, hw: number, hh: number, state: ItemState): void {
  const doubleStroke = (width: number, color: string): void => {
    ctx.lineWidth = width + 5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  if (state === 'wrapped') {
    for (const r of [hw * 0.85, hw * 0.55, hw * 0.28]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.2, Math.PI * 2 - 0.4);
      doubleStroke(8, '#3D5A80');
    }
    fillRoundRect(ctx, hw * 0.55, -8, 22, 16, 5, '#F7F3E8', OUTLINE, 4);
    // 魔术贴扎带
    ctx.save();
    ctx.rotate(-0.5);
    fillRoundRect(ctx, -hw * 0.12, -hh * 0.9, 16, hh * 1.1, 6, '#FFE476', OUTLINE, 4);
    ctx.restore();
  } else {
    const path = (): void => {
      ctx.beginPath();
      ctx.moveTo(-hw + 6, -hh + 10);
      ctx.bezierCurveTo(-hw * 0.2, -hh * 1.1, hw * 0.1, hh * 0.9, -hw * 0.35, hh * 0.15);
      ctx.bezierCurveTo(-hw * 0.6, -hh * 0.2, hw * 0.2, -hh * 0.9, hw * 0.3, hh * 0.2);
      ctx.bezierCurveTo(hw * 0.35, hh * 0.8, hw * 0.9, hh * 0.1, hw - 10, -hh + 14);
    };
    path();
    doubleStroke(8, '#3D5A80');
    fillRoundRect(ctx, -hw, -hh + 2, 18, 16, 5, '#F7F3E8', OUTLINE, 4);
    fillRoundRect(ctx, hw - 20, -hh + 6, 18, 16, 5, '#F7F3E8', OUTLINE, 4);
  }
}

/** 书本 */
function drawBook(ctx: CanvasRenderingContext2D, hw: number, hh: number, w: number, h: number): void {
  fillRoundRect(ctx, -hw, -hh, w, h, 6, '#5B8C5A', OUTLINE, 5);
  ctx.fillStyle = '#F7F3E8';
  ctx.fillRect(hw - 12, -hh + 4, 8, h - 8);
  ctx.fillStyle = 'rgba(43,33,23,0.25)';
  ctx.fillRect(-hw + 4, -hh + 4, 8, h - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-hw + 22, -5, w - 50, 10);
}

/** 钢笔 */
function drawPen(ctx: CanvasRenderingContext2D, hw: number, hh: number, w: number, h: number): void {
  fillRoundRect(ctx, -hw, -hh + 2, w - 14, h - 4, hh - 2, '#3D5A80', OUTLINE, 4);
  ctx.beginPath();
  ctx.moveTo(hw - 14, -hh + 2);
  ctx.lineTo(hw, 0);
  ctx.lineTo(hw - 14, hh - 2);
  ctx.closePath();
  ctx.fillStyle = '#F2EFE9';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.fillStyle = '#FFE476';
  ctx.fillRect(-hw + 8, -hh, 6, h);
}

/** 耳机 */
function drawEarphone(ctx: CanvasRenderingContext2D, hw: number, hh: number, w: number, h: number): void {
  ctx.beginPath();
  ctx.moveTo(-hw * 0.35, 0);
  ctx.quadraticCurveTo(-hw * 0.1, hh * 1.1, hw * 0.2, hh * 0.2);
  ctx.lineWidth = 9;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#6B5D4F';
  ctx.stroke();
  const r = Math.min(w, h) * 0.26;
  for (const [ex, ey] of [
    [-hw * 0.35, -hh * 0.35],
    [hw * 0.25, -hh * 0.45],
  ]) {
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.fillStyle = '#F7F3E8';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#C9C2B4';
    ctx.fill();
  }
}
