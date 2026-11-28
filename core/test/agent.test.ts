import { describe, expect, it } from 'vitest';
import { AgentDeps, MAX_THOUGHT_NOTE, runTask } from '../src/agent';
import { NoImageText, NoOwnerSecrets, NoPiiDetector } from '../src/defaults';
import { FakeAppCatalog, FakeClock, FakePlanner, FakeUserChannel } from '../src/fakes/others';
import { FakeScreenReader } from '../src/fakes/screen';
import { defaultWords } from '../src/masker';
import { displayLabel } from '../src/fieldkind';
import { RawScreen } from '../src/result';
import { PlanRequest } from '../src/wire';
import chatList from './fixtures/chat-list.json';
import filesDialog from './fixtures/files-notification-dialog.json';
import mateAppInfo from './fixtures/mate/settings-app-info-own.json';
import mateLocationSearch from './fixtures/mate/calendar-location-search.json';
import mateSettingsScrolled from './fixtures/mate/settings-main-scrolled.json';
import { Dump, loadDump } from './support/dump';
import { fromUitest, loadLookup } from './support/lookup';
import { act, BANK, byHint, byText, CHAT, clickableAncestor, err, invoiceHandles, world } from './support/world';

const done = () => act({ type: 'done', summary: 'ok' });

describe('runTask stops for the right reason', () => {
  it('finishes when the planner says done', async () => {
    const w = world([() => act({ type: 'open_app', app: CHAT }), done]);
    const r = await w.run('open the chat');
    expect(r.kind).toBe('done');
    expect(r.history.map((h) => h.action.type + ':' + h.outcome)).toEqual(['open_app:ok', 'done:ok']);
  });

  it('an app list the phone could not read ends the task as failed, before anything goes to the cloud', async () => {
    const w = world([() => act({ type: 'open_app', app: CHAT }), done]);
    w.apps.failList('launcher not readable');
    const r = await w.run('open the chat');
    expect(r.kind === 'failed' && r.cause).toBe('apps_unavailable');
    expect(w.planner.sent).toEqual([]);
    expect(w.user.events.filter((e) => e.stage === 'finished').map((e) => e.note)).toEqual(['failed']);
  });

  it('a planner that gives up ends the task as failed, not done', async () => {
    const w = world([() => act({ type: 'fail', reason: 'no bank app' })]);
    const r = await w.run('x');
    expect(r.kind === 'failed' && r.cause).toBe('agent_gave_up');
  });

  it('stops at the step limit when the planner never finishes', async () => {
    const turns = Array.from({ length: 10 }, () => () => act({ type: 'wait', ms: 100 }));
    const w = world(turns);
    const r = await w.run('x', 4);
    expect(r.kind).toBe('step_limit');
    expect(r.history.length).toBe(4);
  });

  it('three invalid actions in a row fail the task; nothing invalid reaches the phone', async () => {
    const w = world([
      () => act({ type: 'tap', target: 999 }),
      () => act({ type: 'type', target: 1, text: '<IBAN_7>' }),
      () => act({ type: 'open_app', app: 'com.evil' }),
      done,
    ]);
    const r = await w.run('x');
    expect(r.kind === 'failed' && r.cause).toBe('invalid_actions');
    expect(r.history.map((h) => h.outcome)).toEqual(['invalid', 'invalid', 'invalid']);
    expect(w.reader.performed).toEqual([]);
  });

  it('a valid action resets the invalid count', async () => {
    const w = world([
      () => act({ type: 'tap', target: 999 }),
      () => act({ type: 'tap', target: 999 }),
      () => act({ type: 'open_app', app: CHAT }),
      () => act({ type: 'tap', target: 999 }),
      done,
    ]);
    const r = await w.run('x');
    expect(r.kind).toBe('done');
  });

  it('a planner error code ends the task with that code', async () => {
    const w = world([() => err('spend_cap')]);
    const r = await w.run('x');
    expect(r.kind === 'planner_error' && r.code).toBe('spend_cap');
  });

  it('an unreachable gateway ends the task as planner_error unavailable', async () => {
    const w = world([]);
    const r = await w.run('x');
    expect(r.kind === 'planner_error' && r.code).toBe('unavailable');
  });

  it('an app whose window is still coming up does not fail the task: a timeout, then no window, then the screen', async () => {
    const w = world([done]);
    w.reader.failNextObserves(['timeout', 'no_window', 'no_window']);
    expect((await w.run('x')).kind).toBe('done');
    expect(w.planner.sent.length).toBe(1);
  });

  it('a screen that never answers fails the task as observe_failed after the last failed read; nothing reaches the cloud', async () => {
    const w = world([done]);
    w.reader.failNextObserves(['timeout', 'no_window', 'failed', 'timeout']);
    const r = await w.run('x');
    expect(r.kind === 'failed' && r.cause).toBe('observe_failed');
    expect(w.planner.sent.length).toBe(0);
  });

  it('a user cancel stops the loop before the next step', async () => {
    const w = world([() => act({ type: 'wait', ms: 10 }), () => act({ type: 'wait', ms: 10 }), done], { cancelAfter: 4 });
    const r = await w.run('x');
    expect(r.kind).toBe('cancelled');
  });

  it('a refused type is recorded as refused and the next request shows it to the planner', async () => {
    let iban = '';
    let next: PlanRequest | undefined;
    const w = world([
      () => act({ type: 'open_app', app: CHAT }),
      (req) => act({ type: 'tap', target: byText(req, 'Landlord').parent }),
      (req) => {
        iban = invoiceHandles(req).iban;
        return act({ type: 'open_app', app: BANK });
      },
      (req) => act({ type: 'type', target: byHint(req, 'Search transactions').id, text: iban }),
      (req) => {
        next = req;
        return done();
      },
    ]);
    const r = await w.run('find the payment');
    const refused = r.history.filter((h) => h.outcome === 'refused');
    expect(refused.length).toBe(1);
    expect(next!.history[next!.history.length - 1].outcome).toBe('refused');
    expect(w.user.refusals.length).toBe(1);
  });

  it('a refused type keeps what the planner read: its thought and the refusal both reach the next request', async () => {
    let next: PlanRequest | undefined;
    let h = { amount: '', name: '', iban: '' };
    const w = world([
      () => act({ type: 'open_app', app: CHAT }),
      (req) => act({ type: 'tap', target: byText(req, 'Landlord').parent }),
      (req) => {
        h = invoiceHandles(req);
        return act({ type: 'open_app', app: BANK });
      },
      (req) => {
        const thought = `invoice: ${h.amount} to ${h.name}, IBAN ${h.iban}. ` + 'look for it first. '.repeat(40);
        return { ...act({ type: 'type', target: byHint(req, 'Search transactions').id, text: h.iban }), thought };
      },
      (req) => {
        next = req;
        return done();
      },
    ]);
    await w.run("pay the landlord's invoice from the chat");
    const last = next!.history[next!.history.length - 1];
    expect(last.outcome).toBe('refused');
    expect(last.note).toMatch(/invoice: <AMOUNT_\d+> to <TEXT_\d+>, IBAN <IBAN_\d+>/);
    expect(last.note).toContain('wrong_field: ');
    expect(last.note.length).toBeLessThanOrEqual(MAX_THOUGHT_NOTE);
  });

  it('a type the owner approved on the phone says so in its record; a type that needed no question does not', async () => {
    let iban = '';
    const w = world(
      [
        () => act({ type: 'open_app', app: CHAT }),
        (req) => act({ type: 'tap', target: clickableAncestor(req, byText(req, 'Landlord')).id }),
        (req) => {
          iban = invoiceHandles(req).iban;
          return act({ type: 'open_app', app: BANK });
        },
        (req) => act({ type: 'tap', target: byText(req, 'New transfer').id }),
        (req) => ({
          ...act({ type: 'type', target: byHint(req, 'IBAN').id, text: iban }),
          thought: 'the IBAN first',
        }),
        (req) => act({ type: 'type', target: byHint(req, 'Amount (EUR)').id, text: '850' }),
        done,
      ],
      { approve: true },
    );
    const r = await w.run('find the payment');
    const types = r.history.filter((h) => h.action.type === 'type');
    expect(types.map((h) => h.outcome)).toEqual(['ok', 'ok']);
    expect(types[0].note).toMatch(/^approved: .*<IBAN_\d+>.* \| the IBAN first$/);
    expect(types[1].note).not.toContain('approved');
  });

  it('the planner remembers which handles it read: its thought comes back in later requests', async () => {
    let later: PlanRequest | undefined;
    const w = world([
      () => act({ type: 'open_app', app: CHAT }),
      (req) => act({ type: 'tap', target: byText(req, 'Landlord').parent }),
      (req) => {
        const h = invoiceHandles(req);
        return { ...act({ type: 'open_app', app: BANK }), thought: `invoice: ${h.amount} to ${h.name}, IBAN ${h.iban}` };
      },
      (req) => act({ type: 'tap', target: byText(req, 'New transfer').id }),
      (req) => {
        later = req;
        return done();
      },
    ]);
    await w.run("pay the landlord's invoice from the chat");
    expect(later!.history[2].note).toMatch(/^invoice: <AMOUNT_\d+> to <TEXT_\d+>, IBAN <IBAN_\d+>$/);
  });
});

describe("the phone's step log names what each step touched, and those names stay on the phone", () => {
  const labels = (w: ReturnType<typeof world>) =>
    w.user.events
      .filter((e) => e.record !== undefined)
      .map((e) => [e.record!.action?.type ?? 'not an action', e.appLabel ?? '', e.targetLabel ?? '']);

  it('an opened app goes by its label, a row by its real texts and a field by its label; the cloud sees none of them', async () => {
    const w = world([
      () => act({ type: 'open_app', app: CHAT }),
      (req: PlanRequest) => act({ type: 'tap', target: req.screen.nodes.filter((n) => n.role === 'Row')[1].id }),
      () => act({ type: 'open_app', app: BANK }),
      (req: PlanRequest) => act({ type: 'tap', target: byText(req, 'New transfer').id }),
      (req: PlanRequest) => act({ type: 'type', target: byHint(req, 'Recipient name').id, text: 'rent' }),
      done,
    ]);
    const r = await w.run('look at the chats, then start a transfer');
    expect(r.kind).toBe('done');
    expect(labels(w)).toEqual([
      ['open_app', 'Chat', ''],
      ['tap', '', 'Jonas Weber'],
      ['open_app', 'Bank', ''],
      ['tap', '', 'New transfer'],
      ['type', '', 'Recipient name'],
      ['done', '', ''],
    ]);
    const sent = w.planner.sent.join('\n');
    expect(sent).not.toContain('Jonas Weber');
    expect(sent).not.toContain('targetLabel');
    expect(sent).not.toContain('appLabel');
  });

  it("a chat row goes by the contact's name, not the avatar letter or the message preview", async () => {
    const w = world([
      () => act({ type: 'open_app', app: CHAT }),
      (req: PlanRequest) => act({ type: 'tap', target: clickableAncestor(req, byText(req, 'Landlord')).id }),
      done,
    ]);
    await w.run('open the landlord chat');
    expect(labels(w)[1]).toEqual(['tap', '', 'Landlord']);
  });

  it('a row reads in screen order whatever order the app declared its texts in, and in tree order without positions', () => {
    const { screen, ids } = loadDump(chatList as Dump);
    const row = ids.get('conversation_landlord')!;
    const inner = screen.nodes.filter((n) => n.parent === row);
    const outer = screen.nodes.filter((n) => n.parent !== row);
    const declaredBackwards: RawScreen = { ...screen, nodes: [...outer, ...inner.reverse()] };
    expect(displayLabel(screen.nodes[row], declaredBackwards)).toBe('Landlord');
    const unplaced: RawScreen = { ...screen, nodes: screen.nodes.map((n) => ({ ...n, bounds: [] })) };
    expect(displayLabel(screen.nodes[row], unplaced)).toBe('Landlord');
  });

  it('an invalid action is logged without names, whatever JSON the planner sent, and the run goes on', async () => {
    const w = world([() => act(null as never), () => act({ type: 'tap', target: 999 }), done]);
    const r = await w.run('x');
    expect(r.kind).toBe('done');
    expect(labels(w)).toEqual([
      ['not an action', '', ''],
      ['tap', '', ''],
      ['done', '', ''],
    ]);
  });
});

describe('installed apps', () => {
  it('the names of the installed apps stay readable in the task and on screen, so the planner finds the app to use', async () => {
    const reader = new FakeScreenReader(new Map([['dialog', loadDump(filesDialog as Dump).screen]]), 'dialog', []);
    const apps = new FakeAppCatalog([{ app: 'com.ohos.filemanager', label: 'Files Service' }], new Map(), reader);
    const planner = new FakePlanner([done]);
    const deps: AgentDeps = {
      screen: reader, performer: reader, apps, planner, user: new FakeUserChannel(false, -1), clock: new FakeClock(0),
      words: defaultWords(), detector: new NoPiiDetector(), imageText: new NoImageText(), secrets: new NoOwnerSecrets(),
    };
    await runTask(deps, { sessionId: 's-apps', task: 'let Files Service send notifications', blindfold: 'on', maxSteps: 2 });
    const sent = JSON.parse(planner.sent[0]) as PlanRequest;
    expect(sent.task).toBe('let Files Service send notifications');
    expect(sent.screen.nodes.map((n) => n.text)).toContain('Allow Files Service to send you notifications?');
  });
});

describe("the agent's own name", () => {
  it('stays readable on a screen that names it, and is not stored, so later screens keep it readable too', async () => {
    // The Mate's Settings > House Rules app info page (golden-7 run, step 9). The catalog never lists the agent.
    const screen: RawScreen = { kind: 'ok', app: mateAppInfo.app, nodes: mateAppInfo.nodes };
    const reader = new FakeScreenReader(new Map([['info', screen]]), 'info', []);
    const apps = new FakeAppCatalog(mateAppInfo.apps, new Map(), reader);
    const planner = new FakePlanner([() => act({ type: 'wait', ms: 0 }), done]);
    const deps: AgentDeps = {
      screen: reader, performer: reader, apps, planner, user: new FakeUserChannel(false, -1), clock: new FakeClock(0),
      words: defaultWords(), detector: new NoPiiDetector(), imageText: new NoImageText(), secrets: new NoOwnerSecrets(),
    };
    await runTask(deps, { sessionId: 's-own', task: 'turn on banners for House Rules', blindfold: 'on', maxSteps: 3 });
    for (const sent of planner.sent.map((s) => JSON.parse(s) as PlanRequest)) {
      expect(sent.task).toBe('turn on banners for House Rules');
      expect(sent.screen.nodes.map((n) => n.text)).toContain('Allow House Rules to access');
      expect(sent.screen.nodes.filter((n) => n.text === 'House Rules').length).toBe(2);
      expect(sent.handles).toEqual([]);
    }
  });
});

describe("the phone's list of what the task hid", () => {
  it('holds the chat values with Blindfold on and is empty with Blindfold off, where the cloud saw them all', async () => {
    const turns = [() => act({ type: 'open_app', app: CHAT }), done];
    const hidden = async (blindfold: 'on' | 'off') => {
      const w = world(turns);
      await w.run('open the chat', 30, blindfold);
      return w.user.events.filter((e) => e.stage === 'finished').map((e) => (e.hidden ?? []).length);
    };
    expect((await hidden('on'))[0]).toBeGreaterThan(0);
    expect(await hidden('off')).toEqual([0]);
  });
});

describe('a tap that changed nothing', () => {
  // The Mate's Settings list scrolled under its see-through title bar (Mate run 3, steps 3-5): a tap on the row
  // "Display & brightness" lands on the bar and the next read is the same screen; the search button opens a page.
  const MATE_READ = { statusBar: true, buttonKeys: true };
  const settingsPhone = (turns: ((req: PlanRequest) => ReturnType<typeof act>)[]) => {
    const settings = loadLookup(fromUitest(mateSettingsScrolled), MATE_READ).screen;
    const search = loadLookup(fromUitest(mateLocationSearch), MATE_READ).screen;
    const button = settings.nodes.find((n) => n.role === 'Button')!.id;
    const reader = new FakeScreenReader(new Map([['settings', settings], ['search', search]]), 'settings',
      [{ from: 'settings', action: 'tap', target: button, to: 'search' }]);
    const apps = new FakeAppCatalog([], new Map(), reader);
    const planner = new FakePlanner(turns);
    const deps: AgentDeps = {
      screen: reader, performer: reader, apps, planner, user: new FakeUserChannel(false, -1), clock: new FakeClock(0),
      words: defaultWords(), detector: new NoPiiDetector(), imageText: new NoImageText(), secrets: new NoOwnerSecrets(),
    };
    return { deps, planner };
  };

  it('tells the planner a tap left the screen as it was, so it scrolls or searches instead of tapping again', async () => {
    const sent: PlanRequest[] = [];
    const { deps } = settingsPhone([
      (req) => act({ type: 'tap', target: byText(req, 'Display & brightness').id }),
      (req) => {
        sent.push(req);
        return act({ type: 'tap', target: req.screen.nodes.find((n) => n.role === 'Button')!.id });
      },
      (req) => {
        sent.push(req);
        return done();
      },
    ]);
    const r = await runTask(deps, { sessionId: 's-same', task: 'make the text bigger', blindfold: 'on', maxSteps: 5 });
    expect(r.kind).toBe('done');
    expect(sent[0].history.map((h) => h.outcome)).toEqual(['unchanged']);
    // A tap that opened another page stays ok.
    expect(sent[1].history.map((h) => h.outcome)).toEqual(['unchanged', 'ok']);
  });
});
