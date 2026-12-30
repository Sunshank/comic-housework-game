import type { PointerInfo, Scene } from '../../core/Scene';
import type { Game } from '../../core/Game';
import { getRenderScale, VIEW_H, VIEW_W } from '../../core/Constants';
import { OrganizingEngine } from '../../engines/organizing/OrganizingEngine';
import { FxSystem } from '../../fx/Fx';
import { Btn, drawButton, drawProgressBar, hitBtn } from '../Art';
import { ResultOverlay } from '../ResultOverlay';
import { comicText } from '../../core/Draw';
import { renderDeskBackground } from '../art/DeskArt';
import { MenuScene } from '../MenuScene';
import type { OrganizingLevelConfig } from '../../data/types';
import deskLevelData from '../../data/levels/messy-desk.json';

const level = deskLevelData as unknown as OrganizingLevelConfig;

/** 触控拖拽时物品相对手指上移的距离(防止手指遮挡) */
const TOUCH_OFFSET_Y = 70;

/**
 * 整理关卡场景:凌乱书桌大整理
 * 负责 HUD / 触控交互,拖拽吸附与校验逻辑委托 OrganizingEngine
 */
export class OrganizingScene implements Scene {
  private game!: Game;
  private engine: OrganizingEngine;
  private fx = new FxSystem();
  private overlay = new ResultOverlay();
  private bg: HTMLCanvasElement;
  private dragging = false;
  private startTime = 0;
  private elapsed = 0;
  private finishTimer = 0;
  private shakeX = 0;
  private shakeY = 0;
  private backBtn: Btn = { x: 24, y: 26, w: 76, h: 76, label: '', color: '#FFF8EC' };

  constructor() {
    this.engine = new OrganizingEngine(level, {
      onPlaced: (item) => {
        this.fx.burst(item.x, item.y, 10, '#FFE476', 200);
        this.fx.text(item.x, item.y - 50, '咔哒!', 40);
      },
      onTrashed: (item, bin) => {
        this.fx.burst(bin.cfg.x + bin.cfg.w / 2, bin.cfg.y + 60, 12, '#BFE3F2', 180);
        this.fx.text(bin.cfg.x + bin.cfg.w / 2, bin.cfg.y - 20, '扔掉!', 36);
      },
      onRejected: (item, msg) => {
        this.fx.addShake(10);
        this.fx.bubble(item.x, item.y - item.h / 2 - 10, msg, 'error');
      },
      onAction: (item) => {
        this.fx.burst(item.x, item.y, 8, '#FFE476', 160);
        this.fx.text(item.x, item.y - 50, item.cfg.action === 'wrap' ? '咔哒!理线完成' : '叠好啦!', 34);
      },
      onComplete: () => {
        this.finishTimer = 0.9;
        this.fx.burst(VIEW_W / 2, 620, 26, '#FFE476', 320);
        this.fx.text(VIEW_W / 2, 560, '整理完毕!', 52, '#FFE476');
      },
    });
    this.bg = renderDeskBackground(getRenderScale(1.5));
    this.overlay.onReplay = () => this.game.setScene(new OrganizingScene());
    this.overlay.onMenu = () => this.game.setScene(new MenuScene());
  }

  enter(game: Game): void {
    this.game = game;
    this.startTime = performance.now();
  }

  exit(): void {
    this.bg.width = 0;
    this.bg.height = 0;
  }

  update(dt: number): void {
    this.elapsed = (performance.now() - this.startTime) / 1000;
    this.fx.update(dt);
    this.engine.update(dt);
    this.overlay.update(dt);
    if (this.finishTimer > 0) {
      this.finishTimer -= dt;
      if (this.finishTimer <= 0) {
        const stars = this.engine.mistakes === 0 ? 3 : this.engine.mistakes <= 2 ? 2 : 1;
        this.overlay.show(
          stars,
          '书桌整理完毕!',
          `用时 ${this.elapsed.toFixed(0)} 秒 · 失误 ${this.engine.mistakes} 次`,
        );
      }
    }
    const s = this.fx.getShakeOffset();
    this.shakeX = s.x;
    this.shakeY = s.y;
  }

  /** 触控拖拽时物品上移,避免手指遮挡 */
  private dragPoint(p: PointerInfo): { x: number; y: number } {
    return p.type === 'touch' ? { x: p.x, y: p.y - TOUCH_OFFSET_Y } : { x: p.x, y: p.y };
  }

  pointerDown(p: PointerInfo): void {
    if (this.overlay.active) {
      this.overlay.pointerDown(p.x, p.y);
      return;
    }
    if (hitBtn(this.backBtn, p.x, p.y)) {
      this.game.setScene(new MenuScene());
      return;
    }
    this.dragging = this.engine.pointerDown(p.x, p.y);
  }

  pointerMove(p: PointerInfo): void {
    if (!this.dragging) return;
    const dp = this.dragPoint(p);
    this.engine.pointerMove(dp.x, dp.y);
  }

  pointerUp(p: PointerInfo): void {
    if (this.overlay.active) {
      this.overlay.pointerUp(p.x, p.y);
      return;
    }
    if (this.dragging) {
      const dp = this.dragPoint(p);
      this.engine.pointerUp(dp.x, dp.y);
    }
    this.dragging = false;
  }

  pointerCancel(): void {
    if (this.dragging) this.engine.cancelDrag();
    this.dragging = false;
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.translate(this.shakeX, this.shakeY);
    ctx.fillStyle = '#F4E9D8';
    ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
    ctx.drawImage(this.bg, 0, 0, VIEW_W, VIEW_H);
    this.engine.draw(ctx);
    ctx.restore();
    this.drawHud(ctx);
    this.fx.draw(ctx);
    this.overlay.draw(ctx);
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(43, 33, 23, 0.88)';
    ctx.fillRect(0, 0, VIEW_W, 118);
    drawButton(ctx, this.backBtn);
    drawBackArrow(ctx, 62, 64);
    comicText(ctx, level.title, VIEW_W / 2, 36, 32, { fill: '#FFF8EC' });
    drawProgressBar(ctx, 150, 58, 400, 28, this.engine.progress, '#6BCB77');
    comicText(ctx, `${this.engine.finished}/${this.engine.total}`, 566, 73, 24, {
      fill: '#FFF8EC',
      align: 'left',
    });
    comicText(ctx, '拖动归位 · 垃圾入桶 · 点数据线可理线', VIEW_W / 2, 100, 24, { fill: '#FFE476' });
  }
}

function drawBackArrow(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.strokeStyle = '#2B2117';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 8, cy);
  ctx.lineTo(cx - 14, cy);
  ctx.moveTo(cx - 4, cy - 12);
  ctx.lineTo(cx - 16, cy);
  ctx.lineTo(cx - 4, cy + 12);
  ctx.stroke();
  ctx.restore();
}
