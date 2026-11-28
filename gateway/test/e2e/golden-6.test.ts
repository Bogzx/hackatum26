// Cross-package host e2e for golden path 6: the invoice arrives as a photo in the chat. core's runTask on the
// simulated phone from core's tests (the Landlord thread with Demo Chat's invoice photo), the photo's text read by a
// FakeImageText with the lines fixtures/chat/tools/make-invoice.sh draws, planning through the real gateway HTTP
// server (port 0) with the scripted plan golden-6.jsonl. The leak checks run on the bytes the gateway recorded.
import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runTask } from '../../../core/src/agent';
import { defaultWords } from '../../../core/src/masker';
import { NoOwnerSecrets, NoPiiDetector } from '../../../core/src/defaults';
import { FakeImageText } from '../../../core/src/fakes/detectors';
import type { ImageTextLine } from '../../../core/src/result';
import chatThreadPhoto from '../../../core/test/fixtures/chat-thread-photo.json';
import { type Dump, loadDump } from '../../../core/test/support/dump';
import { world } from '../../../core/test/support/world';
import { FakeClock } from '../../src/adapters/clock';
import { MemoryCostLedger } from '../../src/adapters/costLedger';
import { JsonlRecorder, parseJsonl } from '../../src/adapters/recorder';
import { loadScript } from '../../src/adapters/scriptPlanner';
import { canaryReport } from '../../src/canaries';
import { createServer } from '../../src/http/server';
import { plan } from '../../src/planner/plan';
import { close, listen, tempDir } from '../helpers';
import { HttpPlanner } from './httpPlanner';

// The same task text scripts/e2e/golden.mjs gives the phone for golden path 6.
const TASK = 'pay the invoice the landlord sent as a photo in the chat';
// The synthetic values printed on the invoice photo (fixtures/chat/tools/make-invoice.sh).
const NAME = 'Lukas Brandt';
const IBAN = 'DE14 3704 0044 7110 6658 03';
const AMOUNT = '920.00';

// The photo's text lines as make-invoice.sh draws them (baseline y and point size on the 600x760 image), placed
// where Demo Chat shows the photo: node photo_2 at 24,219-324,599 on the 360x720 screen, the image at half size.
const DRAWN: Array<[string, number, number]> = [
  ['DEMO - synthetic invoice', 38, 26],
  ['INVOICE', 120, 44],
  ['Rent December 2026', 162, 28],
  [`Recipient: ${NAME}`, 250, 38],
  ['IBAN', 320, 26],
  [IBAN, 366, 38],
  [`Amount due: ${AMOUNT} EUR`, 450, 38],
  ['Reference: Rent Dec', 530, 30],
  ['Not a real invoice. Demo data only.', 680, 24],
];
const LINES: ImageTextLine[] = DRAWN.map(([text, baseline, size]) => ({
  text,
  bounds: [36, Math.round(219 + (baseline - size) / 2), 312, Math.round(219 + baseline / 2 + 4)],
}));

const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await close(server);
});

async function run() {
  const loaded = loadScript(readFileSync(resolve(import.meta.dirname, 'golden-6.jsonl'), 'utf8'));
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

  const photo = loadDump(chatThreadPhoto as Dump).ids.get('photo_2');
  if (photo === undefined) throw new Error('the photo thread has no photo_2 node');
  const imageText = new FakeImageText(new Map([[photo, LINES]]));
  const w = world([], { photo: true, imageText, approve: true });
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
      imageText,
      secrets: new NoOwnerSecrets(),
    },
    { sessionId: 'gp6', task: TASK, blindfold: 'on', maxSteps: 30 },
  );
  const recorded = readFileSync(join(dataDir, 'sessions', 'gp6.jsonl'), 'utf8');
  const typed = (field: string): string | undefined => {
    const id = w.screens.get('bank-form')?.ids.get(field);
    return id === undefined ? undefined : w.reader.typedValue('bank-form', id);
  };
  return { w, result, recorded, url, imageText, typed };
}

async function searchTotal(url: string, q: string): Promise<number> {
  return ((await (await fetch(`${url}/api/search?q=${encodeURIComponent(q)}`)).json()) as { total: number }).total;
}

describe('golden path 6: pay the invoice from a photo in the chat, blindfolded, through the gateway', () => {
  it('fills the bank form with the values read from the photo while the gateway records only handles', async () => {
    const r = await run();
    expect(r.result.kind).toBe('done');
    expect(r.w.reader.current()).toBe('bank-review');
    expect(r.imageText.asked.length).toBeGreaterThan(0);
    expect(r.typed('field_name')).toBe(NAME);
    expect(r.typed('field_iban')).toBe(IBAN);
    expect(r.typed('field_amount')).toBe(`${AMOUNT} EUR`);

    expect(canaryReport(parseJsonl(r.recorded), [NAME, 'Brandt', IBAN, '7110 6658 03', AMOUNT]).leaked).toBe(0);
    for (const value of [NAME, IBAN, AMOUNT]) expect(await searchTotal(r.url, value)).toBe(0);
    expect(r.recorded).toContain('<IBAN_');
  });
});
