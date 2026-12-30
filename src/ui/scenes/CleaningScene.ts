import type { PointerInfo, Scene } from '../../core/Scene';
import type { Game } from '../../core/Game';
import { getRenderScale, VIEW_H, VIEW_W } from '../../core/Constants';
import { CleaningEngine } from '../../engines/cleaning/CleaningEngine';
import { FxSystem } from '../../fx/Fx';
import { Btn, drawButton, drawProgressBar, hitBtn } from '../Art';
import { ResultOverlay } from '../ResultOverlay';
import { comicText, fillRoundRect, OUTLINE, roundRectPath } from '../../core/Draw';
import { dist } from '../../core/utils';
import { renderKitchenBackground } from '../art/KitchenArt';
import { drawToolIcon } from '../art/ToolArt';
import { MenuScene } from '../MenuScene';
import type { CleaningLevelConfig, ToolConfig, ToolsData } from '../../data/types';
import kitchenLevelData from '../../data/levels/kitchen-stove.json';
import toolsData from '../../data/tools.json';

const level = kitchenLevelData as unknown as CleaningLevelConfig;
const allTools = (toolsData as unknown as ToolsData).tools;

/** 触控时作用点相对手指上移的距离(防止手指遮挡画面) */
const TOUCH_OFFSET_Y = 90;
/** 连续喷雾触发间隔(秒) */
const SPRAY_INTERVAL = 0.12;
/** 刷洗拟声词 */
const SCRUB_WORDS = ['唰唰!', '刷刷~', '咯吱!'];

/**
 * 清洗关卡场景:厨房灶台大扫除
 * 负责 HUD / 工具栏 / 触控交互,污渍逻辑委托 CleaningEngine
 */
export class CleaningScene implements Scene {
  private game!: Game;
  private engine: CleaningEngine;
  private fx = new FxSystem();
  private overlay = new ResultOverlay();
  private bg: HTMLCanvasElement;
  private toolBtns: { btn: Btn; tool: ToolConfig }[] = [];
  private selectedTool: string;
  private stroking = false;
  private spraying = false;
  private sprayPos: { x: number; y: number } | null = null;
  private sprayTimer = 0;
  private lastPoint: { x: number; y: number } | null = null;
  private activePointer: PointerInfo | null = null;
  private hover: { x: number; y: number } | null = null;
  private startTime = 0;
  private elapsed = 0;
  private lastHintAt = -10;
  private lastWordAt = -10;
  private finishTimer = 0;
  private banner: { text: string; t: number } | null = null;
  private shakeX = 0;
  private shakeY = 0;
  private backBtn: Btn = { x: 24, y: 26, w: 76, h: 76, label: '', color: '#FFF8EC' };

  constructor() {
    this.engine = new CleaningEngine(level, {
      onWrongTool: (x, y, hint) => this.showHint(x, y, hint),
      onNeedSpray: (x, y) => this.showHint(x, y, '先喷清洁剂,软化油污!'),
      onForbidden: (x, y, zone) => {
        this.fx.addShake(14);
        this.fx.bubble(x, y - 30, zone.message, 'error');
        this.fx.burst(x, y, 10, '#FF8A8A', 220);
      },
      onLayerDone: (name, allDone) => this.onLayerDone(name, allDone),
    });
    this.bg = renderKitchenBackground(getRenderScale(1.5));

    // 工具栏 = 关卡涉及的刷洗工具 + (若有需喷洒层)喷雾
    const layerToolIds = new Set(level.layers.map((l) => l.tool));
    const needSpray = level.layers.some((l) => l.requiresSpray);
    const list = allTools.filter((t) => (t.kind === 'spray' ? needSpray : layerToolIds.has(t.id)));
    const bw = 128;
    const gap = (VIEW_W - list.length * bw) / (list.length + 1);
    this.toolBtns = list.map((tool, i) => ({
      tool,
      btn: { x: gap + i * (bw + gap), y: 1108, w: bw, h: 128, label: tool.name, color: '#FFF8EC' },
    }));
    this.selectedTool = list.find((t) => t.kind === 'brush')?.id ?? list[0]?.id ?? 'steelwool';

    this.overlay.onReplay = () => this.game.setScene(new CleaningScene());
    this.overlay.onMenu = () => this.game.setScene(new MenuScene());
  }

  enter(game: Game): void {
    this.game = game;
    this.startTime = performance.now();
  }

  exit(): void {
    // 及时释放离屏画布,防止小游戏端内存累积
    this.engine.destroy();
    this.bg.width = 0;
    this.bg.height = 0;
  }

  private get currentTool(): ToolConfig | undefined {
    return this.toolBtns.find((t) => t.tool.id === this.selectedTool)?.tool;
  }

  update(dt: number): void {
    this.elapsed = (performance.now() - this.startTime) / 1000;
    this.fx.update(dt);
    this.overlay.update(dt);
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > 1.6) this.banner = null;
    }
    if (this.finishTimer > 0) {
      this.finishTimer -= dt;
      if (this.finishTimer <= 0) {
        const stars = this.engine.mistakes === 0 ? 3 : this.engine.mistakes <= 2 ? 2 : 1;
        this.overlay.show(
          stars,
          '灶台焕然一新!',
          `用时 ${this.elapsed.toFixed(0)} 秒 · 材质失误 ${this.engine.mistakes} 次`,
        );
      }
    }
    // 按住持续喷雾
    if (this.spraying && this.sprayPos) {
      this.sprayTimer -= dt;
      if (this.sprayTimer <= 0) {
        this.sprayAtPoint(this.sprayPos);
        this.sprayTimer = SPRAY_INTERVAL;
      }
    }
    const s = this.fx.getShakeOffset();
    this.shakeX = s.x;
    this.shakeY = s.y;
  }

  /* ---------------- 输入 ---------------- */

  /** 触控时作用点上移,避免手指遮挡;鼠标无偏移 */
  private actionPoint(p: PointerInfo): { x: number; y: number } {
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
    const tb = this.toolBtns.find((t) => hitBtn(t.btn, p.x, p.y));
    if (tb) {
      this.selectedTool = tb.tool.id;
      this.fx.burst(tb.btn.x + tb.btn.w / 2, tb.btn.y + tb.btn.h / 2, 6, '#FFE476', 150);
      return;
    }
    if (p.y < 118 || p.y > 1080) return; // HUD 与工具栏区域不参与擦除
    this.activePointer = p;
    const pt = this.actionPoint(p);
    const tool = this.currentTool;
    if (tool?.kind === 'spray') {
      this.spraying = true;
      this.sprayPos = pt;
      this.sprayTimer = SPRAY_INTERVAL;
      this.sprayAtPoint(pt);
    } else if (tool) {
      this.stroking = true;
      this.lastPoint = pt;
      this.scrubAt(pt);
    }
  }

  pointerMove(p: PointerInfo): void {
    if (this.overlay.active) return;
    if (p.type === 'mouse') this.hover = { x: p.x, y: p.y };
    if (this.activePointer && this.activePointer.id === p.id) this.activePointer = p;
    const pt = this.actionPoint(p);
    if (this.spraying) this.sprayPos = pt;
    if (this.stroking && this.lastPoint) {
      // 沿线段插值擦除,保证快速滑动不断线
      const step = Math.max(8, (this.currentTool?.brushRadius ?? 50) * 0.45);
      const d = dist(this.lastPoint.x, this.lastPoint.y, pt.x, pt.y);
      const n = Math.ceil(d / step);
      for (let i = 1; i <= n; i++) {
        const q = {
          x: this.lastPoint.x + ((pt.x - this.lastPoint.x) * i) / n,
          y: this.lastPoint.y + ((pt.y - this.lastPoint.y) * i) / n,
        };
        this.scrubAt(q);
      }
      if (n > 0) this.lastPoint = pt;
    }
  }

  pointerUp(p: PointerInfo): void {
    if (this.overlay.active) {
      this.overlay.pointerUp(p.x, p.y);
      return;
    }
    this.endStroke();
  }

  pointerCancel(): void {
    this.endStroke();
  }

  private endStroke(): void {
    this.stroking = false;
    this.spraying = false;
    this.lastPoint = null;
    this.sprayPos = null;
    this.activePointer = null;
  }

  /* ---------------- 引擎事件 → 漫画反馈 ---------------- */

  private scrubAt(pt: { x: number; y: number }): void {
    const tool = this.currentTool;
    if (!tool) return;
    this.engine.scrub(tool.id, pt.x, pt.y, tool.brushRadius ?? 50);
    if (Math.random() < 0.3) this.fx.burst(pt.x, pt.y, 2, '#FFF3C4', 120);
    if (this.elapsed - this.lastWordAt > 0.55) {
      this.lastWordAt = this.elapsed;
      const w = SCRUB_WORDS[Math.floor(Math.random() * SCRUB_WORDS.length)];
      this.fx.text(pt.x + (Math.random() - 0.5) * 40, pt.y - 50, w, 38);
    }
  }

  private sprayAtPoint(pt: { x: number; y: number }): void {
    this.engine.spray(pt.x, pt.y, 95);
    this.fx.foam(pt.x, pt.y, 5);
    if (this.elapsed - this.lastWordAt > 0.6) {
      this.lastWordAt = this.elapsed;
      this.fx.text(pt.x, pt.y - 60, '滋滋~', 34, '#BFE3F2');
    }
  }

  /** 提示节流,避免连续刷洗时气泡刷屏 */
  private showHint(x: number, y: number, text: string): void {
    if (this.elapsed - this.lastHintAt < 1.2) return;
    this.lastHintAt = this.elapsed;
    this.fx.bubble(x, y - 20, text, 'hint');
  }

  private onLayerDone(name: string, allDone: boolean): void {
    this.fx.burst(VIEW_W / 2, 560, 26, '#FFE476', 330);
    this.fx.text(VIEW_W / 2, 500, allDone ? '焕然一新!' : `${name}清理完成!`, 54, '#FFE476');
    this.banner = { text: allDone ? '太干净了!' : `${name} 清理完成!`, t: 0 };
    if (allDone) this.finishTimer = 1.0;
  }

  /* ---------------- 渲染 ---------------- */

  render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.translate(this.shakeX, this.shakeY);
    // 背景外扩填充,避免震屏时露出黑边
    ctx.fillStyle = '#E8D9BE';
    ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
    ctx.drawImage(this.bg, 0, 0, VIEW_W, VIEW_H);
    for (const layer of this.engine.layers) layer.draw(ctx);
    this.drawForbiddenHint(ctx);
    this.drawCursor(ctx);
    ctx.restore();
    this.drawHud(ctx);
    this.fx.draw(ctx);
    this.overlay.draw(ctx);
  }

  /** 选中禁用工具时,显示禁区虚线圈提示 */
  private drawForbiddenHint(ctx: CanvasRenderingContext2D): void {
    for (const z of level.forbidden) {
      if (z.tool !== this.selectedTool) continue;
      ctx.save();
      ctx.setLineDash([16, 12]);
      ctx.lineDashOffset = -((this.elapsed * 40) % 28);
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(229, 72, 77, 0.8)';
      ctx.stroke();
      ctx.setLineDash([]);
      fillRoundRect(ctx, z.x - 78, z.y - z.r - 56, 156, 40, 20, 'rgba(229,72,77,0.92)', OUTLINE, 4);
      comicText(ctx, `${z.label}禁用!`, z.x, z.y - z.r - 36, 24, {
        fill: '#FFFFFF',
        stroke: 'rgba(0,0,0,0)',
        lineWidth: 0,
      });
      ctx.restore();
    }
  }

  /** 工具幽灵光标:图标悬浮在作用点上方,触控时在真实手指处画参考点 */
  private drawCursor(ctx: CanvasRenderingContext2D): void {
    const raw =
      this.activePointer ?? (this.hover ? { ...this.hover, type: 'mouse' as const, id: -1 } : null);
    if (!raw) return;
    const pt = this.actionPoint(raw);
    if (pt.y > 1080 || pt.y < 118) return;
    const tool = this.currentTool;
    if (!tool) return;
    const wob = Math.sin(this.elapsed * 8) * 3;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, tool.kind === 'spray' ? 60 : (tool.brushRadius ?? 50), 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = tool.color;
    ctx.stroke();
    ctx.restore();
    drawToolIcon(ctx, tool.id, pt.x + wob, pt.y - 52, 1);
    if (raw.type === 'touch') {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(raw.x, raw.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    // 顶栏
    ctx.fillStyle = 'rgba(43, 33, 23, 0.88)';
    ctx.fillRect(0, 0, VIEW_W, 118);
    drawButton(ctx, this.backBtn);
    drawBackArrow(ctx, 62, 64);
    comicText(ctx, level.title, VIEW_W / 2, 36, 32, { fill: '#FFF8EC' });
    drawProgressBar(ctx, 150, 58, 400, 28, this.engine.progress, '#6BCB77');
    comicText(ctx, `${Math.round(this.engine.progress * 100)}%`, 566, 73, 24, {
      fill: '#FFF8EC',
      align: 'left',
    });
    const active = this.engine.active;
    if (active) {
      const toolName = this.toolBtns.find((t) => t.tool.id === active.cfg.tool)?.tool.name ?? '';
      comicText(
        ctx,
        `第 ${this.engine.activeIndex + 1}/${this.engine.layers.length} 层 · ${active.cfg.name} → ${
          active.cfg.requiresSpray ? '喷雾+' : ''
        }${toolName}`,
        VIEW_W / 2,
        100,
        24,
        { fill: '#FFE476' },
      );
    }
    // 底部工具栏
    ctx.fillStyle = 'rgba(43, 33, 23, 0.92)';
    ctx.fillRect(0, 1080, VIEW_W, VIEW_H - 1080);
    for (const { btn, tool } of this.toolBtns) {
      drawButton(ctx, btn);
      if (tool.id === this.selectedTool) {
        ctx.save();
        roundRectPath(ctx, btn.x - 6, btn.y - 6, btn.w + 12, btn.h + 12, 22);
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#FFE476';
        ctx.stroke();
        ctx.restore();
      }
      drawToolIcon(ctx, tool.id, btn.x + btn.w / 2, btn.y + 48, 1.05);
      comicText(ctx, tool.name, btn.x + btn.w / 2, btn.y + 102, 23, {
        fill: '#2B2117',
        stroke: 'rgba(0,0,0,0)',
        lineWidth: 0,
      });
    }
    // 层完成横幅
    if (this.banner) {
      const t = this.banner.t;
      const alpha = t < 0.15 ? t / 0.15 : t > 1.2 ? Math.max(0, 1 - (t - 1.2) / 0.4) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      fillRoundRect(ctx, 130, 280, 460, 92, 26, 'rgba(255, 248, 236, 0.96)');
      comicText(ctx, this.banner.text, VIEW_W / 2, 326, 38, {
        fill: '#2B2117',
        stroke: 'rgba(0,0,0,0)',
        lineWidth: 0,
      });
      ctx.restore();
    }
  }
}

/** 返回按钮的左箭头 */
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
