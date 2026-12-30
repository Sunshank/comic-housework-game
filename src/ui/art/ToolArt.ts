/**
 * 工具与图标绘制(漫画风,以 (cx, cy) 为中心,s 为缩放)
 */
import { fillRoundRect, OUTLINE } from '../../core/Draw';

export function drawToolIcon(
  ctx: CanvasRenderingContext2D,
  id: string,
  cx: number,
  cy: number,
  s = 1,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (id) {
    case 'spray':
      drawSpray(ctx);
      break;
    case 'steelwool':
      drawSteelWool(ctx);
      break;
    case 'sponge':
      drawSponge(ctx);
      break;
    case 'cloth':
      drawCloth(ctx);
      break;
    case 'box':
      drawBox(ctx);
      break;
    default:
      break;
  }
  ctx.restore();
}

/** 清洁剂喷雾瓶 */
function drawSpray(ctx: CanvasRenderingContext2D): void {
  fillRoundRect(ctx, -26, -18, 52, 62, 12, '#4EC4FF');
  fillRoundRect(ctx, -18, 8, 36, 22, 6, '#FFF8EC', 'rgba(0,0,0,0)', 0);
  fillRoundRect(ctx, -14, -38, 28, 22, 6, '#2B2117', OUTLINE, 4);
  fillRoundRect(ctx, 10, -34, 16, 10, 4, '#2B2117', OUTLINE, 3);
  ctx.beginPath();
  ctx.moveTo(-8, -16);
  ctx.lineTo(-2, -6);
  ctx.lineWidth = 5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  // 喷雾点
  for (const [dx, dy] of [
    [38, -40],
    [48, -32],
    [42, -24],
    [52, -44],
  ]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#BFE3F2';
    ctx.fill();
  }
}

/** 钢丝球 */
function drawSteelWool(ctx: CanvasRenderingContext2D): void {
  const pts = 11;
  ctx.beginPath();
  for (let i = 0; i < pts; i++) {
    const ang = (i / pts) * Math.PI * 2;
    const rad = 30 * (0.82 + ((i * 53) % 17) / 60);
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad * 0.92;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#A8B4C2';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.strokeStyle = '#7C8A99';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-4, -2, 17, 0.4, 4.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(6, 6, 9, 2.2, 6.0);
  ctx.stroke();
}

/** 百洁布 */
function drawSponge(ctx: CanvasRenderingContext2D): void {
  fillRoundRect(ctx, -40, -26, 80, 30, 10, '#FFE476');
  fillRoundRect(ctx, -40, 2, 80, 26, 10, '#7CB342');
  ctx.beginPath();
  ctx.moveTo(-40, 4);
  ctx.lineTo(40, 4);
  ctx.lineWidth = 5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.fillStyle = 'rgba(43,33,23,0.25)';
  for (const [dx, dy] of [
    [-24, 12],
    [-6, 18],
    [12, 12],
    [26, 19],
  ]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 干抹布 */
function drawCloth(ctx: CanvasRenderingContext2D): void {
  fillRoundRect(ctx, -38, -24, 76, 48, 12, '#8FD3F4');
  ctx.strokeStyle = 'rgba(43,33,23,0.5)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-38, -6);
  ctx.lineTo(38, -6);
  ctx.moveTo(-38, 10);
  ctx.lineTo(38, 10);
  ctx.stroke();
}

/** 收纳箱(整理类关卡图标) */
function drawBox(ctx: CanvasRenderingContext2D): void {
  fillRoundRect(ctx, -36, -10, 72, 40, 8, '#C9A46B');
  fillRoundRect(ctx, -42, -24, 84, 20, 8, '#B98A5A');
  fillRoundRect(ctx, -12, -6, 24, 10, 5, '#8A6540');
  // 露出的小物品
  fillRoundRect(ctx, -26, -40, 24, 18, 4, '#7FB069', OUTLINE, 4);
  ctx.beginPath();
  ctx.arc(16, -34, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#E8DFC8';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
}
