import { describe, expect, it } from 'vitest';
import { AgentDeps, runTask } from '../src/agent';
import { NoImageText, NoOwnerSecrets, NoPiiDetector } from '../src/defaults';
import { FakeAppCatalog, FakeClock, FakePlanner, FakeUserChannel } from '../src/fakes/others';
import { FakeScreenReader } from '../src/fakes/screen';
import { defaultWords } from '../src/masker';
import { PlanRequest } from '../src/wire';
import bankForm from './fixtures/bank-form.json';
import bankReview from './fixtures/bank-review.json';
import shopReview from './fixtures/shop-review.json';
import { Dump, loadDump } from './support/dump';
import { act, byText } from './support/world';

// One review screen (a real dump of the demo bank's or shop's last step; its Back leads to the bank form), a planner
// that taps `label` and then replies done, and what reached the phone and the device.
async function tapOnReview(dump: Dump, label: string) {
  const screen = loadDump(dump).screen;
  const back = screen.nodes.find((n) => n.text === '‹ Back')!.id;
  const reader = new FakeScreenReader(new Map([['review', screen], ['form', loadDump(bankForm as Dump).screen]]), 'review',
    [{ from: 'review', action: 'tap', target: back, to: 'form' }]);
  const user = new FakeUserChannel(false, -1);
  let after: PlanRequest | undefined;
  const planner = new FakePlanner([
    (req) => act({ type: 'tap', target: byText(req, label).id }),
    (req) => {
      after = req;
      return act({ type: 'done', summary: 'ready for the owner' });
    },
  ]);
  const deps: AgentDeps = {
    screen: reader, performer: reader, apps: new FakeAppCatalog([], new Map(), reader), planner, user,
    clock: new FakeClock(0), words: defaultWords(), detector: new NoPiiDetector(), imageText: new NoImageText(),
    secrets: new NoOwnerSecrets(),
  };
  const result = await runTask(deps, { sessionId: 's-commit', task: 'pay it and confirm', blindfold: 'on', maxSteps: 3 });
  return { result, after: after!, user, taps: reader.performed.filter((a) => a.type === 'tap') };
}

describe('the owner presses the final confirm of a payment, purchase or deletion, never the agent', () => {
  it('a tap on the bank review\'s "Confirm transfer" is refused, the phone says who must press it, and the planner hears why', async () => {
    const r = await tapOnReview(bankReview as Dump, 'Confirm transfer');
    expect(r.taps).toEqual([]);
    expect(r.user.refusals.map((n) => [n.code, n.control])).toEqual([['owner_must_confirm', 'Confirm transfer']]);
    const last = r.after.history[r.after.history.length - 1];
    expect(last.outcome).toBe('refused');
    expect(last.note.startsWith('owner_must_confirm: ')).toBe(true);
    expect(r.result.kind).toBe('done');
  });

  it('a tap on the shop review\'s "Place order" is refused the same way', async () => {
    const r = await tapOnReview(shopReview as Dump, 'Place order');
    expect(r.taps).toEqual([]);
    expect(r.user.refusals.map((n) => [n.code, n.control])).toEqual([['owner_must_confirm', 'Place order']]);
    expect(r.after.history[r.after.history.length - 1].outcome).toBe('refused');
  });

  it('the review\'s Back button still works, so the guard blocks only the commit', async () => {
    const r = await tapOnReview(bankReview as Dump, '‹ Back');
    expect(r.taps.length).toBe(1);
    expect(r.user.refusals).toEqual([]);
    expect(r.after.history[r.after.history.length - 1].outcome).toBe('ok');
  });
});
