/**
 * 引擎冒烟测试(Node 环境,Canvas 桩):
 * 验证清洗/整理两套引擎的核心规则,不依赖浏览器
 */
import kitchen from '../src/data/levels/kitchen-stove.json';
import desk from '../src/data/levels/messy-desk.json';
import { CleaningEngine } from '../src/engines/cleaning/CleaningEngine';
import { OrganizingEngine } from '../src/engines/organizing/OrganizingEngine';

/* ---------- Canvas 桩:绘制全部空操作,像素采样仅游戏区(y 120~1075)不透明 ---------- */
function makeCtx(canvas: any): any {
  const noop = (): void => {};
  return {
    canvas,
    globalCompositeOperation: 'source-over',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '',
    textAlign: 'left',
    textBaseline: 'top',
    globalAlpha: 1,
    lineDashOffset: 0,
    save: noop,
    restore: noop,
    scale: noop,
    setTransform: noop,
    translate: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    clearRect: noop,
    strokeRect: noop,
    setLineDash: noop,
    measureText: () => ({ width: 10 }),
    strokeText: noop,
    fillText: noop,
    drawImage: noop,
    getImageData: (_x: number, _y: number, w: number, h: number) => {
      const data = new Uint8ClampedArray(w * h * 4);
      for (let py = 120; py <= 1075 && py < h; py++) {
        for (let px = 0; px < w; px++) data[(py * w + px) * 4 + 3] = 255;
      }
      return { data };
    },
  };
}

(globalThis as any).document = {
  createElement: () => {
    const canvas: any = { width: 0, height: 0 };
    const ctx = makeCtx(canvas);
    canvas.getContext = () => ctx;
    return canvas;
  },
};

let failed = 0;
function assert(cond: boolean, msg: string): void {
  if (cond) console.log('PASS:', msg);
  else {
    failed++;
    console.error('FAIL:', msg);
  }
}

/* ================= 清洗引擎 ================= */
{
  const events: string[] = [];
  const engine = new CleaningEngine(kitchen as any, {
    onWrongTool: () => events.push('wrong-tool'),
    onNeedSpray: () => events.push('need-spray'),
    onForbidden: () => events.push('forbidden'),
    onLayerDone: (name, all) => events.push(`done:${name}${all ? ':all' : ''}`),
  });

  assert(engine.layers.length === 3, '清洗:三层污渍加载');
  assert(engine.scrub('sponge', 300, 300, 50) === 'wrong-tool', '清洗:工具克制(百洁布刷焦垢被拒)');
  assert(
    engine.scrub('steelwool', 490, 600, 42) === 'forbidden' && engine.mistakes === 1,
    '清洗:钢丝球碰不粘锅报错并计失误',
  );

  const inForbidden = (x: number, y: number): boolean =>
    kitchen.forbidden.some((z) => Math.hypot(x - z.x, y - z.y) < z.r);
  /** 用指定工具扫刷全游戏区,返回最终结果(spray=true 时先喷后刷,符合油污玩法) */
  const sweep = (tool: string, r: number, spray = false): string => {
    for (let y = 130; y <= 1070; y += r) {
      for (let x = 20; x <= 700; x += r) {
        if (tool === 'steelwool' && inForbidden(x, y)) continue;
        if (spray) engine.spray(x, y, 95);
        const res = engine.scrub(tool, x, y, r);
        if (res === 'layer-done' || res === 'all-done') return res;
      }
    }
    return 'ok';
  };

  assert(sweep('steelwool', 42) === 'layer-done', '清洗:焦垢层 90% 自动吸附完成');
  assert(engine.layers[0].clearedStain === engine.layers[0].totalStain, '清洗:自动补全后整层计满');
  assert(engine.scrub('sponge', 300, 300, 58) === 'need-spray', '清洗:油污未喷洒时无法擦除');
  engine.spray(300, 300, 95);
  assert(engine.scrub('sponge', 300, 300, 58) === 'ok', '清洗:喷洒后百洁布可擦油污');
  assert(sweep('sponge', 58, true) === 'layer-done', '清洗:油污层完成');
  assert(sweep('cloth', 64) === 'all-done', '清洗:水痕层完成,关卡通关');
  assert(engine.done && engine.progress === 1, '清洗:引擎标记完成且进度 100%');
  assert(events.join(',') === 'wrong-tool,forbidden,done:焦垢,need-spray,done:油污,done:水痕:all', '清洗:事件序列正确');
  console.log(`  (info) mistakes=${engine.mistakes} progress=${engine.progress}`);
}

/* ================= 整理引擎 ================= */
{
  const events: string[] = [];
  const engine = new OrganizingEngine(desk as any, {
    onPlaced: (i) => events.push(`placed:${i.cfg.id}`),
    onTrashed: (i) => events.push(`trashed:${i.cfg.id}`),
    onRejected: (i) => events.push(`rejected:${i.cfg.id}`),
    onAction: (i) => events.push(`action:${i.cfg.id}`),
    onComplete: () => events.push('complete'),
  });
  const item = (id: string) => engine.items.find((i) => i.cfg.id === id)!;
  const drag = (id: string, x: number, y: number): void => {
    const it = item(id);
    engine.pointerDown(it.x, it.y);
    engine.pointerMove(x, y);
    engine.pointerUp(x, y);
    engine.update(0.4); // 消化可能的回弹动画
  };

  // 1. 点击数据线 → 理线变形
  assert(engine.pointerDown(430, 650) === true, '整理:命中数据线');
  engine.pointerUp(430, 650);
  assert(item('cable').state === 'wrapped' && item('cable').w === 95, '整理:点击数据线完成理线变形');

  // 2. 类别不符投放被拒
  drag('bookA', 577, 622);
  assert(engine.mistakes === 1 && item('bookA').placed === null, '整理:类别不符被拒绝并计失误');

  // 3. 理线后的数据线吸附进理线区
  drag('cable', 577, 622);
  assert(item('cable').placed?.slotId === 'cablezone', '整理:数据线吸附进理线区');

  // 4. 垃圾入桶 / 非垃圾入桶被拒
  drag('takeout', 635, 1145);
  assert(item('takeout').trashed, '整理:外卖盒断舍离入桶');
  drag('pen', 635, 1145);
  assert(!item('pen').trashed && item('pen').placed === null, '整理:非垃圾入桶被拒绝回弹');

  // 5. 其余物品归位
  drag('bookA', 210, 260);
  drag('bookB', 210, 303);
  drag('pen', 152, 622);
  drag('earphone', 370, 885);
  drag('cola', 635, 1145);
  drag('paper', 635, 1145);
  assert(item('bookA').placed?.spotIdx === 0 && item('bookB').placed?.spotIdx === 1, '整理:书架双槽位依次占用');
  assert(engine.done, '整理:全部归位后关卡完成');
  assert(events.includes('complete'), '整理:触发 onComplete');
  console.log(`  (info) mistakes=${engine.mistakes} progress=${engine.progress}`);
  console.log('  (info) events:', events.join(','));
}

console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`);
process.exitCode = failed === 0 ? 0 : 1;
