import type { PointerInfo, Scene } from './Scene';
import type { PlatformAdapter } from '../platform/PlatformAdapter';
import { VIEW_H, VIEW_W } from './Constants';

/**
 * rAF 看门狗间隔(毫秒):超过该时间 rAF 未回调则用定时器兜底推进一帧(50ms ≈ 兜底 20fps)
 * 正常设备每帧 ~16ms,rAF 总是先于看门狗回调并将其清除,不会额外耗电或加速
 */
const RAF_WATCHDOG_MS = 50;

/**
 * 游戏主容器:
 * 1. 画布尺寸 / DPR / 720x1280 等比缩放(居中留边)
 * 2. rAF 主循环(帧间隔限幅,防止切后台回来 dt 过大)
 * 3. 统一输入分发(单指操作):
 *    - 触控设备优先使用 Touch 事件(部分安卓 WebView / 扫码器内核对 Pointer Events 支持不稳)
 *    - 鼠标 / 触控笔使用 Pointer Events
 *    - 地址加 ?debug=1 可在左下角显示输入调试信息
 */
export class Game {
  readonly ctx: CanvasRenderingContext2D;
  private scene: Scene | null = null;
  private lastTime = 0;
  private dpr = 1;
  /** 设备像素坐标系下的缩放与偏移 */
  private scale = 1;
  private offX = 0;
  private offY = 0;
  private activePointerId: number | null = null;
  private readonly useTouchEvents: boolean;
  private readonly debug: boolean;
  private debugLine = '';

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly platform: PlatformAdapter,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('当前环境不支持 Canvas 2D');
    this.ctx = ctx;
    this.useTouchEvents = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.debug = location.search.includes('debug');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => this.resize());
    this.bindPointer();
    this.bindTouch();
    this.lastTime = performance.now();
  }

  /**
   * 启动主循环并进入首个场景
   * 每帧额外挂一个看门狗定时器:部分 APP 内置浏览器(如微信)会在首帧后暂停 rAF,
   * 导致画面静止、点击无反馈;超时未收到 rAF 回调时改用定时器推进一帧,rAF 恢复后自动接管
   */
  run(scene: Scene): void {
    this.setScene(scene);
    let rafId = 0;
    let watchdogId = 0;
    const armWatchdog = (): void => {
      watchdogId = window.setTimeout(() => {
        // 不按 document.hidden 跳过:内置浏览器可见时也可能误报 hidden,而后台定时器本身已被系统限流
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
        loop(performance.now());
      }, RAF_WATCHDOG_MS);
    };
    const schedule = (): void => {
      rafId = requestAnimationFrame(loop);
      armWatchdog();
    };
    const loop = (now: number): void => {
      clearTimeout(watchdogId);
      rafId = 0;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.scene?.update(dt);
      this.render();
      schedule();
    };
    schedule();
  }

  setScene(scene: Scene): void {
    this.scene?.exit?.();
    this.scene = scene;
    scene.enter?.(this);
  }

  private resize(): void {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.floor(window.innerWidth * this.dpr));
    const h = Math.max(1, Math.floor(window.innerHeight * this.dpr));
    this.canvas.width = w;
    this.canvas.height = h;
    this.canvas.style.width = `${window.innerWidth}px`;
    this.canvas.style.height = `${window.innerHeight}px`;
    this.scale = Math.min(w / VIEW_W, h / VIEW_H);
    this.offX = (w - VIEW_W * this.scale) / 2;
    this.offY = (h - VIEW_H * this.scale) / 2;
  }

  private render(): void {
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1E1A16';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.scale, 0, 0, this.scale, this.offX, this.offY);
    this.scene?.render(ctx);
    if (this.debug) this.drawDebug(ctx);
  }

  /** 调试信息:最近一次输入事件 + 场景 + 画布参数 */
  private drawDebug(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(0, VIEW_H - 64, VIEW_W, 64);
    ctx.fillStyle = '#7CFC00';
    ctx.font = '18px monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(
      `input: ${this.useTouchEvents ? 'touch-events' : 'pointer-events'} | dpr ${this.dpr} | canvas ${this.canvas.width}x${this.canvas.height}`,
      12,
      VIEW_H - 58,
    );
    ctx.fillText(`last: ${this.debugLine} | scene: ${this.scene?.constructor.name ?? '-'}`, 12, VIEW_H - 32);
    ctx.restore();
  }

  /* ---------------- 输入分发 ---------------- */

  /** 浏览器客户端坐标 → 720x1280 逻辑坐标 */
  private toLogicalXY(clientX: number, clientY: number, type: PointerInfo['type'], id: number): PointerInfo {
    const rect = this.canvas.getBoundingClientRect();
    const devX = (clientX - rect.left) * this.dpr;
    const devY = (clientY - rect.top) * this.dpr;
    const p = {
      x: (devX - this.offX) / this.scale,
      y: (devY - this.offY) / this.scale,
      type,
      id,
    };
    this.debugLine = `${type}#${id} (${p.x.toFixed(0)}, ${p.y.toFixed(0)})`;
    return p;
  }

  private toLogical(e: PointerEvent): PointerInfo {
    const type: PointerInfo['type'] =
      e.pointerType === 'touch' ? 'touch' : e.pointerType === 'pen' ? 'pen' : 'mouse';
    return this.toLogicalXY(e.clientX, e.clientY, type, e.pointerId);
  }

  /** Pointer Events 通道(鼠标 / 触控笔;触控设备上的手指触控交给 Touch 通道) */
  private bindPointer(): void {
    const c = this.canvas;
    const skipTouch = (e: PointerEvent): boolean => this.useTouchEvents && e.pointerType === 'touch';
    c.addEventListener('pointerdown', (e) => {
      if (skipTouch(e) || this.activePointerId !== null) return;
      e.preventDefault();
      this.activePointerId = e.pointerId;
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        /* 部分内核对触控指针捕获会抛异常,忽略即可 */
      }
      this.scene?.pointerDown(this.toLogical(e));
    });
    c.addEventListener('pointermove', (e) => {
      if (skipTouch(e)) return;
      if (e.pointerId !== this.activePointerId) {
        // 鼠标悬停也转发,便于桌面端预览工具位置
        if (e.pointerType === 'mouse') this.scene?.pointerMove(this.toLogical(e));
        return;
      }
      this.scene?.pointerMove(this.toLogical(e));
    });
    c.addEventListener('pointerup', (e) => {
      if (skipTouch(e) || e.pointerId !== this.activePointerId) return;
      this.activePointerId = null;
      this.scene?.pointerUp(this.toLogical(e));
    });
    c.addEventListener('pointercancel', (e) => {
      if (skipTouch(e) || e.pointerId !== this.activePointerId) return;
      this.activePointerId = null;
      this.scene?.pointerCancel?.();
    });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Touch Events 通道(触控设备优先;小游戏平台同样是触摸事件模型) */
  private bindTouch(): void {
    if (!this.useTouchEvents) return;
    const c = this.canvas;
    const opts: AddEventListenerOptions = { passive: false };
    const findActive = (e: TouchEvent): Touch | null => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.activePointerId) return e.changedTouches[i];
      }
      return null;
    };
    c.addEventListener(
      'touchstart',
      (e) => {
        if (this.activePointerId !== null) return; // 单指操作,忽略多点触控
        e.preventDefault(); // 阻止滚动 / 缩放 / 长按菜单(依赖 passive: false)
        const t = e.changedTouches[0];
        this.activePointerId = t.identifier;
        this.scene?.pointerDown(this.toLogicalXY(t.clientX, t.clientY, 'touch', t.identifier));
      },
      opts,
    );
    c.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        const t = findActive(e);
        if (t) this.scene?.pointerMove(this.toLogicalXY(t.clientX, t.clientY, 'touch', t.identifier));
      },
      opts,
    );
    c.addEventListener(
      'touchend',
      (e) => {
        e.preventDefault();
        const t = findActive(e);
        if (!t) return;
        this.activePointerId = null;
        this.scene?.pointerUp(this.toLogicalXY(t.clientX, t.clientY, 'touch', t.identifier));
      },
      opts,
    );
    c.addEventListener(
      'touchcancel',
      (e) => {
        if (!findActive(e)) return;
        this.activePointerId = null;
        this.scene?.pointerCancel?.();
      },
      opts,
    );
  }
}
