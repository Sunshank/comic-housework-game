/**
 * 书桌房间背景(预渲染到离屏画布)
 */
import { VIEW_H, VIEW_W } from '../../core/Constants';
import { fillRoundRect, OUTLINE } from '../../core/Draw';

export function renderDeskBackground(scale: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(VIEW_W * scale);
  canvas.height = Math.round(VIEW_H * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 墙面 + 墙裙
  ctx.fillStyle = '#F4E9D8';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#EADBC4';
  ctx.fillRect(0, 560, VIEW_W, 130);
  ctx.strokeStyle = 'rgba(43,33,23,0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(VIEW_W, 560);
  ctx.stroke();

  // 地板 + 地板缝
  ctx.fillStyle = '#D9B98C';
  ctx.fillRect(0, 1080, VIEW_W, 200);
  ctx.strokeStyle = 'rgba(43,33,23,0.15)';
  ctx.lineWidth = 3;
  for (let y = 1080; y <= 1280; y += 65) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    ctx.stroke();
  }
  for (let row = 0; row < 3; row++) {
    for (let x = (row % 2) * 120 + 120; x < VIEW_W; x += 240) {
      ctx.beginPath();
      ctx.moveTo(x, 1080 + row * 65);
      ctx.lineTo(x, 1080 + (row + 1) * 65);
      ctx.stroke();
    }
  }

  // 窗户
  fillRoundRect(ctx, 450, 150, 220, 230, 12, '#FFF8EC', OUTLINE, 7);
  fillRoundRect(ctx, 466, 166, 188, 198, 6, '#BFE3F2', OUTLINE, 4);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(560, 166);
  ctx.lineTo(560, 364);
  ctx.moveTo(466, 265);
  ctx.lineTo(654, 265);
  ctx.stroke();
  // 窗外云朵
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, r] of [
    [510, 210, 20],
    [530, 205, 14],
    [610, 315, 16],
    [628, 312, 11],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 挂钟
  ctx.beginPath();
  ctx.arc(395, 235, 36, 0, Math.PI * 2);
  ctx.fillStyle = '#FFF8EC';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(395, 235);
  ctx.lineTo(395, 212);
  ctx.moveTo(395, 235);
  ctx.lineTo(410, 240);
  ctx.lineWidth = 5;
  ctx.stroke();

  // 书桌:桌面 / 桌腿 / 前挡板
  fillRoundRect(ctx, 30, 690, 660, 80, 10, '#C9A46B', OUTLINE, 7);
  fillRoundRect(ctx, 30, 770, 36, 310, 8, '#8A6540', OUTLINE, 6);
  fillRoundRect(ctx, 654, 770, 36, 310, 8, '#8A6540', OUTLINE, 6);
  fillRoundRect(ctx, 66, 790, 588, 240, 10, '#B98A5A', OUTLINE, 6);

  // 显示器
  fillRoundRect(ctx, 270, 440, 200, 150, 14, '#2B2117', OUTLINE, 7);
  fillRoundRect(ctx, 282, 452, 176, 126, 8, '#3E5C76', 'rgba(0,0,0,0)', 0);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(126, 200, 227, 0.8)';
  ctx.beginPath();
  ctx.moveTo(300, 480);
  ctx.lineTo(420, 480);
  ctx.moveTo(300, 505);
  ctx.lineTo(390, 505);
  ctx.moveTo(300, 530);
  ctx.lineTo(440, 530);
  ctx.stroke();
  ctx.strokeStyle = '#FFE476';
  ctx.beginPath();
  ctx.moveTo(300, 555);
  ctx.lineTo(360, 555);
  ctx.stroke();
  fillRoundRect(ctx, 340, 590, 60, 82, 8, '#4E4A47', OUTLINE, 6);
  fillRoundRect(ctx, 310, 672, 120, 18, 9, '#4E4A47', OUTLINE, 6);

  // 键盘
  fillRoundRect(ctx, 300, 700, 180, 38, 8, '#F7F3E8', OUTLINE, 5);
  ctx.strokeStyle = 'rgba(43,33,23,0.3)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(312, 710 + i * 9);
    ctx.lineTo(468, 710 + i * 9);
    ctx.stroke();
  }

  return canvas;
}
