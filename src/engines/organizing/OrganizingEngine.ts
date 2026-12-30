/**
 * 归纳整理引擎(阶段 1 MVP)
 * - 拖拽吸附:物品拖到匹配槽位自动居中归位
 * - 断舍离:垃圾物品投入垃圾桶消失,非垃圾投入会被拒绝
 * - 整理变形:点击带 action 的物品执行理线/折叠,改变形态后才能放入对应槽位
 * - 槽位校验:类别 / 状态 / 容量三重校验,错误投放回弹并计失误
 */
import type { ItemState, OrganizingLevelConfig, OrgItemConfig, OrgSlotConfig } from '../../data/types';
import { comicText, drawShadowEllipse, fillRoundRect, OUTLINE, roundRectPath } from '../../core/Draw';
import { clamp, dist, easeOutBack, lerp, pointInRect } from '../../core/utils';
import { drawItem } from '../../ui/art/ItemArt';

export interface OrgItem {
  cfg: OrgItemConfig;
  /** 中心坐标 */
  x: number;
  y: number;
  w: number;
  h: number;
  state: ItemState;
  placed: { slotId: string; spotIdx: number } | null;
  trashed: boolean;
  bounce: { fromX: number; fromY: number; toX: number; toY: number; t: number; dur: number } | null;
}

export interface OrgSlot {
  cfg: OrgSlotConfig;
  /** 已占用的放置点索引 */
  usedSpots: number[];
}

export interface OrgEvents {
  onPlaced?(item: OrgItem, slot: OrgSlot): void;
  onTrashed?(item: OrgItem, bin: OrgSlot): void;
  onRejected?(item: OrgItem, msg: string): void;
  onAction?(item: OrgItem): void;
  onComplete?(): void;
}

interface DragState {
  item: OrgItem;
  offX: number;
  offY: number;
  startX: number;
  startY: number;
  moved: boolean;
  downTime: number;
  /** 拾起瞬间的位置快照,用于失败回弹 */
  snapShot: { x: number; y: number; placed: OrgItem['placed'] };
}

export class OrganizingEngine {
  readonly items: OrgItem[];
  readonly slots: OrgSlot[];
  mistakes = 0;
  done = false;

  private drag: DragState | null = null;
  private time = 0;

  constructor(
    cfg: OrganizingLevelConfig,
    private events: OrgEvents = {},
  ) {
    this.items = cfg.items.map((i) => ({
      cfg: i,
      x: i.x + i.w / 2,
      y: i.y + i.h / 2,
      w: i.w,
      h: i.h,
      state: 'normal',
      placed: null,
      trashed: false,
      bounce: null,
    }));
    this.slots = cfg.slots.map((s) => ({ cfg: s, usedSpots: [] }));
  }

  get total(): number {
    return this.items.length;
  }

  /** 已归位 + 已丢弃的数量 */
  get finished(): number {
    return this.items.filter((i) => i.placed || i.trashed).length;
  }

  get progress(): number {
    return this.total > 0 ? this.finished / this.total : 1;
  }

  /* ---------------- 输入处理 ---------------- */

  /** 返回 true 表示命中了物品并开始拖拽 */
  pointerDown(x: number, y: number): boolean {
    const it = this.hitItem(x, y);
    if (!it) return false;
    // 提到最上层
    const idx = this.items.indexOf(it);
    this.items.splice(idx, 1);
    this.items.push(it);
    const snap = { x: it.x, y: it.y, placed: it.placed };
    if (it.placed) {
      const slot = this.slotById(it.placed.slotId);
      if (slot) slot.usedSpots = slot.usedSpots.filter((i) => i !== it.placed!.spotIdx);
      it.placed = null;
    }
    this.drag = {
      item: it,
      offX: x - it.x,
      offY: y - it.y,
      startX: x,
      startY: y,
      moved: false,
      downTime: this.time,
      snapShot: snap,
    };
    return true;
  }

  pointerMove(x: number, y: number): void {
    if (!this.drag) return;
    const d = this.drag;
    if (dist(x, y, d.startX, d.startY) > 10) d.moved = true;
    d.item.x = x - d.offX;
    d.item.y = y - d.offY;
  }

  pointerUp(x: number, y: number): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    const it = d.item;
    // 未移动且时间短 → 视为点击(执行理线/折叠)
    if (!d.moved && this.time - d.downTime < 0.35) {
      this.tryAction(it);
      this.restoreSnap(it, d.snapShot);
      return;
    }
    const slot = this.slotAt(it.x, it.y);
    if (!slot) {
      // 空地放开:无惩罚回弹
      this.restoreSnap(it, d.snapShot);
      return;
    }
    this.resolveDrop(it, slot, d.snapShot);
  }

  cancelDrag(): void {
    if (!this.drag) return;
    this.restoreSnap(this.drag.item, this.drag.snapShot);
    this.drag = null;
  }

  update(dt: number): void {
    this.time += dt;
    for (const it of this.items) {
      if (!it.bounce) continue;
      it.bounce.t += dt;
      if (it.bounce.t >= it.bounce.dur) it.bounce = null;
    }
  }

  /* ---------------- 渲染 ---------------- */

  draw(ctx: CanvasRenderingContext2D): void {
    for (const slot of this.slots) this.drawSlot(ctx, slot);
    const dragItem = this.drag?.item ?? null;
    for (const it of this.items) {
      if (it.trashed || it === dragItem) continue;
      this.renderItem(ctx, it);
    }
    if (dragItem) this.renderItem(ctx, dragItem);
  }

  /* ---------------- 内部逻辑 ---------------- */

  /** 命中检测:数组末尾 = 最上层 */
  private hitItem(x: number, y: number): OrgItem | null {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.trashed || it.bounce) continue;
      if (pointInRect(x, y, it.x - it.w / 2 - 8, it.y - it.h / 2 - 8, it.w + 16, it.h + 16)) return it;
    }
    return null;
  }

  private slotById(id: string): OrgSlot | null {
    return this.slots.find((s) => s.cfg.id === id) ?? null;
  }

  private slotAt(x: number, y: number): OrgSlot | null {
    for (const s of this.slots) {
      const c = s.cfg;
      if (pointInRect(x, y, c.x - 8, c.y - 8, c.w + 16, c.h + 16)) return s;
    }
    return null;
  }

  /** 点击整理动作(理线/折叠) */
  private tryAction(it: OrgItem): void {
    if (!it.cfg.action || it.state !== 'normal') return;
    it.state = it.cfg.action === 'wrap' ? 'wrapped' : 'folded';
    it.w = it.cfg.w2 ?? it.w;
    it.h = it.cfg.h2 ?? it.h;
    this.events.onAction?.(it);
  }

  /** 恢复到拾起前的状态 */
  private restoreSnap(it: OrgItem, snap: DragState['snapShot']): void {
    it.x = snap.x;
    it.y = snap.y;
    if (snap.placed) {
      it.placed = snap.placed;
      const slot = this.slotById(snap.placed.slotId);
      if (slot && !slot.usedSpots.includes(snap.placed.spotIdx)) slot.usedSpots.push(snap.placed.spotIdx);
    }
  }

  private resolveDrop(it: OrgItem, slot: OrgSlot, snap: DragState['snapShot']): void {
    const isBin = slot.cfg.kind === 'bin';
    if (isBin) {
      if (it.cfg.trash) {
        this.trashItem(it, slot);
        return;
      }
      this.reject(it, '还能用呢,别乱扔!', snap);
      return;
    }
    if (it.cfg.trash) {
      this.reject(it, '这是垃圾,要扔进垃圾桶!', snap);
      return;
    }
    if (!slot.cfg.accepts.includes(it.cfg.category)) {
      this.reject(it, slot.cfg.rejectText, snap);
      return;
    }
    if (slot.cfg.requires && it.state !== slot.cfg.requires) {
      this.reject(it, slot.cfg.rejectText, snap);
      return;
    }
    const spots = slot.cfg.spots ?? [{ dx: slot.cfg.w / 2, dy: slot.cfg.h / 2 }];
    if (slot.usedSpots.length >= spots.length) {
      this.reject(it, '这里已经放满啦!', snap);
      return;
    }
    // 放置成功:吸附到空余放置点
    const spotIdx = spots.findIndex((_, i) => !slot.usedSpots.includes(i));
    slot.usedSpots.push(spotIdx);
    it.x = slot.cfg.x + spots[spotIdx].dx;
    it.y = slot.cfg.y + spots[spotIdx].dy;
    it.placed = { slotId: slot.cfg.id, spotIdx };
    it.bounce = null;
    this.events.onPlaced?.(it, slot);
    this.checkComplete();
  }

  private trashItem(it: OrgItem, bin: OrgSlot): void {
    it.trashed = true;
    it.placed = null;
    this.events.onTrashed?.(it, bin);
    this.checkComplete();
  }

  /** 投放失败:计失误 + 回弹到原位 */
  private reject(it: OrgItem, msg: string, snap: DragState['snapShot']): void {
    this.mistakes++;
    this.events.onRejected?.(it, msg);
    const cx = it.x;
    const cy = it.y;
    this.restoreSnap(it, snap);
    it.bounce = { fromX: cx, fromY: cy, toX: it.x, toY: it.y, t: 0, dur: 0.3 };
  }

  private checkComplete(): void {
    if (this.done) return;
    if (this.items.every((i) => i.placed || i.trashed)) {
      this.done = true;
      this.events.onComplete?.();
    }
  }

  /** 拖拽中判断槽位是否可放(用于高亮) */
  private isEligible(item: OrgItem, slot: OrgSlot): boolean {
    if (slot.cfg.kind === 'bin') return !!item.cfg.trash;
    if (item.cfg.trash) return false;
    if (!slot.cfg.accepts.includes(item.cfg.category)) return false;
    if (slot.cfg.requires && item.state !== slot.cfg.requires) return false;
    const capacity = slot.cfg.spots?.length ?? 1;
    return slot.usedSpots.length < capacity;
  }

  /* ---------------- 绘制细节 ---------------- */

  private drawSlot(ctx: CanvasRenderingContext2D, slot: OrgSlot): void {
    const cfg = slot.cfg;
    const eligible = this.drag ? this.isEligible(this.drag.item, slot) : false;
    ctx.save();
    ctx.lineJoin = 'round';
    switch (cfg.kind) {
      case 'shelf':
        this.drawShelf(ctx, cfg);
        break;
      case 'cup':
        this.drawCup(ctx, cfg);
        break;
      case 'zone':
        this.drawZone(ctx, cfg);
        break;
      case 'drawer':
        this.drawDrawer(ctx, cfg);
        break;
      case 'bin':
        this.drawBin(ctx, cfg);
        break;
    }
    // 可放置槽位高亮脉冲
    if (eligible) {
      ctx.globalAlpha = 0.55 + Math.sin(this.time * 7) * 0.35;
      roundRectPath(ctx, cfg.x - 8, cfg.y - 8, cfg.w + 16, cfg.h + 16, 20);
      ctx.fillStyle = 'rgba(255, 213, 79, 0.22)';
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#FFD54F';
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    comicText(ctx, cfg.name, cfg.x + cfg.w / 2, cfg.y + cfg.h + 24, 23, { fill: '#FFF8EC' });
    ctx.restore();
  }

  private drawShelf(ctx: CanvasRenderingContext2D, cfg: OrgSlotConfig): void {
    fillRoundRect(ctx, cfg.x + 18, cfg.y + 6, cfg.w - 36, cfg.h - 32, 8, 'rgba(255,248,236,0.5)', 'rgba(0,0,0,0)', 0);
    fillRoundRect(ctx, cfg.x, cfg.y, 18, cfg.h, 6, '#A9784F');
    fillRoundRect(ctx, cfg.x + cfg.w - 18, cfg.y, 18, cfg.h, 6, '#A9784F');
    fillRoundRect(ctx, cfg.x, cfg.y + cfg.h - 26, cfg.w, 26, 8, '#B98A5A');
  }

  private drawCup(ctx: CanvasRenderingContext2D, cfg: OrgSlotConfig): void {
    ctx.beginPath();
    ctx.moveTo(cfg.x + 12, cfg.y + 14);
    ctx.lineTo(cfg.x + cfg.w - 12, cfg.y + 14);
    ctx.lineTo(cfg.x + cfg.w - 24, cfg.y + cfg.h);
    ctx.lineTo(cfg.x + 24, cfg.y + cfg.h);
    ctx.closePath();
    ctx.fillStyle = '#7EC8E3';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cfg.x + cfg.w / 2, cfg.y + 14, cfg.w / 2 - 12, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#5FB4D4';
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cfg.x + 32, cfg.y + 40);
    ctx.lineTo(cfg.x + 24, cfg.y + cfg.h - 12);
    ctx.stroke();
  }

  private drawZone(ctx: CanvasRenderingContext2D, cfg: OrgSlotConfig): void {
    fillRoundRect(ctx, cfg.x, cfg.y + 26, cfg.w, cfg.h - 26, 16, '#E8F4E2');
    ctx.save();
    ctx.setLineDash([10, 8]);
    roundRectPath(ctx, cfg.x + 8, cfg.y + 34, cfg.w - 16, cfg.h - 42, 12);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(76, 175, 80, 0.6)';
    ctx.stroke();
    ctx.restore();
    // 理线扣图标
    fillRoundRect(ctx, cfg.x + cfg.w / 2 - 22, cfg.y + 2, 44, 30, 8, '#FFB74D');
    ctx.beginPath();
    ctx.arc(cfg.x + cfg.w / 2, cfg.y + 17, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF8EC';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  }

  private drawDrawer(ctx: CanvasRenderingContext2D, cfg: OrgSlotConfig): void {
    fillRoundRect(ctx, cfg.x, cfg.y, cfg.w, cfg.h, 12, '#C9A46B');
    roundRectPath(ctx, cfg.x + 12, cfg.y + 12, cfg.w - 24, cfg.h - 24, 8);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(43,33,23,0.35)';
    ctx.stroke();
    fillRoundRect(ctx, cfg.x + cfg.w / 2 - 40, cfg.y + cfg.h / 2 - 10, 80, 20, 10, '#8A6540');
  }

  private drawBin(ctx: CanvasRenderingContext2D, cfg: OrgSlotConfig): void {
    fillRoundRect(ctx, cfg.x, cfg.y + 14, cfg.w, 34, 12, '#6E8299');
    fillRoundRect(ctx, cfg.x + cfg.w / 2 - 18, cfg.y, 36, 20, 8, '#6E8299');
    ctx.beginPath();
    ctx.moveTo(cfg.x + 10, cfg.y + 48);
    ctx.lineTo(cfg.x + cfg.w - 10, cfg.y + 48);
    ctx.lineTo(cfg.x + cfg.w - 26, cfg.y + cfg.h);
    ctx.lineTo(cfg.x + 26, cfg.y + cfg.h);
    ctx.closePath();
    ctx.fillStyle = '#8FA3B8';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(43,33,23,0.25)';
    ctx.lineWidth = 4;
    for (let i = 1; i <= 2; i++) {
      const xx = cfg.x + 26 + ((cfg.w - 52) * i) / 3;
      ctx.beginPath();
      ctx.moveTo(xx, cfg.y + 62);
      ctx.lineTo(xx - 4, cfg.y + cfg.h - 14);
      ctx.stroke();
    }
  }

  private renderItem(ctx: CanvasRenderingContext2D, it: OrgItem): void {
    let x = it.x;
    let y = it.y;
    // 回弹动画(带过冲)
    if (it.bounce) {
      const p = easeOutBack(clamp(it.bounce.t / it.bounce.dur, 0, 1));
      x = lerp(it.bounce.fromX, it.bounce.toX, p);
      y = lerp(it.bounce.fromY, it.bounce.toY, p);
    }
    const isDrag = this.drag?.item === it;
    const phase = (it.cfg.id.charCodeAt(0) % 7) * 0.9;
    const bob = !it.placed && !isDrag && !it.bounce ? Math.sin(this.time * 2.4 + phase) * 3 : 0;
    y += bob;

    ctx.save();
    if (isDrag) {
      // 拖拽中:阴影 + 放大
      drawShadowEllipse(ctx, x, y + it.h / 2 + 22, it.w * 0.55, 13, 0.28);
      ctx.translate(x, y);
      ctx.scale(1.08, 1.08);
      ctx.translate(-x, -y);
    }
    drawItem(ctx, it.cfg.kind, x, y, it.w, it.h, it.state);
    ctx.restore();

    if (it.placed) {
      // 归位成功小徽章
      const bx = x + it.w / 2 - 6;
      const by = y - it.h / 2 + 6;
      ctx.beginPath();
      ctx.arc(bx, by, 15, 0, Math.PI * 2);
      ctx.fillStyle = '#6BCB77';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx - 7, by);
      ctx.lineTo(bx - 2, by + 5);
      ctx.lineTo(bx + 7, by - 6);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (it.cfg.action && it.state === 'normal' && !isDrag && !it.bounce) {
      // 提示可点击整理
      const hintBob = Math.sin(this.time * 4 + phase) * 4;
      comicText(ctx, '点一下', x, y - it.h / 2 - 24 + hintBob, 22, { fill: '#FFE476' });
    }
  }
}
