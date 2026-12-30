/** 数据驱动配置类型(关卡 / 工具 / 技巧均由 JSON 描述) */

/* ---------------- 清洗关卡 ---------------- */

export interface StainBlobConfig {
  x: number;
  y: number;
  r: number;
}

export interface CleaningLayerConfig {
  id: string;
  /** 层名(焦垢 / 油污 / 水痕) */
  name: string;
  /** 清除该层所需的工具 id(工具克制) */
  tool: string;
  /** 是否需要先喷清洁剂才可擦除 */
  requiresSpray?: boolean;
  /** 污渍绘制风格:团块 / 带水流痕迹 */
  style?: 'blob' | 'drip';
  color: string;
  outline: string;
  /** 用错工具时的漫画提示 */
  hint: string;
  blobs: StainBlobConfig[];
}

export interface ForbiddenZoneConfig {
  x: number;
  y: number;
  r: number;
  /** 在此区域内禁用的工具 */
  tool: string;
  label: string;
  message: string;
}

export interface CleaningLevelConfig {
  id: string;
  type: 'cleaning';
  title: string;
  subtitle: string;
  /** 按顺序清除:前一层完成才能处理下一层 */
  layers: CleaningLayerConfig[];
  forbidden: ForbiddenZoneConfig[];
}

/* ---------------- 整理关卡 ---------------- */

export type ItemState = 'normal' | 'wrapped' | 'folded';

export interface OrgItemConfig {
  id: string;
  kind: string;
  name: string;
  category: string;
  /** 左上角坐标与尺寸 */
  x: number;
  y: number;
  w: number;
  h: number;
  /** 是否为垃圾(垃圾只能进垃圾桶) */
  trash?: boolean;
  /** 点击可执行的整理动作 */
  action?: 'wrap' | 'fold';
  /** 整理后的尺寸 */
  w2?: number;
  h2?: number;
}

export interface OrgSlotConfig {
  id: string;
  /** 容器外观:书架 / 笔筒 / 理线垫 / 抽屉 / 垃圾桶 */
  kind: 'shelf' | 'cup' | 'zone' | 'drawer' | 'bin';
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 接受的物品类别 */
  accepts: string[];
  /** 需要的物品状态(如数据线需先理线) */
  requires?: ItemState;
  rejectText: string;
  /** 多容量槽位的放置点(相对槽位左上角),缺省为居中单点 */
  spots?: { dx: number; dy: number }[];
}

export interface OrganizingLevelConfig {
  id: string;
  type: 'organizing';
  title: string;
  subtitle: string;
  items: OrgItemConfig[];
  slots: OrgSlotConfig[];
}

/* ---------------- 工具与技巧 ---------------- */

export interface ToolConfig {
  id: string;
  name: string;
  kind: 'spray' | 'brush';
  brushRadius?: number;
  color: string;
  desc: string;
}

export interface ToolsData {
  tools: ToolConfig[];
}

export interface TipConfig {
  id: string;
  title: string;
  text: string;
}

export interface TipsData {
  tips: TipConfig[];
}
