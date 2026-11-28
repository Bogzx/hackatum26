// Fakes for the other core ports: app catalog, planner, user channel, clock, name memory.

import { MAX_NAMES, mergeNames } from '../memory';
import { AppCatalog, ApprovalRequest, Clock, NameMemory, Planner, ProgressEvent, RefusalNotice, UserChannel } from '../ports';
import {
  ActionOutcome,
  AppListError,
  AppListOk,
  AppListResult,
  Approval,
  ApprovalDenied,
  ApprovalGranted,
  NameMemoryFailed,
  NameMemoryResult,
  NameMemoryWriteResult,
  NamesRemembered,
  NamesStored,
  OutcomeNotFound,
  OutcomeOk,
  PlannerUnavailable,
  PlanResult,
  UserAnswer,
  UserAnswered,
  UserCancelled,
} from '../result';
import { AppEntry, PlanRequest } from '../wire';
import { FakeScreenReader } from './screen';

export class FakeAppCatalog implements AppCatalog {
  readonly opened: string[] = [];
  private apps: AppEntry[];
  private starts: Map<string, string>;
  private reader: FakeScreenReader;
  private listError: string = '';

  // starts: bundle name -> the screen state the app opens on.
  constructor(apps: AppEntry[], starts: Map<string, string>, reader: FakeScreenReader) {
    this.apps = apps;
    this.starts = starts;
    this.reader = reader;
  }

  // The next list() calls fail with this message ('' = they succeed).
  failList(message: string): void {
    this.listError = message;
  }

  async list(): Promise<AppListResult> {
    if (this.listError.length > 0) {
      const e: AppListError = { kind: 'error', message: this.listError };
      return e;
    }
    const r: AppListOk = { kind: 'ok', apps: this.apps.slice() };
    return r;
  }

  async open(app: string): Promise<ActionOutcome> {
    this.opened.push(app);
    const start = this.starts.get(app);
    if (start === undefined || !this.reader.goTo(start)) {
      const r: OutcomeNotFound = { kind: 'not_found', message: 'no app ' + app };
      return r;
    }
    const r: OutcomeOk = { kind: 'ok' };
    return r;
  }
}

// One scripted planner turn: looks at the request (as a model would) and answers.
export type PlannerTurn = (request: PlanRequest) => PlanResult;

// FakePlanner answers with its turns in order; after the last turn it is unavailable.
// Every request is kept as the exact JSON the device would send.
export class FakePlanner implements Planner {
  readonly sent: string[] = [];
  private turns: PlannerTurn[];
  private next: number = 0;

  constructor(turns: PlannerTurn[]) {
    this.turns = turns;
  }

  async plan(request: PlanRequest): Promise<PlanResult> {
    this.sent.push(JSON.stringify(request));
    if (this.next >= this.turns.length) {
      const r: PlannerUnavailable = { kind: 'unavailable', message: 'script finished' };
      return r;
    }
    const turn = this.turns[this.next];
    this.next++;
    // The planner sees only what crossed the wire.
    const copy = JSON.parse(this.sent[this.sent.length - 1]) as PlanRequest;
    return turn(copy);
  }
}

export class FakeUserChannel implements UserChannel {
  readonly questions: string[] = [];
  readonly approvals: ApprovalRequest[] = [];
  readonly refusals: RefusalNotice[] = [];
  readonly events: ProgressEvent[] = [];
  private answers: string[];
  private approve_: boolean;
  private cancelAfterEvents: number;
  private destination: string;

  // answers: replies to ask_user in order (none left = cancelled). approve: the answer to every approval.
  // cancelAfterEvents: request a cancel once this many progress events arrived (-1 = never). destination: the app
  // the owner means for the task; its first-app question is approved whatever `approve` says ('' = none).
  constructor(answers: string[], approve: boolean, cancelAfterEvents: number, destination: string = '') {
    this.answers = answers.slice();
    this.approve_ = approve;
    this.cancelAfterEvents = cancelAfterEvents;
    this.destination = destination;
  }

  async ask(question: string): Promise<UserAnswer> {
    this.questions.push(question);
    const text = this.answers.shift();
    if (text === undefined) {
      const r: UserCancelled = { kind: 'cancelled' };
      return r;
    }
    const r: UserAnswered = { kind: 'answer', text: text };
    return r;
  }

  async approve(request: ApprovalRequest): Promise<Approval> {
    this.approvals.push(request);
    if (this.approve_ || (request.reason === 'first_app' && request.app === this.destination && this.destination !== '')) {
      const yes: ApprovalGranted = { kind: 'approved' };
      return yes;
    }
    const no: ApprovalDenied = { kind: 'denied' };
    return no;
  }

  showRefusal(notice: RefusalNotice): void {
    this.refusals.push(notice);
  }

  progress(event: ProgressEvent): void {
    this.events.push(event);
  }

  cancelRequested(): boolean {
    return this.cancelAfterEvents >= 0 && this.events.length >= this.cancelAfterEvents;
  }
}

export class FakeClock implements Clock {
  private now: number;

  constructor(startMs: number) {
    this.now = startMs;
  }

  nowMs(): number {
    return this.now;
  }

  async sleep(ms: number): Promise<void> {
    this.now += ms;
  }
}

// FakeNameMemory keeps the names in memory; one instance carries them from one task to the next, as the phone does.
export class FakeNameMemory implements NameMemory {
  names: string[];
  private failure: boolean = false;

  constructor(names: string[] = []) {
    this.names = names.slice();
  }

  // Every later read and write fails.
  fail(): void {
    this.failure = true;
  }

  async remembered(): Promise<NameMemoryResult> {
    if (this.failure) {
      const e: NameMemoryFailed = { kind: 'failed', message: 'fake name memory failed' };
      return e;
    }
    const r: NamesRemembered = { kind: 'ok', names: this.names.slice() };
    return r;
  }

  async remember(names: string[]): Promise<NameMemoryWriteResult> {
    if (this.failure) {
      const e: NameMemoryFailed = { kind: 'failed', message: 'fake name memory failed' };
      return e;
    }
    this.names = mergeNames(this.names, names, MAX_NAMES);
    const r: NamesStored = { kind: 'ok' };
    return r;
  }
}
