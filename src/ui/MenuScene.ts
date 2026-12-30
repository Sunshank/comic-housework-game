import type { Scene, PointerInfo } from '../core/Scene';
import type { Game } from '../core/Game';
import { VIEW_H, VIEW_W } from '../core/Constants';
import { comicText, drawSparkle, fillRoundRect, FONT_STACK, wrapText } from '../core/Draw';
import { clamp } from '../core/utils';
import { FxSystem } from '../fx/Fx';
import { drawToolIcon } from './art/ToolArt';
import { CleaningScene } from './scenes/CleaningScene';
import { OrganizingScene } from './scenes/OrganizingScene';
import tipsData from '../data/tips.json';
import type { TipsData } from '../data/types';

const tips = (tipsData as unknown as TipsData).tips;
const TIP_INTERVAL = 4;

interface LevelCard {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  tag: string;
  tagColor: string;
  title: string;
  desc: string;
  icon: string;
}

/** 主菜单关卡卡片(阶段 1:两个 Demo 关) */
const CARDS: LevelCard[] = [
  {
    x: 60,
    y: 380,
    w: 600,
    h: 240,
    color: '#FFD8A8',
    tag: '深度清洗',
    tagColor: '#E5484D',
    title: '厨房灶台大扫除',
    desc: '喷一喷 刷一刷,焦垢油污全带走',
    icon: 'sponge',
  },
  {
    x: 60,
    y: 660,
    w: 600,
    h: 240,
    color: '#C8E6C9',
    tag: '归纳整理',
    tagColor: '#4CAF50',
    title: '凌乱书桌大整理',
    desc: '断舍离 + 理线收纳,还你清爽桌面',
    icon: 'box',
  },
];

export class MenuScene implements Scene {
  private game!: Game;
  private t = 0;
  private tipTimer = 0;
  private pressedCard = -1;
  private fx = new FxSystem();

  enter(game: Game): void {
    this.game = game;
  }

  update(dt: number): void {
    this.t += dt;
    this.tipTimer += dt;
    this.fx.update(dt);
  }

  render(ctx: CanvasRenderingContext2D): void {
    // 背景 + 波点
    ctx.fillStyle = '#FFF3E0';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = 'rgba(43, 33, 23, 0.05)';
    for (let y = 40; y < VIEW_H; y += 90) {
      for (let x = (((y / 90) | 0) % 2) * 45 + 20; x < VIEW_W; x += 90) {
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // 标题
    const wob = Math.sin(this.t * 1.6) * 0.02;
    comicText(ctx, '家务大作战', VIEW_W / 2, 190, 92, { fill: '#FFE476', rot: wob });
    comicText(ctx, '漫画风 · 清洁整理小游戏', VIEW_W / 2, 280, 30, {
      fill: '#6B5D4F',
      stroke: 'rgba(0,0,0,0)',
      lineWidth: 0,
    });
    // 标题两侧星芒
    for (let i = 0; i < 3; i++) {
      const s = 16 + Math.sin(this.t * 3 + i * 2) * 5;
      drawSparkle(ctx, 105 + i * 26, 150 + (i % 2) * 40, s, '#FFB74D', this.t * 0.8);
      drawSparkle(ctx, VIEW_W - 105 - i * 26, 150 + ((i + 1) % 2) * 40, s, '#FFB74D', -this.t * 0.8);
    }
    // 关卡卡片
    CARDS.forEach((c, i) => this.drawCard(ctx, c, this.pressedCard === i));
    // 家务小妙招(轮播)
    fillRoundRect(ctx, 60, 950, 600, 210, 28, '#FFF8EC');
    comicText(ctx, '家务小妙招', 90, 992, 28, { fill: '#E5484D', align: 'left' });
    const idx = Math.floor(this.tipTimer / TIP_INTERVAL) % tips.length;
    const phase = this.tipTimer % TIP_INTERVAL;
    const alpha = phase < 0.35 ? phase / 0.35 : phase > TIP_INTERVAL - 0.4 ? (TIP_INTERVAL - phase) / 0.4 : 1;
    const tip = tips[idx];
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    comicText(ctx, tip.title, 90, 1036, 26, { fill: '#2B2117', align: 'left' });
    const lines = wrapText(ctx, tip.text, 540, `bold 24px ${FONT_STACK}`);
    lines.slice(0, 2).forEach((line, li) => {
      comicText(ctx, line, 90, 1078 + li * 34, 24, {
        fill: '#6B5D4F',
        align: 'left',
        stroke: 'rgba(0,0,0,0)',
        lineWidth: 0,
      });
    });
    ctx.restore();
    comicText(ctx, 'v0.1 · 阶段 1 MVP 原型', VIEW_W / 2, 1240, 20, {
      fill: 'rgba(107, 93, 79, 0.7)',
      stroke: 'rgba(0,0,0,0)',
      lineWidth: 0,
    });
    this.fx.draw(ctx);
  }

  pointerDown(p: PointerInfo): void {
    const i = CARDS.findIndex((c) => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h);
    this.pressedCard = i;
    if (i >= 0) this.fx.burst(p.x, p.y, 6, '#FFE476', 160);
  }

  pointerMove(_p: PointerInfo): void {
    // 菜单无需悬停逻辑
  }

  pointerUp(p: PointerInfo): void {
    const i = this.pressedCard;
    this.pressedCard = -1;
    if (i < 0) return;
    const c = CARDS[i];
    if (p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) {
      this.game.setScene(i === 0 ? new CleaningScene() : new OrganizingScene());
    }
  }

  private drawCard(ctx: CanvasRenderingContext2D, c: LevelCard, pressed: boolean): void {
    const off = pressed ? 5 : 0;
    fillRoundRect(ctx, c.x + 6, c.y + 9, c.w, c.h, 30, 'rgba(43,33,23,0.25)', 'rgba(0,0,0,0)', 0);
    fillRoundRect(ctx, c.x, c.y + off, c.w, c.h, 30, c.color);
    // 左侧图标区
    fillRoundRect(ctx, c.x + 26, c.y + off + 26, 180, c.h - 52, 22, 'rgba(255,255,255,0.6)', 'rgba(0,0,0,0)', 0);
    drawToolIcon(ctx, c.icon, c.x + 116, c.y + off + c.h / 2, 1.5);
    // 标签
    fillRoundRect(ctx, c.x + 240, c.y + off + 30, 160, 42, 21, c.tagColor);
    comicText(ctx, c.tag, c.x + 320, c.y + off + 51, 24, {
      fill: '#FFFFFF',
      stroke: 'rgba(0,0,0,0)',
      lineWidth: 0,
    });
    comicText(ctx, c.title, c.x + 240, c.y + off + 116, 40, {
      fill: '#2B2117',
      align: 'left',
      stroke: 'rgba(0,0,0,0)',
      lineWidth: 0,
    });
    comicText(ctx, c.desc, c.x + 240, c.y + off + 170, 23, {
      fill: '#6B5D4F',
      align: 'left',
      stroke: 'rgba(0,0,0,0)',
      lineWidth: 0,
    });
    // 右下角箭头
    ctx.save();
    ctx.strokeStyle = 'rgba(43,33,23,0.55)';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(c.x + c.w - 70, c.y + off + c.h - 52);
    ctx.lineTo(c.x + c.w - 44, c.y + off + c.h - 52);
    ctx.moveTo(c.x + c.w - 54, c.y + off + c.h - 64);
    ctx.lineTo(c.x + c.w - 42, c.y + off + c.h - 52);
    ctx.lineTo(c.x + c.w - 54, c.y + off + c.h - 40);
    ctx.stroke();
    ctx.restore();
  }
}
