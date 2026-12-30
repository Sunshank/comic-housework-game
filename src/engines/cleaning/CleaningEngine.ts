/**
 * 深度清洗引擎(阶段 1 MVP)
 * - 多层污渍按顺序清除(焦垢 → 油污 → 水痕),仅当前层可擦除
 * - 工具克制:每层仅能被指定工具擦除;油污需先喷清洁剂
 * - 覆盖率 ≥ 90% 自动吸附补全至 100%
 * - 材质防损:禁区(不粘锅)使用禁用工具会报错并计失误
 */
import type { CleaningLevelConfig, ForbiddenZoneConfig } from '../../data/types';
import { dist } from '../../core/utils';
import { StainLayer } from './StainLayer';

export type ScrubResult = 'ok' | 'inactive' | 'wrong-tool' | 'need-spray' | 'forbidden' | 'layer-done' | 'all-done';

/** 引擎 → 场景的事件回调(场景负责漫画反馈) */
export interface CleaningEvents {
  onWrongTool?(x: number, y: number, hint: string): void;
  onNeedSpray?(x: number, y: number): void;
  onForbidden?(x: number, y: number, zone: ForbiddenZoneConfig): void;
  onLayerDone?(layerName: string, allDone: boolean): void;
}

export class CleaningEngine {
  readonly layers: StainLayer[];
  readonly forbidden: ForbiddenZoneConfig[];
  mistakes = 0;
  done = false;

  private activeIdx = 0;

  constructor(
    cfg: CleaningLevelConfig,
    private events: CleaningEvents = {},
  ) {
    this.forbidden = cfg.forbidden;
    this.layers = cfg.layers.map((l) => new StainLayer(l));
  }

  /** 当前需要处理的污渍层 */
  get active(): StainLayer | null {
    return this.done ? null : this.layers[this.activeIdx];
  }

  get activeIndex(): number {
    return this.activeIdx;
  }

  /** 总进度(所有层已清除格数 / 总污渍格数) */
  get progress(): number {
    let total = 0;
    let cleared = 0;
    for (const l of this.layers) {
      total += l.totalStain;
      cleared += l.clearedStain;
    }
    return total > 0 ? cleared / total : 1;
  }

  /** 喷洒清洁剂:给需要喷洒的污渍层打上泡沫标记 */
  spray(x: number, y: number, r = 95): void {
    for (const l of this.layers) l.sprayAt(x, y, r);
  }

  /** 用工具擦除,返回结果供场景做漫画反馈 */
  scrub(toolId: string, x: number, y: number, r: number): ScrubResult {
    const layer = this.active;
    if (!layer) return 'inactive';

    // 材质防损检测(优先级最高:钢丝球碰到不粘锅直接报错)
    for (const z of this.forbidden) {
      if (z.tool === toolId && dist(x, y, z.x, z.y) < z.r) {
        this.mistakes++;
        this.events.onForbidden?.(x, y, z);
        return 'forbidden';
      }
    }
    // 工具克制
    if (layer.cfg.tool !== toolId) {
      this.events.onWrongTool?.(x, y, layer.cfg.hint);
      return 'wrong-tool';
    }
    // 油污必须先喷清洁剂
    if (layer.cfg.requiresSpray && !layer.isSprayedAt(x, y)) {
      this.events.onNeedSpray?.(x, y);
      return 'need-spray';
    }

    layer.eraseAt(x, y, r);

    // ≥90% 自动吸附补全
    if (layer.coverage >= 0.9) {
      layer.forceClear();
      const allDone = this.activeIdx >= this.layers.length - 1;
      if (allDone) this.done = true;
      else this.activeIdx++;
      this.events.onLayerDone?.(layer.cfg.name, allDone);
      return allDone ? 'all-done' : 'layer-done';
    }
    return 'ok';
  }

  destroy(): void {
    for (const l of this.layers) l.destroy();
  }
}
