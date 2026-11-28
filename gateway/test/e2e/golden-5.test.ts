// Golden path 5 across both packages: core's runTask on a simulated phone built from dumps of Demo Chat and Demo
// Shop (test/e2e/fixtures, cut from the emulator), planning through the real gateway with the scripted planner
// (golden-5.jsonl). Jonas asks in the chat for groceries delivered to him; the agent fills the shop's cart and
// delivery form with his real name, phone and address and stops at the review screen. The gateway records only
// handles.
import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runTask } from '../../../core/src/agent';
import { defaultWords } from '../../../core/src/masker';
import { NoImageText, NoOwnerSecrets, NoPiiDetector } from '../../../core/src/defaults';
import { FakeAppCatalog, FakeClock, FakeUserChannel } from '../../../core/src/fakes/others';
import { FakeScreenReader, type FakeEcho, type FakeTransition } from '../../../core/src/fakes/screen';
import type { RawScreen } from '../../../core/src/result';
import { loadDump, type Dump, type LoadedScreen } from '../../../core/test/support/dump';
import { FakeClock as GatewayClock } from '../../src/adapters/clock';
import { MemoryCostLedger } from '../../src/adapters/costLedger';
import { JsonlRecorder, parseJsonl } from '../../src/adapters/recorder';
import { loadScript } from '../../src/adapters/scriptPlanner';
import { canaryReport } from '../../src/canaries';
import { createServer } from '../../src/http/server';
import { plan } from '../../src/planner/plan';
import { close, listen, tempDir } from '../helpers';
import { HttpPlanner } from './httpPlanner';

const CHAT = 'org.blindfold.fixture.chat';
const SHOP = 'org.blindfold.fixture.shop';
const TASK = 'order the groceries Jonas asked for in the chat, delivered to him';
// Jonas's synthetic delivery details, as his chat message gives them.
const NAME = 'Jonas Weber';
const PHONE = '+49 151 2345 6789';
const STREET = 'Lindenstraße 12';
const CITY = '80331 München';

const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await close(server);
});

function screen(name: string): LoadedScreen {
  return loadDump(JSON.parse(readFileSync(resolve(import.meta.dirname, 'fixtures', `${name}.json`), 'utf8')) as Dump);
}

// The shop's round + buttons show only a glyph; the phone's reader takes their accessibilityText ("Add one Milk",
// fixtures/shop Index.ets), which `oniro-app dump layout` does not print.
function withAddLabels(loaded: LoadedScreen): LoadedScreen {
  const nodes = loaded.screen.nodes.map((n) => ({ ...n }));
  for (const item of ['Milk', 'Bread', 'Eggs', 'Cheese', 'Butter', 'Coffee']) {
    const id = loaded.ids.get(`add_${item.toLowerCase()}`);
    if (id !== undefined) nodes[id].text = `Add one ${item}`;
  }
  return { screen: { ...loaded.screen, nodes }, ids: loaded.ids };
}

interface ShopPhone {
  reader: FakeScreenReader;
  user: FakeUserChannel;
  screens: Map<string, LoadedScreen>;
}

function shopPhone(): ShopPhone {
  const screens = new Map<string, LoadedScreen>([
    ['chat-list', screen('chat-list')],
    ['chat-thread-jonas', screen('chat-thread-jonas')],
    ['shop-catalog', withAddLabels(screen('shop-catalog'))],
    // The filled catalog shows the final counts (2, 1, 3); each + tap is counted from the actions performed.
    ['shop-catalog-filled', withAddLabels(screen('shop-catalog-filled'))],
    ['shop-delivery', screen('shop-delivery')],
    ['shop-review', screen('shop-review')],
  ]);
  const id = (s: string, e: string): number => screens.get(s)!.ids.get(e)!;
  // A tap lands on the clickable element whichever of its descendants the planner names.
  const tap = (from: string, element: string, to: string): FakeTransition[] => {
    const nodes = screens.get(from)!.screen.nodes;
    const target = id(from, element);
    const inside = (n: number): boolean => n === target || (n >= 0 && inside(nodes[n].parent));
    return nodes.filter((n) => inside(n.id)).map((n) => ({ from, action: 'tap', target: n.id, to }));
  };
  const adds = ['milk', 'bread', 'eggs', 'cheese', 'butter', 'coffee'];
  const transitions: FakeTransition[] = [
    ...tap('chat-list', 'conversation_jonas', 'chat-thread-jonas'),
    ...tap('chat-thread-jonas', 'back_button', 'chat-list'),
    ...adds.flatMap((a) => tap('shop-catalog', `add_${a}`, 'shop-catalog-filled')),
    ...adds.flatMap((a) => tap('shop-catalog-filled', `add_${a}`, 'shop-catalog-filled')),
    ...tap('shop-catalog-filled', 'continue_button', 'shop-delivery'),
    ...tap('shop-delivery', 'review_order_button', 'shop-review'),
    ...tap('shop-delivery', 'delivery_back', 'shop-catalog-filled'),
    ...tap('shop-review', 'review_back', 'shop-delivery'),
  ];
  for (const s of screens.keys()) transitions.push({ from: s, action: 'home', target: -1, to: 'launcher' });
  // The review screen prints what was typed into the delivery form, as the shop does.
  const echo = (review: string, field: string): FakeEcho => ({
    state: 'shop-review',
    node: id('shop-review', review),
    from: 'shop-delivery',
    source: id('shop-delivery', field),
    render: (typed) => typed.trim(),
  });
  const raw = new Map<string, RawScreen>([['launcher', { kind: 'ok', app: 'com.ohos.launcher', nodes: [] }]]);
  for (const [k, v] of screens) raw.set(k, v.screen);
  const reader = new FakeScreenReader(raw, 'launcher', transitions, [echo('review_name', 'field_name'), echo('review_phone', 'field_phone')]);
  // Every field of the delivery form has its kind (name, phone, address), so nothing needs the owner: this user
  // approves nothing.
  return { reader, user: new FakeUserChannel([], false, -1), screens };
}

async function runGolden5(sessionId: string) {
  const loaded = loadScript(readFileSync(resolve(import.meta.dirname, 'golden-5.jsonl'), 'utf8'));
  if (loaded.kind !== 'ok') throw new Error(loaded.message);
  const dataDir = await tempDir();
  const clock = new GatewayClock();
  const recorder = new JsonlRecorder(join(dataDir, 'sessions'), clock);
  const server = createServer({
    plan: (body) => plan({ planner: { kind: 'script', script: loaded.script }, recorder }, body),
    recorder,
    ledger: new MemoryCostLedger(0),
    clock,
    info: { planner: 'script', model: 'none', promptVersion: 'none' },
    publicDir: resolve(import.meta.dirname, '..', '..', 'public'),
    log: () => undefined,
  });
  servers.push(server);
  const url = await listen(server);
  const phone = shopPhone();
  const apps = new FakeAppCatalog(
    [{ app: CHAT, label: 'Chat' }, { app: SHOP, label: 'Shop' }],
    new Map([[CHAT, 'chat-list'], [SHOP, 'shop-catalog']]),
    phone.reader,
  );
  const result = await runTask(
    {
      screen: phone.reader,
      performer: phone.reader,
      apps,
      planner: new HttpPlanner(url),
      user: phone.user,
      clock: new FakeClock(Date.UTC(2026, 10, 28, 5, 0, 0)),
      words: defaultWords(),
      detector: new NoPiiDetector(),
      imageText: new NoImageText(),
      secrets: new NoOwnerSecrets(),
    },
    { sessionId, task: TASK, blindfold: 'on', maxSteps: 30 },
  );
  const recorded = readFileSync(join(dataDir, 'sessions', `${sessionId}.jsonl`), 'utf8');
  return { phone, result, recorded, url };
}

describe('golden path 5: order from the chat in the shop, blindfolded, through the gateway', () => {
  it('fills the cart and the delivery form with the real details while the gateway records only handles', async () => {
    const { phone, result, recorded, url } = await runGolden5('gp5');
    expect(result.kind).toBe('done');
    expect(phone.reader.current()).toBe('shop-review');
    expect(phone.user.approvals).toEqual([]);

    const added = (item: string): number => {
      const ids = new Set(
        ['shop-catalog', 'shop-catalog-filled'].map((s) => phone.screens.get(s)!.ids.get(`add_${item}`)),
      );
      return phone.reader.performed.filter((a) => a.type === 'tap' && ids.has(a.target)).length;
    };
    expect({ milk: added('milk'), bread: added('bread'), eggs: added('eggs'), cheese: added('cheese') }).toEqual({
      milk: 2, bread: 1, eggs: 3, cheese: 0,
    });

    const typed = (field: string): string =>
      phone.reader.typedValue('shop-delivery', phone.screens.get('shop-delivery')!.ids.get(field)!);
    expect({ name: typed('field_name'), phone: typed('field_phone'), street: typed('field_street'), city: typed('field_city') })
      .toEqual({ name: NAME, phone: PHONE, street: STREET, city: CITY });

    expect(canaryReport(parseJsonl(recorded), [NAME, PHONE, STREET, CITY]).leaked).toBe(0);
    const search = (await (await fetch(`${url}/api/search?q=${encodeURIComponent('Weber')}`)).json()) as { total: number };
    expect(search.total).toBe(0);
  });
});
