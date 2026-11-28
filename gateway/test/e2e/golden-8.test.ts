// Cross-package host e2e for golden path 8: put the birthday dinner from Demo Chat's group thread into the Mate's
// stock Calendar, with title, time and place. core's runTask on the simulated Mate (core/test/support/world.ts
// calendarWorld: the Calendar screens are raw dumps from the phone, read as its UiTest reader reads them), planning
// through the real gateway HTTP server (port 0) with the scripted plan golden-8.jsonl. The leak checks run on the
// bytes the gateway recorded.
import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runTask } from '../../../core/src/agent';
import { defaultWords } from '../../../core/src/masker';
import { NoImageText, NoOwnerSecrets, NoPiiDetector } from '../../../core/src/defaults';
import type { RawNode } from '../../../core/src/result';
import { calendarWorld } from '../../../core/test/support/world';
import { FakeClock } from '../../src/adapters/clock';
import { MemoryCostLedger } from '../../src/adapters/costLedger';
import { JsonlRecorder, parseJsonl } from '../../src/adapters/recorder';
import { loadScript } from '../../src/adapters/scriptPlanner';
import { canaryReport } from '../../src/canaries';
import { createServer } from '../../src/http/server';
import { plan } from '../../src/planner/plan';
import { close, listen, tempDir } from '../helpers';
import { HttpPlanner } from './httpPlanner';

const TASK = 'put the birthday dinner from the group chat in my calendar';
// The synthetic values in Demo Chat's "Birthday (group)" message (fixtures/chat ChatStore).
const PLACE = 'Trattoria Sole, Landsberger Str. 12';
const PRIVATE = ['Lena', 'Trattoria Sole', 'Trattoria', 'Sole', 'Landsberger Str. 12', 'Landsberger'];

const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await close(server);
});

async function run() {
  const loaded = loadScript(readFileSync(resolve(import.meta.dirname, 'golden-8.jsonl'), 'utf8'));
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

  const w = calendarWorld([]);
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
    { sessionId: 'gp8', task: TASK, blindfold: 'on', maxSteps: 30 },
  );
  const recorded = readFileSync(join(dataDir, 'sessions', 'gp8.jsonl'), 'utf8');
  const typed = (state: string, hint: string): string =>
    w.reader.typedValue(state, w.screens.get(state)!.screen.nodes.find((n: RawNode) => n.hint === hint)!.id);
  return { w, result, recorded, typed };
}

describe('golden path 8: the birthday dinner from the group chat into the Mate\'s stock Calendar, through the gateway', () => {
  it('saves title, tomorrow 19:30 picked on the wheels, and the real place, while the gateway records only handles', async () => {
    const r = await run();
    expect(r.result.kind).toBe('done');
    // Saved: the check mark is reached only through the picked day (29, the day after the phone's 28) and hour (7 PM).
    expect(r.w.reader.current()).toBe('cal-month');
    expect(r.w.screens.get('cal-form-set')!.screen.nodes.map((n) => n.text)).toContain('November 29 7:30\u202fPM');
    expect(r.typed('cal-form', 'Title')).toBe('Birthday dinner');
    // The place goes into the location search box, an address field: typed by the sink policy, nobody asked.
    expect(r.typed('cal-location', 'Enter location')).toBe(PLACE);
    expect(r.w.user.approvals).toEqual([]);
    expect(r.w.user.refusals).toEqual([]);

    expect(canaryReport(parseJsonl(r.recorded), PRIVATE).leaked).toBe(0);
    // The time stays readable, so the planner can set it.
    expect(r.recorded).toContain('tomorrow 19:30');
  });
});
