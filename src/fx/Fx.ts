/**
 * 漫画表现层特效系统:星芒粒子、泡沫、拟声词浮动文字、漫画气泡、震屏
 */
import { comicText, drawSparkle, FONT_STACK, OUTLINE, roundRectPath } from '../core/Draw';
import { clamp, easeOutBack } from '../core/utils';
import { VIEW_W } from '../core/Constants';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'sparkle' | 'foam';
}

interface FloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  size: number;
  color: string;
  rot: number;
  life: number;
  maxLife: number;
}

interface Bubble {
  anchorX: number;
  anchorY: number;
  text: string;
  style: 'hint' | 'error';
  life: number;
  maxLife: number;
  w: number;
  h: number;
  fontSize: number;
}

export class FxSystem {
  private particles: Particle[] = [];
  private texts: FloatText[] = [];
  private bubbles: Bubble[] = [];
  private shake = 0;

  /** 星芒爆裂 */
  burst(x: number, y: number, count = 8, color = '#FFE476', speed = 260): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 60,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 8,
        size: 8 + Math.random() * 14,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        color,
        kind: 'sparkle',
      });
    }
  }

  /** 泡沫飞溅(喷洒时) */
  foam(x: number, y: number, count = 6): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 160;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 120,
        rot: 0,
        vr: 0,
        size: 5 + Math.random() * 8,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.3,
        color: '#FFFFFF',
        kind: 'foam',
      });
    }
  }

  /** 漫画拟声词(唰唰!咔哒!等) */
  text(x: number, y: number, text: string, size = 40, color = '#FFFFFF'): void {
    this.texts.push({
      x,
      y,
      text,
      size,
      color,
      rot: (Math.random() - 0.5) * 0.24,
      vy: -55,
      life: 0,
      maxLife: 0.9,
    });
  }

  /** 漫画气泡(错误 / 提示),同屏最多 3 个 */
  bubble(anchorX: number, anchorY: number, text: string, style: 'hint' | 'error' = 'hint'): void {
    this.bubbles.push({
      anchorX,
      anchorY,
      text,
      style,
      life: 0,
      maxLife: style === 'error' ? 1.5 : 1.3,
      w: 0,
      h: 64,
      fontSize: 30,
    });
    if (this.bubbles.length > 3) this.bubbles.shift();
  }

  /** 震屏 */
  addShake(amount = 10): void {
    this.shake = Math.max(this.shake, amount);
  }

  getShakeOffset(): { x: number; y: number } {
    if (this.shake <= 0.5) return { x: 0, y: 0 };
    return { x: (Math.random() - 0.5) * this.shake, y: (Math.random() - 0.5) * this.shake };
  }

  update(dt: number): void {
    this.shake = Math.max(0, this.shake - dt * 45);
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 'foam' ? 500 : 380) * dt;
      p.rot += p.vr * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
    for (const t of this.texts) {
      t.life += dt;
      t.y += t.vy * dt;
      t.vy *= 1 - 1.5 * dt;
    }
    this.texts = this.texts.filter((t) => t.life < t.maxLife);
    for (const b of this.bubbles) b.life += dt;
    this.bubbles = this.bubbles.filter((b) => b.life < b.maxLife);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    // 1. 粒子
    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      const alpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'sparkle') {
        drawSparkle(ctx, p.x, p.y, p.size * (1 - t * 0.4), p.color, p.rot);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - t * 0.3), 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#BFE3F2';
        ctx.stroke();
      }
      ctx.restore();
    }
    // 2. 拟声词(弹出缩放 + 上浮淡出)
    for (const t of this.texts) {
      const k = t.life / t.maxLife;
      const scale = k < 0.15 ? easeOutBack(k / 0.15) : 1;
      const alpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
      comicText(ctx, t.text, clamp(t.x, 90, VIEW_W - 90), t.y, t.size, {
        fill: t.color,
        rot: t.rot,
        scale,
        alpha,
      });
    }
    // 3. 漫画气泡
    for (const b of this.bubbles) this.drawBubble(ctx, b);
  }

  private drawBubble(ctx: CanvasRenderingContext2D, b: Bubble): void {
    // 尺寸按文字测量(首次计算后缓存,超宽自动缩小字号)
    if (b.w === 0) {
      for (const fs of [30, 26, 22]) {
        ctx.save();
        ctx.font = `bold ${fs}px ${FONT_STACK}`;
        const tw = ctx.measureText(b.text).width;
        ctx.restore();
        b.fontSize = fs;
        b.w = tw + 52;
        if (b.w <= 640) break;
      }
    }
    const isErr = b.style === 'error';
    const k = b.life / b.maxLife;
    const popScale = k < 0.12 ? easeOutBack(k / 0.12) : 1;
    const alpha = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1;
    const jitter = isErr && b.life < 0.3 ? (Math.random() - 0.5) * 6 : 0;
    const bx = clamp(b.anchorX + jitter, b.w / 2 + 16, VIEW_W - b.w / 2 - 16);
    let by = b.anchorY - 24 - b.h;
    if (by < 130) by = b.anchorY + 24; // 上方放不下则改到下方

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(bx, by + b.h);
    ctx.scale(popScale, popScale);
    ctx.translate(-bx, -(by + b.h));
    // 气泡尾巴
    const tailX = clamp(b.anchorX, bx - b.w / 2 + 30, bx + b.w / 2 - 30);
    ctx.beginPath();
    ctx.moveTo(bx - 14, by + b.h - 2);
    ctx.lineTo(bx + 14, by + b.h - 2);
    ctx.lineTo(tailX, by + b.h + 18);
    ctx.closePath();
    ctx.fillStyle = isErr ? '#FFECEC' : '#FFF8EC';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = isErr ? '#E5484D' : OUTLINE;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // 气泡主体
    roundRectPath(ctx, bx - b.w / 2, by, b.w, b.h, 18);
    ctx.fillStyle = isErr ? '#FFECEC' : '#FFF8EC';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = isErr ? '#E5484D' : OUTLINE;
    ctx.stroke();
    comicText(ctx, b.text, bx, by + b.h / 2 + 2, b.fontSize, {
      fill: isErr ? '#B3261E' : '#2B2117',
      stroke: 'rgba(0,0,0,0)',
      lineWidth: 0,
    });
    ctx.restore();
  }
}
