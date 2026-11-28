// A small simulated phone for runTask tests: fixture screens, transitions, apps and fakes wired together.
import { AgentDeps, MAX_STEPS, runTask, TaskOptions } from '../../src/agent';
import { FakeAppCatalog, FakeClock, FakePlanner, FakeUserChannel, PlannerTurn } from '../../src/fakes/others';
import { FakeScreenReader, FakeTransition } from '../../src/fakes/screen';
import { defaultWords } from '../../src/masker';
import { Action, Blindfold, PlanErrorResponse, PlanRequest, PlanResponse, WireNode } from '../../src/wire';
import { RawScreen, TaskResult } from '../../src/result';
import bankForm from '../fixtures/bank-form.json';
import bankHome from '../fixtures/bank-home.json';
import bankReview from '../fixtures/bank-review.json';
import chatList from '../fixtures/chat-list.json';
import chatThread from '../fixtures/chat-thread.json';
import { Dump, loadDump, LoadedScreen, withMessage } from './dump';

export const CHAT = 'org.blindfold.fixture.chat';
export const BANK = 'org.blindfold.fixture.bank';

export interface World {
  reader: FakeScreenReader;
  apps: FakeAppCatalog;
  planner: FakePlanner;
  user: FakeUserChannel;
  clock: FakeClock;
  screens: Map<string, LoadedScreen>;
  run(task: string, maxSteps?: number, blindfold?: Blindfold): Promise<TaskResult>;
}

const launcher: RawScreen = { kind: 'ok', app: 'com.ohos.launcher', nodes: [] };

export function world(turns: PlannerTurn[], opts: { injection?: string; approve?: boolean; answers?: string[]; cancelAfter?: number } = {}): World {
  let thread = loadDump(chatThread as Dump);
  if (opts.injection) thread = withMessage(thread, opts.injection, 'message_5');
  const screens = new Map<string, LoadedScreen>([
    ['chat-list', loadDump(chatList as Dump)],
    ['chat-thread', thread],
    ['bank-home', loadDump(bankHome as Dump)],
    ['bank-form', loadDump(bankForm as Dump)],
    ['bank-review', loadDump(bankReview as Dump)],
  ]);
  const raw = new Map<string, RawScreen>([['launcher', launcher]]);
  for (const [k, v] of screens) raw.set(k, v.screen);
  const id = (s: string, e: string) => screens.get(s)!.ids.get(e)!;
  const transitions: FakeTransition[] = [
    { from: 'chat-list', action: 'tap', target: id('chat-list', 'conversation_landlord'), to: 'chat-thread' },
    { from: 'chat-thread', action: 'back', target: -1, to: 'chat-list' },
    { from: 'bank-home', action: 'tap', target: id('bank-home', 'new_transfer_button'), to: 'bank-form' },
    { from: 'bank-form', action: 'tap', target: id('bank-form', 'review_button'), to: 'bank-review' },
    { from: 'bank-form', action: 'back', target: -1, to: 'bank-home' },
  ];
  const reader = new FakeScreenReader(raw, 'launcher', transitions);
  const apps = new FakeAppCatalog(
    [
      { app: CHAT, label: 'Chat' },
      { app: BANK, label: 'Bank' },
    ],
    new Map([
      [CHAT, 'chat-list'],
      [BANK, 'bank-home'],
    ]),
    reader,
  );
  const planner = new FakePlanner(turns);
  const user = new FakeUserChannel(opts.answers ?? [], opts.approve ?? false, opts.cancelAfter ?? -1);
  const clock = new FakeClock(Date.UTC(2026, 10, 28, 5, 0, 0));
  const deps: AgentDeps = { screen: reader, performer: reader, apps, planner, user, clock, words: defaultWords() };
  return {
    reader,
    apps,
    planner,
    user,
    clock,
    screens,
    run: (task: string, maxSteps = MAX_STEPS, blindfold: Blindfold = 'on') => {
      const options: TaskOptions = { sessionId: 's-test', task, blindfold, maxSteps };
      return runTask(deps, options);
    },
  };
}

// Scripted planner helpers: they read only the masked request, as the model does.
export function act(action: Action): PlanResponse {
  return { kind: 'action', action, thought: '', usage: { promptTokens: 0, completionTokens: 0, costMicroUsd: 0, cached: false } };
}

export function err(code: PlanErrorResponse['code']): PlanErrorResponse {
  return { kind: 'error', code, message: code };
}

export function node(req: PlanRequest, pred: (n: WireNode) => boolean): WireNode {
  const n = req.screen.nodes.find(pred);
  if (!n) throw new Error('planner script: no matching node on ' + req.screen.app);
  return n;
}

export function byText(req: PlanRequest, text: string): WireNode {
  return node(req, (n) => n.text === text);
}

export function byHint(req: PlanRequest, hint: string): WireNode {
  return node(req, (n) => n.hint === hint);
}

export function clickableAncestor(req: PlanRequest, n: WireNode): WireNode {
  let cur: WireNode | undefined = n;
  while (cur && !cur.flags.includes('clickable')) {
    const parent: number = cur.parent;
    cur = req.screen.nodes.find((x) => x.id === parent);
  }
  if (!cur) throw new Error('no clickable ancestor');
  return cur;
}

// The handles in the masked message that mentions an IBAN: [amount, name, iban].
export function invoiceHandles(req: PlanRequest): { amount: string; name: string; iban: string } {
  const msg = node(req, (n) => /Please transfer <AMOUNT_\d+> to <TEXT_\d+>, IBAN <IBAN_\d+>/.test(n.text));
  const m = /transfer (<AMOUNT_\d+>) to (<TEXT_\d+>), IBAN (<IBAN_\d+>)/.exec(msg.text)!;
  return { amount: m[1], name: m[2], iban: m[3] };
}
