/**
 * 通用漫画风绘制工具(粗描边、圆角面板、描边文字、星芒、文字换行)
 * 仅依赖 Canvas 2D,与具体场景解耦
 */

/** 统一深色描边 */
export const OUTLINE = '#2B2117';
/** 免费可商用系统字体栈(小游戏端后续可替换为平台字体) */
export const FONT_STACK = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** 圆角矩形填充 + 可选描边(lineWidth 传 0 表示不描边) */
export function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke: string = OUTLINE,
  lineWidth: number = 6,
): void {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export interface ComicTextOpts {
  fill?: string;
  stroke?: string;
  lineWidth?: number;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  rot?: number;
  alpha?: number;
  scale?: number;
}

/** 漫画描边文字(粗黑描边 + 填充) */
export function comicText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  opts: ComicTextOpts = {},
): void {
  if (!text) return;
  ctx.save();
  ctx.translate(x, y);
  if (opts.rot) ctx.rotate(opts.rot);
  const s = opts.scale ?? 1;
  if (s !== 1) ctx.scale(s, s);
  ctx.globalAlpha = opts.alpha ?? 1;
  ctx.font = `bold ${size}px ${FONT_STACK}`;
  ctx.textAlign = opts.align ?? 'center';
  ctx.textBaseline = opts.baseline ?? 'middle';
  const lw = opts.lineWidth ?? Math.max(3, size * 0.14);
  if (lw > 0) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw;
    ctx.strokeStyle = opts.stroke ?? OUTLINE;
    ctx.strokeText(text, 0, 0);
  }
  ctx.fillStyle = opts.fill ?? '#FFFFFF';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** 五角星 */
export function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke: string = OUTLINE,
  lineWidth: number = 5,
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/** 四角星芒(漫画闪光) */
export function drawSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string = '#FFE476',
  rot: number = 0,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0);
  ctx.quadraticCurveTo(r * 0.18, r * 0.18, 0, r);
  ctx.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0);
  ctx.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

/** 椭圆阴影(拖拽物品抬起时使用) */
export function drawShadowEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha = 0.18,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 按像素宽度换行(中文按字符断行) */
export function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font: string,
): string[] {
  ctx.save();
  ctx.font = font;
  const lines: string[] = [];
  let line = '';
  for (const ch of text) {
    if (line && ctx.measureText(line + ch).width > maxWidth) {
      lines.push(line);
      line = ch;
    } else {
      line += ch;
    }
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}
