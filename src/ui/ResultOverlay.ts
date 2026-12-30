/**
 * 通关结算浮层:漫画面板 + 三星评价 + 重玩/返回菜单
 */
import { comicText, drawStar, fillRoundRect, OUTLINE } from '../core/Draw';
import { Btn, drawButton, hitBtn } from './Art';
import { clamp, easeOutBack } from '../core/utils';

export class ResultOverlay {
  active = false;
  onReplay: (() => void) | null = null;
  onMenu: (() => void) | null = null;

  private t = 0;
  private stars = 3;
  private title = '';
  private sub = '';
  private pressedBtn: Btn | null = null;
  private replayBtn: Btn = { x: 110, y: 726, w: 230, h: 92, label: '再来一次', color: '#FFD54F' };
  private menuBtn: Btn = { x: 380, y: 726, w: 230, h: 92, label: '返回菜单', color: '#9FD8CB' };

  show(stars: number, title: string, sub: string): void {
    this.active = true;
    this.t = 0;
    this.stars = stars;
    this.title = title;
    this.sub = sub;
    this.pressedBtn = null;
  }

  update(dt: number): void {
    if (this.active) this.t += dt;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (!this.active) return;
    const dim = Math.min(1, this.t * 3);
    ctx.save();
    ctx.globalAlpha = dim * 0.55;
    ctx.fillStyle = '#1E1A16';
    ctx.fillRect(0, 0, 720, 1280);
    ctx.restore();

    const pop = easeOutBack(clamp(this.t / 0.35, 0, 1));
    ctx.save();
    ctx.translate(360, 600);
    ctx.scale(pop, pop);
    ctx.translate(-360, -600);
    fillRoundRect(ctx, 80, 350, 560, 500, 32, '#FFF8EC');
    comicText(ctx, this.title, 360, 432, 48, { fill: '#2B2117', stroke: 'rgba(0,0,0,0)', lineWidth: 0 });
    // 三颗星(逐颗弹出,未达成显示灰色)
    for (let i = 0; i < 3; i++) {
      const cx = 260 + i * 100;
      const appear = clamp((this.t - 0.35 - i * 0.18) / 0.25, 0, 1);
      if (appear <= 0) {
        drawStar(ctx, cx, 540, 44, '#E8DFC8', '#C9BFA8', 5);
        continue;
      }
      const earned = i < this.stars;
      const s = easeOutBack(appear);
      ctx.save();
      ctx.translate(cx, 540);
      ctx.scale(s, s);
      drawStar(ctx, 0, 0, 44, earned ? '#FFD54F' : '#E8DFC8', earned ? OUTLINE : '#C9BFA8', 6);
      ctx.restore();
    }
    comicText(ctx, this.sub, 360, 640, 28, { fill: '#6B5D4F', stroke: 'rgba(0,0,0,0)', lineWidth: 0 });
    drawButton(ctx, this.replayBtn, this.pressedBtn === this.replayBtn);
    drawButton(ctx, this.menuBtn, this.pressedBtn === this.menuBtn);
    ctx.restore();
  }

  /** 返回 true 表示结算层消费了该次点击 */
  pointerDown(x: number, y: number): boolean {
    if (!this.active) return false;
    if (this.t < 0.3) return true;
    if (hitBtn(this.replayBtn, x, y)) this.pressedBtn = this.replayBtn;
    else if (hitBtn(this.menuBtn, x, y)) this.pressedBtn = this.menuBtn;
    return true;
  }

  pointerUp(x: number, y: number): void {
    const b = this.pressedBtn;
    this.pressedBtn = null;
    if (!b || !hitBtn(b, x, y)) return;
    if (b === this.replayBtn) this.onReplay?.();
    else this.onMenu?.();
  }
}
