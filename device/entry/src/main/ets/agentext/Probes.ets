import { AccessibilityElement, AccessibilityExtensionContext, GesturePath, GesturePoint, Rect } from '@kit.AccessibilityKit';
import { http } from '@kit.NetworkKit';
import { wantAgent, WantAgent, Want } from '@kit.AbilityKit';
import { contextMethods, tryContextStartAbility, tryNapi } from './Dyn';

// Phase-0 platform probes. Each returns one line of text for the report.

export interface ProbeCommand {
  probe: string;
  arg: string;
  arg2: string;
  delay: string;
}

class ProbeNode {
  depth: number = 0;
  type: string = '';
  key: string = '';
  text: string = '';
  hint: string = '';
  rect: string = '';
  flags: string = '';
}

class SetTextArgs {
  setText: string = '';
}

async function s(p: Promise<string>): Promise<string> {
  try {
    return (await p) ?? '';
  } catch (e) {
    return '';
  }
}

async function b(p: Promise<boolean>): Promise<boolean> {
  try {
    return (await p) === true;
  } catch (e) {
    return false;
  }
}

async function kids(el: AccessibilityElement): Promise<AccessibilityElement[]> {
  try {
    return (await el.attributeValue('children')) ?? [];
  } catch (e) {
    return [];
  }
}

async function rectOf(el: AccessibilityElement): Promise<Rect | undefined> {
  try {
    return await el.attributeValue('rect');
  } catch (e) {
    return undefined;
  }
}

async function describe(el: AccessibilityElement, depth: number): Promise<ProbeNode> {
  const n = new ProbeNode();
  n.depth = depth;
  n.type = await s(el.attributeValue('componentType'));
  n.key = await s(el.attributeValue('inspectorKey'));
  n.text = await s(el.attributeValue('text'));
  n.hint = await s(el.attributeValue('hintText'));
  const r = await rectOf(el);
  n.rect = r ? `${r.left},${r.top},${r.width}x${r.height}` : '';
  const f: string[] = [];
  if (await b(el.attributeValue('clickable'))) {
    f.push('click');
  }
  if (await b(el.attributeValue('editable'))) {
    f.push('edit');
  }
  if (await b(el.attributeValue('scrollable'))) {
    f.push('scroll');
  }
  if (await b(el.attributeValue('longClickable'))) {
    f.push('long');
  }
  n.flags = f.join('|');
  return n;
}

export async function walk(root: AccessibilityElement, out: ProbeNode[], depth: number): Promise<void> {
  out.push(await describe(root, depth));
  const cs = await kids(root);
  for (const c of cs) {
    await walk(c, out, depth + 1);
  }
}

async function findByKey(el: AccessibilityElement, key: string): Promise<AccessibilityElement | undefined> {
  if ((await s(el.attributeValue('inspectorKey'))) === key) {
    return el;
  }
  for (const c of await kids(el)) {
    const hit = await findByKey(c, key);
    if (hit) {
      return hit;
    }
  }
  return undefined;
}

async function findScrollable(el: AccessibilityElement): Promise<AccessibilityElement | undefined> {
  if ((await b(el.attributeValue('scrollable'))) && !(await b(el.attributeValue('editable')))) {
    return el;
  }
  for (const c of await kids(el)) {
    const hit = await findScrollable(c);
    if (hit) {
      return hit;
    }
  }
  return undefined;
}

async function collect(el: AccessibilityElement, out: AccessibilityElement[]): Promise<void> {
  out.push(el);
  for (const c of await kids(el)) {
    await collect(c, out);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function nodeLine(n: ProbeNode): string {
  return `${n.depth}:${n.type}#${n.key} t=${JSON.stringify(n.text)} h=${JSON.stringify(n.hint)} r=${n.rect} f=${n.flags}`;
}

function gesture(points: GesturePoint[], ms: number): GesturePath {
  const p = new GesturePath(ms);
  p.points = points;
  return p;
}

export async function runProbe(ctx: AccessibilityExtensionContext, cmd: ProbeCommand): Promise<string> {
  const t0 = Date.now();
  const root = await ctx.getWindowRootElement();
  const bundle = await s(root.attributeValue('bundleName'));
  switch (cmd.probe) {
    case 'tree': {
      const nodes: ProbeNode[] = [];
      await walk(root, nodes, 0);
      const ms = Date.now() - t0;
      const lines = nodes.map((n: ProbeNode) => nodeLine(n));
      return `bundle=${bundle} nodes=${nodes.length} ms=${ms}\n` + lines.join('\n');
    }
    case 'settext': {
      const el = await findByKey(root, cmd.arg);
      if (!el) {
        return `not_found key=${cmd.arg} in ${bundle}`;
      }
      const a = new SetTextArgs();
      a.setText = cmd.arg2;
      await el.performAction('setText', a);
      const after = await s(el.attributeValue('text'));
      return `ok bundle=${bundle} after=${JSON.stringify(after)}`;
    }
    case 'click':
    case 'longClick': {
      const el = await findByKey(root, cmd.arg);
      if (!el) {
        return `not_found key=${cmd.arg} in ${bundle}`;
      }
      await el.performAction(cmd.probe);
      return `ok ${cmd.probe} bundle=${bundle}`;
    }
    case 'act': {
      const el = await findByKey(root, cmd.arg);
      if (!el) {
        return `not_found key=${cmd.arg} in ${bundle}`;
      }
      await el.performAction(cmd.arg2);
      return `ok ${cmd.arg2} bundle=${bundle} actions=${(await el.actionNames()).join('|')}`;
    }
    case 'open_launcher': {
      await root.performAction('home');
      await sleep(900);
      const home = await ctx.getWindowRootElement();
      const nodes: AccessibilityElement[] = [];
      await collect(home, nodes);
      for (const n of nodes) {
        const k = await s(n.attributeValue('inspectorKey'));
        if (k.startsWith('AppIconCommonView_' + cmd.arg + '.')) {
          const r = await rectOf(n);
          if (!r) {
            return `no rect for ${k}`;
          }
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          ctx.injectGestureSync(gesture([new GesturePoint(cx, cy)], 100));
          await sleep(1000);
          const now = await ctx.getWindowRootElement();
          return `ok tapped ${k} at ${cx},${cy}; front=${await s(now.attributeValue('bundleName'))} after ${Date.now() - t0} ms`;
        }
      }
      return `not_found ${cmd.arg} among ${nodes.length} launcher nodes of ${await s(home.attributeValue('bundleName'))}`;
    }
    case 'scroll': {
      const el = await findScrollable(root);
      if (!el) {
        return `no scrollable node in ${bundle}`;
      }
      await el.performAction(cmd.arg === 'back' ? 'scrollBackward' : 'scrollForward');
      return `ok scroll ${cmd.arg} type=${await s(el.attributeValue('componentType'))}`;
    }
    case 'back':
    case 'home':
    case 'recentTask':
    case 'notificationCenter': {
      await root.performAction(cmd.probe);
      return `ok ${cmd.probe} from ${bundle}`;
    }
    case 'tapxy':
    case 'longxy': {
      const xy = cmd.arg.split(',');
      const pt = new GesturePoint(Number(xy[0]), Number(xy[1]));
      ctx.injectGestureSync(gesture([pt], cmd.probe === 'tapxy' ? 100 : 1200));
      return `ok ${cmd.probe} ${cmd.arg}`;
    }
    case 'swipe': {
      const v = cmd.arg.split(',');
      const pts = [new GesturePoint(Number(v[0]), Number(v[1])), new GesturePoint(Number(v[2]), Number(v[3]))];
      ctx.injectGestureSync(gesture(pts, 400));
      return `ok swipe ${cmd.arg}`;
    }
    case 'find': {
      const hits = await root.findElement('content', cmd.arg);
      const lines: string[] = [];
      for (const h of hits) {
        lines.push(nodeLine(await describe(h, 0)));
      }
      return `find ${JSON.stringify(cmd.arg)} in ${bundle}: ${hits.length}\n` + lines.join('\n');
    }
    case 'ctx':
      return contextMethods(ctx);
    case 'open_ctx':
      return tryContextStartAbility(ctx, cmd.arg, cmd.arg2);
    case 'open_wantagent': {
      const w: Want = { bundleName: cmd.arg, abilityName: cmd.arg2 };
      const info: wantAgent.WantAgentInfo = {
        wants: [w],
        actionType: wantAgent.OperationType.START_ABILITY,
        requestCode: 1,
        actionFlags: [wantAgent.WantAgentFlags.UPDATE_PRESENT_FLAG]
      };
      const agent: WantAgent = await wantAgent.getWantAgent(info);
      const trig: wantAgent.TriggerInfo = { code: 0 };
      return new Promise<string>((resolve) => {
        wantAgent.trigger(agent, trig, (err, data) => {
          resolve(err && err.code ? `err ${JSON.stringify(err)}` : `ok triggered ${JSON.stringify(data)}`);
        });
      });
    }
    case 'napi': {
      return tryNapi(cmd.arg, cmd.arg2, [100]);
    }
    case 'http': {
      const req = http.createHttp();
      try {
        const opts: http.HttpRequestOptions = {
          method: http.RequestMethod.GET, connectTimeout: 5000, readTimeout: 5000
        };
        const res = await req.request(cmd.arg, opts);
        const body = typeof res.result === 'string' ? (res.result as string) : JSON.stringify(res.result);
        return `ok code=${res.responseCode} ms=${Date.now() - t0} body=${JSON.stringify(body.slice(0, 120))}`;
      } finally {
        req.destroy();
      }
    }
    default:
      return `unknown probe ${cmd.probe}`;
  }
}
