// Cross-package host e2e for golden path 9: check the owner in at the hotel with the details House Rules read from
// a photo of their ID. core's runTask on the simulated phone from core's tests (Demo Check-in cut from the emulator),
// the owner's saved details as the phone's photo import keeps them (core/test/photofields.test.ts reads the same
// specimens), planning through the real gateway HTTP server (port 0) with the scripted plan golden-9.jsonl.
// The leak checks run on the bytes the gateway recorded.
import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runTask } from '../../../core/src/agent';
import { NoImageText, NoPiiDetector } from '../../../core/src/defaults';
import { FakeOwnerSecrets } from '../../../core/src/fakes/detectors';
import { defaultWords } from '../../../core/src/masker';
import type { OwnerSecret } from '../../../core/src/result';
import { checkinWorld } from '../../../core/test/support/checkin';
import { FakeClock } from '../../src/adapters/clock';
import { MemoryCostLedger } from '../../src/adapters/costLedger';
import { JsonlRecorder, parseJsonl } from '../../src/adapters/recorder';
import { loadScript } from '../../src/adapters/scriptPlanner';
import { canaryReport } from '../../src/canaries';
import { createServer } from '../../src/http/server';
import { plan } from '../../src/planner/plan';
import { close, listen, tempDir } from '../helpers';
import { HttpPlanner } from './httpPlanner';

const TASK = 'check me in at the hotel with my ID details';
const detail = (label: string, value: string): OwnerSecret => ({ kind: 'detail', label, value });
// The synthetic specimen ID card (fixtures/checkin/specimens), every field the photo import reads from it.
const ID_CARD = [
  detail('Surname', 'VOSSBERG'),
  detail('Given names', 'LIANA MAREN'),
  detail('Date of birth', '12.03.1994'),
  detail('Nationality', 'UTOPIAN'),
  detail('Document number', 'L7X4K2P9R'),
  detail('Date of expiry', '30.08.2031'),
  detail('Address', 'Kastanienweg 14, 80331 Musterstadt'),
];

const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await close(server);
});

async function run(secrets: OwnerSecret[], approve: boolean) {
  const loaded = loadScript(readFileSync(resolve(import.meta.dirname, 'golden-9.jsonl'), 'utf8'));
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

  const w = checkinWorld([], { approve });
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
      secrets: new FakeOwnerSecrets(secrets),
    },
    { sessionId: 'gp9', task: TASK, blindfold: 'on', maxSteps: 30 },
  );
  const recorded = readFileSync(join(dataDir, 'sessions', 'gp9.jsonl'), 'utf8');
  // What the review screen prints now, line by element id.
  const screen = await w.reader.observe();
  const ids = w.screens.get('checkin-review')!.ids;
  const review = (element: string): string =>
    screen.kind === 'ok' ? screen.nodes.find((n) => n.id === ids.get(element))!.text : '';
  return { w, result, recorded, url, review };
}

async function searchTotal(url: string, q: string): Promise<number> {
  return ((await (await fetch(`${url}/api/search?q=${encodeURIComponent(q)}`)).json()) as { total: number }).total;
}

describe('golden path 9: check in at the hotel with the details read from an ID photo, through the gateway', () => {
  it('fills the check-in with the real details and stops at the review, while the gateway records only handles', async () => {
    const r = await run(ID_CARD, true);
    expect(r.result.kind).toBe('done');
    expect(r.w.reader.current()).toBe('checkin-review');
    expect(['review_name', 'review_birth', 'review_nationality', 'review_document', 'review_address'].map(r.review))
      .toEqual(['LIANA MAREN VOSSBERG', '12.03.1994', 'UTOPIAN', 'L7X4K2P9R', 'Kastanienweg 14, 80331 Musterstadt']);

    const values = ID_CARD.map((d) => d.value);
    expect(canaryReport(parseJsonl(r.recorded), [...values, 'LIANA', 'MAREN', '80331']).leaked).toBe(0);
    for (const value of values) expect(await searchTotal(r.url, value)).toBe(0);
    // The cloud is offered the details by label only.
    expect(r.recorded).toContain('Document number');
    expect(r.recorded).toContain('<DETAIL_');
  });

  it('asks the owner before each detail goes into the check-in, and types none the owner refuses', async () => {
    const asked = await run(ID_CARD, true);
    // The first app a detail goes to asks for it; a field whose kind the phone cannot tell, or whose label differs
    // from the detail's, asks too.
    expect(asked.w.user.approvals.map((a) => [a.reason, a.fieldKind])).toEqual([
      ['first_app', 'name'],
      ['free_field', 'unknown'],
      ['first_app', 'date'],
      ['free_field', 'unknown'],
      ['free_field', 'unknown'],
      ['free_field', 'address'],
    ]);

    const refused = await run(ID_CARD, false);
    expect(['review_name', 'review_birth', 'review_nationality', 'review_document', 'review_address'].map(refused.review))
      .toEqual(['', '', '', '', '']);
    expect(refused.result.history.filter((h) => h.outcome === 'refused')).toHaveLength(6);
    expect(canaryReport(parseJsonl(refused.recorded), ID_CARD.map((d) => d.value)).leaked).toBe(0);
  });
});
