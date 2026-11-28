// Cross-package host e2e for golden path 7: save the plumber from Anna's chat message as a contact in the stock
// Contacts app. core's runTask on the simulated phone from core's tests (Demo Chat and Contacts screens cut from
// the emulator), planning through the real gateway HTTP server (port 0) with the scripted plan golden-7.jsonl.
// The leak checks run on the bytes the gateway recorded.
import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runTask } from '../../../core/src/agent';
import { defaultWords } from '../../../core/src/masker';
import { NoImageText, NoOwnerSecrets, NoPiiDetector } from '../../../core/src/defaults';
import type { RawNode } from '../../../core/src/result';
import { contactsWorld } from '../../../core/test/support/world';
import { FakeClock } from '../../src/adapters/clock';
import { MemoryCostLedger } from '../../src/adapters/costLedger';
import { JsonlRecorder, parseJsonl } from '../../src/adapters/recorder';
import { loadScript } from '../../src/adapters/scriptPlanner';
import { canaryReport } from '../../src/canaries';
import { createServer } from '../../src/http/server';
import { plan } from '../../src/planner/plan';
import { close, listen, tempDir } from '../helpers';
import { HttpPlanner } from './httpPlanner';

const TASK = 'save the plumber Anna recommended in the chat as a contact';
// The synthetic values in Demo Chat's message from Anna (fixtures/chat ChatStore).
const NAME = 'Marek Zielinski';
const PHONE = '+49 171 3920017';

const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await close(server);
});

async function run() {
  const loaded = loadScript(readFileSync(resolve(import.meta.dirname, 'golden-7.jsonl'), 'utf8'));
  if (loaded.kind !== 'ok') throw new Error(loaded.message);
  const dataDir = await tempDir();
  const clock = new FakeClock();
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

  const w = contactsWorld([]);
  const result = await runTask(
    {
      screen: w.reader,
      performer: w.reader,
      apps: w.apps,
      planner: new HttpPlanner(url),
      user: w.user,
      clock: w.clock,
      words: defaultWords(),
      detector: new NoPiiDetector(),
      imageText: new NoImageText(),
      secrets: new NoOwnerSecrets(),
    },
    { sessionId: 'gp7', task: TASK, blindfold: 'on', maxSteps: 30 },
  );
  const recorded = readFileSync(join(dataDir, 'sessions', 'gp7.jsonl'), 'utf8');
  const form = w.screens.get('contacts-form-filled')!.screen.nodes;
  const field = (pred: (n: RawNode) => boolean): string => w.reader.typedValue('contacts-form-filled', form.find(pred)!.id);
  return {
    w,
    result,
    recorded,
    url,
    name: field((n) => n.role === 'TextInput' && n.hint === 'Name'),
    phone: field((n) => n.role === 'TextInput' && n.hint === 'Phone number'),
  };
}

async function searchTotal(url: string, q: string): Promise<number> {
  return ((await (await fetch(`${url}/api/search?q=${encodeURIComponent(q)}`)).json()) as { total: number }).total;
}

describe('golden path 7: save a contact from the chat in stock Contacts, blindfolded, through the gateway', () => {
  it('saves the real name and number without asking while the gateway records only handles', async () => {
    const r = await run();
    expect(r.result.kind).toBe('done');
    expect(r.w.reader.current()).toBe('contacts-saved');
    expect(r.name).toBe(NAME);
    expect(r.phone).toBe(PHONE);
    // Name and phone fields take these values by the sink policy alone: the owner is never asked.
    expect(r.w.user.approvals).toEqual([]);

    expect(canaryReport(parseJsonl(r.recorded), [NAME, 'Zielinski', 'Marek', PHONE, '3920017']).leaked).toBe(0);
    for (const value of [NAME, PHONE]) expect(await searchTotal(r.url, value)).toBe(0);
    expect(r.recorded).toContain('<PHONE_');
  });

  it('tells the phone at the end which placeholder the cloud saw for each value it kept, and the cloud never sees the list', async () => {
    const r = await run();
    const finished = r.w.user.events.filter((e) => e.stage === 'finished');
    expect(finished).toHaveLength(1);
    const hidden = finished[0].hidden ?? [];
    const kept = (value: string) => hidden.filter((h) => h.value === value).map((h) => [h.type, h.originApp]);
    expect(kept(NAME)).toEqual([['NAME', 'org.blindfold.fixture.chat']]);
    expect(kept(PHONE)).toEqual([['PHONE', 'org.blindfold.fixture.chat']]);
    // Each placeholder in the list is one the cloud was sent; no real value reached the recordings (values under 5
    // characters, such as a lone "7", match the recorded JSON anywhere, so they can't be told apart there).
    for (const h of hidden) expect(r.recorded).toContain(h.handle);
    const values = hidden.map((h) => h.value).filter((v) => v.length >= 5);
    expect(values.length).toBeGreaterThan(10);
    expect(canaryReport(parseJsonl(r.recorded), values).leaked).toBe(0);
  });
});
