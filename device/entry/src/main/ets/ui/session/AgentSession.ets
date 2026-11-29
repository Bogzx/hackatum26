import { AgentControl, GatewayProbe, Unsubscribe } from '../control/AgentControl';
import {
  AgentCommand, AgentEvent, AnswerCommand, ApprovalMessage, ApproveCommand, AskMessage, Blindfold, CancelCommand,
  OpenAppAction, PhoneFinishedMessage, ProgressMessage, RefusalMessage, RefusalNotice, StartCommand, StepRecord,
  TypeAction, HiddenCounts, HiddenValue, PhoneProgressMessage
} from '../control/Protocol';
import { HttpGatewayProbe } from '../control/HttpGatewayProbe';
import { Strings } from '../strings';
import {
  cloudSaw, describeAction, describeResult, refusalReason, refusalTitle, ResultView, sentence, valueName
} from './Describe';

export type Phase = 'idle' | 'starting' | 'running' | 'cancelling' | 'finished';
export type GatewayState = 'checking' | 'reachable' | 'unreachable';

export const DEFAULT_GATEWAY: string = 'http://10.0.2.2:8110';
// An agent that says nothing for this long after Start is treated as not running.
const START_TIMEOUT_MS = 10000;
// Cancel takes effect after the model call in flight, which may run into its 20 s timeout.
const CANCEL_TIMEOUT_MS = 30000;

function blockKey(handle: string, app: string, fieldKind: string): string {
  return `${handle} ${app} ${fieldKind}`;
}

// One row of the step log. A refusal has `blocked` = true; its action arrives with the step record.
export class LogEntry {
  readonly key: string;
  readonly step: number; // -1 until known
  readonly title: string;
  readonly detail: string;
  readonly outcome: string;
  readonly blocked: boolean;
  readonly action: string; // blocked rows only: what the agent tried
  readonly app: string; // blocked rows only
  readonly cloud: string; // a type step whose placeholders the phone filled in: what the cloud saw instead

  constructor(key: string, step: number, title: string, detail: string, outcome: string, blocked: boolean,
    action: string, app: string, cloud: string = '') {
    this.key = key;
    this.step = step;
    this.title = title;
    this.detail = detail;
    this.outcome = outcome;
    this.blocked = blocked;
    this.action = action;
    this.app = app;
    this.cloud = cloud;
  }
}

// A refusal as the shade may show it: the kind of value and the app only; for a control only the owner presses
// (no value involved) the control's label and the app.
export class RefusalNote {
  readonly valueKind: string;
  readonly app: string;
  readonly control: string; // '' for a blocked value

  constructor(valueKind: string, app: string, control: string = '') {
    this.valueKind = valueKind;
    this.app = app;
    this.control = control;
  }
}

// A value the phone typed where the cloud only had placeholders. Shown on the phone only.
export class TypedBack {
  readonly key: string;
  readonly cloud: string; // what the cloud wrote
  readonly phone: string; // what the phone typed

  constructor(key: string, cloud: string, phone: string) {
    this.key = key;
    this.cloud = cloud;
    this.phone = phone;
  }
}

// The state behind the agent screen. It changes only through the user's actions and the agent's events.
@ObservedV2
export class AgentSession {
  @Trace phase: Phase = 'idle';
  @Trace task: string = '';
  @Trace blindfold: boolean = true;
  private taskBlindfold: boolean = true; // the mode the running task started with
  @Trace gatewayUrl: string = DEFAULT_GATEWAY;
  @Trace gateway: GatewayState = 'checking';
  @Trace activity: string = '';
  @Trace entries: LogEntry[] = [];
  @Trace result: ResultView | undefined = undefined;
  @Trace question: AskMessage | undefined = undefined;
  @Trace approval: ApprovalMessage | undefined = undefined;
  @Trace revision: number = 0; // grows with every log change, so the view can scroll
  @Trace detailsMissing: boolean = false; // this task runs without the owner's saved values
  @Trace hidden: HiddenCounts | undefined = undefined; // of the last finished task
  @Trace typedBack: TypedBack[] = []; // of this task
  @Trace hiddenValues: HiddenValue[] = []; // of the last finished task; real values, shown only on the House Rules screen
  refusals: RefusalNote[] = []; // of this task: a new array at every launch, which is how a watcher tells tasks apart
  private watcher: () => void = () => {
  };
  private control: AgentControl | undefined = undefined;
  private probe: GatewayProbe = new HttpGatewayProbe();
  private unsubscribe: Unsubscribe | undefined = undefined;
  private unsubscribeGateway: Unsubscribe | undefined = undefined;
  private watchdog: number = -1;
  private rows: number = 0;
  private blocked: number = 0; // refusals of this task
  private byYou: number = 0; // approvals of this task the owner answered with Block
  private ownBlocks: string[] = []; // those blocks whose refusal has not arrived yet
  // Bundle → label, from this task's open_app steps. The screen can't read other apps' labels itself.
  private appLabels: Map<string, string> = new Map<string, string>();

  // Called once by the composition, before the screen is shown.
  connect(control: AgentControl, probe: GatewayProbe): void {
    if (this.unsubscribe !== undefined) {
      this.unsubscribe();
    }
    this.control = control;
    this.probe = probe;
    this.unsubscribe = control.subscribe((event: AgentEvent) => this.handle(event));
    if (this.unsubscribeGateway !== undefined) {
      this.unsubscribeGateway();
    }
    this.unsubscribeGateway = control.onGateway((gateway: string) => this.useGateway(gateway));
  }

  // The agent decides the gateway (the UiTest runner): show and probe that one.
  private useGateway(gateway: string): void {
    if (gateway === this.gatewayUrl) {
      return;
    }
    this.gatewayUrl = gateway;
    this.gateway = 'checking';
    this.checkGateway();
  }

  // Calls `watcher` after the switch or the hidden count changes.
  watch(watcher: () => void): void {
    this.watcher = watcher;
  }

  // The House Rules switch (the screens' toggles, the notification's button, a task started with it set).
  setBlindfold(on: boolean): void {
    if (on === this.blindfold) {
      return;
    }
    this.blindfold = on;
    this.watcher();
  }

  // The mode in force: the running task's, which the switch cannot change, or the switch between tasks.
  activeBlindfold(): boolean {
    return this.busy() ? this.taskBlindfold : this.blindfold;
  }

  hiddenCount(): number {
    return this.hidden === undefined ? -1 : this.hidden.total;
  }

  busy(): boolean {
    return this.phase === 'starting' || this.phase === 'running' || this.phase === 'cancelling';
  }

  canStart(): boolean {
    return !this.busy() && this.task.trim().length > 0 && this.gateway !== 'unreachable';
  }

  async checkGateway(): Promise<void> {
    const url = this.gatewayUrl;
    const up = await this.probe.reachable(url);
    if (url === this.gatewayUrl) {
      this.gateway = up ? 'reachable' : 'unreachable';
    }
  }

  // A task started from outside the screen (`aa start` want parameters); gateway '' keeps the screen's.
  launch(task: string, blindfold: Blindfold, gateway: string): void {
    if (this.busy()) {
      return;
    }
    this.task = task;
    this.setBlindfold(blindfold === 'on');
    if (gateway !== '') {
      this.gatewayUrl = gateway;
    }
    this.gateway = 'checking';
    this.checkGateway();
    this.start();
  }

  start(): void {
    if (!this.canStart()) {
      return;
    }
    this.entries = [];
    this.detailsMissing = false;
    this.hidden = undefined;
    this.typedBack = [];
    this.hiddenValues = [];
    this.refusals = [];
    this.blocked = 0;
    this.byYou = 0;
    this.ownBlocks = [];
    this.appLabels.clear();
    this.result = undefined;
    this.question = undefined;
    this.approval = undefined;
    this.phase = 'starting';
    this.taskBlindfold = this.blindfold;
    this.activity = Strings.starting;
    const command: StartCommand = {
      kind: 'start', task: this.task.trim(), blindfold: this.blindfold ? 'on' : 'off', gateway: this.gatewayUrl
    };
    this.expectReply(START_TIMEOUT_MS);
    this.deliver(command);
  }

  cancel(): void {
    if (!this.busy() || this.phase === 'cancelling') {
      return;
    }
    this.phase = 'cancelling';
    this.activity = Strings.cancelling;
    this.question = undefined;
    this.approval = undefined;
    this.watcher();
    const command: CancelCommand = { kind: 'cancel' };
    this.expectReply(CANCEL_TIMEOUT_MS);
    this.deliver(command);
  }

  answer(text: string): void {
    if (this.question === undefined || text.trim().length === 0) {
      return;
    }
    this.question = undefined;
    this.activity = Strings.planning;
    this.watcher();
    const command: AnswerCommand = { kind: 'answer', text: text.trim() };
    this.deliver(command);
  }

  decide(approved: boolean): void {
    const pending = this.approval;
    if (pending === undefined) {
      return;
    }
    // Dropping the message also drops the real value from the screen's state.
    this.approval = undefined;
    if (!approved) {
      this.byYou += 1;
      this.ownBlocks.push(blockKey(pending.request.handle, pending.request.app, pending.request.fieldKind));
    }
    this.activity = Strings.acting;
    this.watcher();
    const command: ApproveCommand = { kind: 'approve', requestId: pending.requestId, approved: approved };
    this.deliver(command);
  }

  // The reply timeout ran out.
  agentSilent(): void {
    if (this.phase !== 'starting' && this.phase !== 'cancelling') {
      return;
    }
    this.end(new ResultView('no_agent', 'danger', 'The agent did not answer', Strings.agentNotRunning));
  }

  handle(event: AgentEvent): void {
    // The list rides on the finished progress message, which can arrive after the finished event.
    if (event.kind === 'progress') {
      const hidden = (event as PhoneProgressMessage).hidden;
      if (hidden !== undefined) {
        this.hiddenValues = hidden;
        this.watcher();
      }
    }
    if (event.kind === 'finished') {
      if (this.phase !== 'finished') {
        const finished = event as PhoneFinishedMessage;
        this.hidden = finished.hidden;
        this.end(describeResult(finished.result, this.blocked, this.byYou, finished.hidden));
        this.watcher();
      }
      return;
    }
    // Late events of a task that already ended are dropped. An idle screen picks up a task already running.
    if (this.phase === 'finished') {
      return;
    }
    if (this.phase !== 'cancelling') {
      this.phase = 'running';
      clearTimeout(this.watchdog);
    }
    if (event.kind === 'progress') {
      this.progress(event as ProgressMessage);
    } else if (event.kind === 'refusal') {
      this.refused((event as RefusalMessage).notice);
    } else if (event.kind === 'ask' && this.phase === 'running') {
      this.question = event as AskMessage;
      this.activity = Strings.waitingForYou;
      this.watcher();
    } else if (event.kind === 'approval' && this.phase === 'running') {
      this.approval = event as ApprovalMessage;
      this.activity = Strings.waitingForYou;
      this.watcher();
    }
  }

  private progress(message: ProgressMessage): void {
    // The bus does not keep order: a progress sent before a question or an approval can arrive after it.
    const waiting = this.question !== undefined || this.approval !== undefined;
    if (this.phase === 'running' && !waiting) {
      if (message.stage === 'observe') {
        this.activity = Strings.observing;
      } else if (message.stage === 'plan') {
        this.activity = Strings.planning;
      } else if (message.stage === 'act') {
        this.activity = Strings.acting;
      }
    }
    // The agent could not load the saved values (core's notes, sent once before the first step).
    if (message.note === 'owner_secrets_unavailable' || message.note === 'owner_secrets_failed') {
      this.detailsMissing = true;
    }
    const record = message.record;
    if (record !== undefined) {
      this.recorded(record, message);
    }
  }

  private recorded(record: StepRecord, message: ProgressMessage): void {
    const label = message.appLabel;
    if (record.action.type === 'open_app' && label !== undefined && label.length > 0) {
      this.appLabels.set((record.action as OpenAppAction).app, label);
    }
    const title = describeAction(record.action, (app: string) => this.appName(app), message.targetLabel,
      message.appLabel, message.displayText);
    const cloud = cloudSaw(record.action, message.displayText);
    if (cloud !== '' && record.outcome === 'ok') {
      this.typedBack.push(new TypedBack(this.nextKey(), (record.action as TypeAction).text,
        message.displayText as string));
    }
    const last = this.entries.length - 1;
    if (record.outcome === 'refused' && last >= 0) {
      const row = this.entries[last];
      if (row.blocked && row.step < 0) {
        this.replace(last, new LogEntry(`${row.key}s`, record.step, row.title, row.detail, row.outcome, true, title,
          row.app, cloud));
        return;
      }
    }
    const detail = record.outcome === 'ok' ? '' : message.displayNote ?? record.note;
    // Giving up is not a step that was "Done".
    const outcome = record.action.type === 'fail' && record.outcome === 'ok' ? '' : record.outcome;
    this.append(new LogEntry(this.nextKey(), record.step, title, detail, outcome,
      record.outcome === 'refused', '', '', cloud));
  }

  private refused(notice: RefusalNotice): void {
    this.blocked += 1;
    const title = refusalTitle(notice);
    const app = this.appName(notice.app);
    this.refusals.push(new RefusalNote(valueName(notice.valueType), app,
      notice.code === 'owner_must_confirm' ? (notice.control ?? '') : ''));
    this.watcher();
    const own = this.ownBlocks.indexOf(blockKey(notice.handle, notice.app, notice.fieldKind));
    if (own >= 0) {
      this.ownBlocks.splice(own, 1);
    }
    const reason = own >= 0 ? Strings.youBlocked : refusalReason(notice);
    const last = this.entries.length - 1;
    if (last >= 0) {
      const row = this.entries[last];
      // The step record came first: turn its row into the refusal.
      if (row.blocked && row.app === '') {
        this.replace(last, new LogEntry(`${row.key}n`, row.step, title, reason, 'refused', true, row.title,
          app, row.cloud));
        return;
      }
    }
    this.append(new LogEntry(this.nextKey(), -1, title, reason, 'refused', true, '', app));
  }

  // Asks the view to scroll to the newest row again.
  showLatest(): void {
    this.revision += 1;
  }

  appName(app: string): string {
    const label = this.appLabels.get(app);
    if (label !== undefined) {
      return label;
    }
    return this.control === undefined ? app : this.control.appLabel(app);
  }

  private nextKey(): string {
    this.rows += 1;
    return `row${this.rows}`;
  }

  private append(entry: LogEntry): void {
    this.entries.push(entry);
    this.revision += 1;
  }

  private replace(index: number, entry: LogEntry): void {
    this.entries.splice(index, 1, entry);
    this.revision += 1;
  }

  private expectReply(timeoutMs: number): void {
    clearTimeout(this.watchdog);
    this.watchdog = setTimeout(() => this.agentSilent(), timeoutMs);
  }

  private deliver(command: AgentCommand): void {
    if (this.control === undefined) {
      this.undelivered();
      return;
    }
    this.control.send(command).then((sent: boolean) => {
      if (!sent) {
        this.undelivered();
      }
    }).catch(() => this.undelivered());
  }

  private undelivered(): void {
    if (this.busy()) {
      this.end(new ResultView('no_agent', 'danger', 'Could not reach the agent', 'The command was not delivered.'));
    }
  }

  private end(result: ResultView): void {
    clearTimeout(this.watchdog);
    this.phase = 'finished';
    this.activity = '';
    this.question = undefined;
    this.approval = undefined;
    this.result = result;
    this.revision += 1;
    this.watcher();
  }
}

export const agentSession: AgentSession = new AgentSession();
