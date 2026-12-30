/**
 * 单层污渍:独立离屏 Canvas(可被 destination-out 擦除)
 * + 粗网格覆盖率采样(用于 90% 自动吸附与进度统计)
 * + 喷洒泡沫遮罩(需要喷清洁剂的层独有)
 */
import type { CleaningLayerConfig } from '../../data/types';
import { VIEW_H, VIEW_W, getRenderScale } from '../../core/Constants';
import { dist, hashString, randRange, seededRandom } from '../../core/utils';

/** 覆盖率采样网格边长(逻辑像素) */
const CELL = 18;
/** 每格采样偏移:中心 + 四向,提升细小污渍的识别率 */
const SAMPLE_OFFSETS: [number, number][] = [
  [0, 0],
  [-CELL * 0.35, 0],
  [CELL * 0.35, 0],
  [0, -CELL * 0.35],
  [0, CELL * 0.35],
];

export class StainLayer {
  readonly cfg: CleaningLayerConfig;
  totalStain = 0;
  clearedStain = 0;
  done = false;

  private readonly scale: number;
  private readonly cols: number;
  private readonly rows: number;
  /** 0=无污渍 1=未清除 2=已清除 */
  private readonly cells: Uint8Array;
  /** 是否被喷洒过(仅 requiresSpray 层使用) */
  private readonly sprayed: Uint8Array;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private foamCanvas: HTMLCanvasElement | null = null;
  private foamCtx: CanvasRenderingContext2D | null = null;

  constructor(cfg: CleaningLayerConfig) {
    this.cfg = cfg;
    // 污渍层用 1.5 倍渲染,兼顾清晰度与内存(低端机友好)
    this.scale = getRenderScale(1.5);
    this.cols = Math.ceil(VIEW_W / CELL);
    this.rows = Math.ceil(VIEW_H / CELL);
    this.cells = new Uint8Array(this.cols * this.rows);
    this.sprayed = new Uint8Array(this.cols * this.rows);
    this.canvas = createScaledCanvas(this.scale);
    this.ctx = this.canvas.getContext('2d')!;
    if (cfg.requiresSpray) {
      this.foamCanvas = createScaledCanvas(this.scale);
      this.foamCtx = this.foamCanvas.getContext('2d')!;
    }
    this.paintStains();
    this.sampleGrid();
  }

  /** 覆盖率 0~1 */
  get coverage(): number {
    return this.totalStain > 0 ? this.clearedStain / this.totalStain : 1;
  }

  /** 指定点所在网格是否已被喷洒 */
  isSprayedAt(x: number, y: number): boolean {
    const col = Math.floor(x / CELL);
    const row = Math.floor(y / CELL);
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return false;
    return this.sprayed[row * this.cols + col] === 1;
  }

  /** 喷洒:标记泡沫网格 + 在泡沫遮罩上绘制泡沫 */
  sprayAt(x: number, y: number, r: number): void {
    if (this.done || !this.cfg.requiresSpray || !this.foamCtx) return;
    const c0 = Math.max(0, Math.floor((x - r) / CELL));
    const c1 = Math.min(this.cols - 1, Math.floor((x + r) / CELL));
    const r0 = Math.max(0, Math.floor((y - r) / CELL));
    const r1 = Math.min(this.rows - 1, Math.floor((y + r) / CELL));
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const cx = (col + 0.5) * CELL;
        const cy = (row + 0.5) * CELL;
        if (dist(cx, cy, x, y) <= r) this.sprayed[row * this.cols + col] = 1;
      }
    }
    // 泡沫视觉
    const ctx = this.foamCtx;
    for (let i = 0; i < 9; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dd = Math.random() * r * 0.75;
      const fr = randRange(Math.random, 6, 15);
      ctx.beginPath();
      ctx.arc(x + Math.cos(ang) * dd, y + Math.sin(ang) * dd, fr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#BFE3F2';
      ctx.stroke();
    }
  }

  /** 擦除圆形区域(污渍与泡沫同步),返回本次新清除的网格数 */
  eraseAt(x: number, y: number, r: number): number {
    if (this.done) return 0;
    for (const c of [this.ctx, this.foamCtx]) {
      if (!c) continue;
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    let cleared = 0;
    const c0 = Math.max(0, Math.floor((x - r) / CELL) - 1);
    const c1 = Math.min(this.cols - 1, Math.floor((x + r) / CELL) + 1);
    const r0 = Math.max(0, Math.floor((y - r) / CELL) - 1);
    const r1 = Math.min(this.rows - 1, Math.floor((y + r) / CELL) + 1);
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const idx = row * this.cols + col;
        if (this.cells[idx] !== 1) continue;
        const cx = (col + 0.5) * CELL;
        const cy = (row + 0.5) * CELL;
        // 判定半径略大于笔刷,避免边缘残留导致玩家找 1 像素污渍
        if (dist(cx, cy, x, y) <= r + CELL * 0.45) {
          this.cells[idx] = 2;
          this.clearedStain++;
          cleared++;
        }
      }
    }
    return cleared;
  }

  /** 自动吸附补全:整层清空并计满 */
  forceClear(): void {
    this.done = true;
    for (const c of [this.ctx, this.foamCtx]) {
      if (!c) continue;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, this.canvas.width, this.canvas.height);
      c.restore();
    }
    for (let i = 0; i < this.cells.length; i++) {
      if (this.cells[i] === 1) {
        this.cells[i] = 2;
        this.clearedStain++;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (this.done) return;
    ctx.drawImage(this.canvas, 0, 0, VIEW_W, VIEW_H);
    if (this.foamCanvas) ctx.drawImage(this.foamCanvas, 0, 0, VIEW_W, VIEW_H);
  }

  /** 释放离屏画布内存(切场景时调用) */
  destroy(): void {
    this.canvas.width = 0;
    this.canvas.height = 0;
    if (this.foamCanvas) {
      this.foamCanvas.width = 0;
      this.foamCanvas.height = 0;
    }
  }

  /** 程序化绘制漫画风污渍团块 */
  private paintStains(): void {
    const rng = seededRandom(hashString(`${this.cfg.id}-stains`));
    for (const b of this.cfg.blobs) {
      this.paintBlob(this.ctx, b.x, b.y, b.r, rng);
      if (this.cfg.style === 'drip') this.paintDrips(b.x, b.y, b.r, rng);
    }
  }

  private paintBlob(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rng: () => number): void {
    const n = 12;
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      const rad = r * randRange(rng, 0.62, 1.05);
      pts.push({ x: cx + Math.cos(ang) * rad, y: cy + Math.sin(ang) * rad });
    }
    const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    });
    ctx.beginPath();
    const m0 = mid(pts[n - 1], pts[0]);
    ctx.moveTo(m0.x, m0.y);
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const next = pts[(i + 1) % n];
      const m = mid(p, next);
      ctx.quadraticCurveTo(p.x, p.y, m.x, m.y);
    }
    ctx.closePath();
    ctx.fillStyle = this.cfg.color;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = this.cfg.outline;
    ctx.stroke();
    // 内部高光
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.25, cy - r * 0.3, r * 0.3, r * 0.18, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // 卫星小点
    const dots = 2 + Math.floor(rng() * 3);
    for (let d = 0; d < dots; d++) {
      const ang = rng() * Math.PI * 2;
      const dd = r * randRange(rng, 1.08, 1.4);
      const dr = r * randRange(rng, 0.08, 0.18);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * dd, cy + Math.sin(ang) * dd, dr, 0, Math.PI * 2);
      ctx.fillStyle = this.cfg.color;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = this.cfg.outline;
      ctx.stroke();
    }
  }

  /** 水痕向下流淌的痕迹 */
  private paintDrips(cx: number, cy: number, r: number, rng: () => number): void {
    const ctx = this.ctx;
    const count = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < count; i++) {
      const x = cx + randRange(rng, -0.55, 0.55) * r;
      const y0 = cy + r * randRange(rng, 0.35, 0.6);
      const len = r * randRange(rng, 0.5, 0.9);
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y0 + len);
      ctx.lineWidth = randRange(rng, 7, 11);
      ctx.lineCap = 'round';
      ctx.strokeStyle = this.cfg.outline;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y0 + 2);
      ctx.lineTo(x, y0 + len - 3);
      ctx.lineWidth = 3;
      ctx.strokeStyle = this.cfg.color;
      ctx.stroke();
    }
  }

  /** 初始化后按网格采样污渍像素,统计总污渍格数 */
  private sampleGrid(): void {
    const img = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height).data;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const ci = (v: number, max: number): number => (v < 0 ? 0 : v > max ? max : v);
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const cx = (col + 0.5) * CELL;
        const cy = (row + 0.5) * CELL;
        let stained = false;
        for (const [ox, oy] of SAMPLE_OFFSETS) {
          const px = ci(Math.floor((cx + ox) * this.scale), W - 1);
          const py = ci(Math.floor((cy + oy) * this.scale), H - 1);
          if (img[(py * W + px) * 4 + 3] > 30) {
            stained = true;
            break;
          }
        }
        if (stained) {
          this.cells[row * this.cols + col] = 1;
          this.totalStain++;
        }
      }
    }
  }
}

function createScaledCanvas(scale: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(VIEW_W * scale);
  c.height = Math.round(VIEW_H * scale);
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  return c;
}
