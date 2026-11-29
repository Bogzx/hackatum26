// The agent loop (use case runTask): observe -> mask -> plan -> validate -> resolve (sink policy) -> perform
// -> record, until done/fail, the step limit, a cancel or a typed error. App-agnostic: it knows only the
// accessibility tree and the action set.

import { commitLabel } from './commit';
import { displayLabel } from './fieldkind';
import { CommonWords, maskScreenWith, maskTask, maskText, unmaskedScreen } from './masker';
import { capturedNames, MAX_NAMES, mergeNames } from './memory';
import { candidateSet, CandidateSet, controlLabels } from './pii-encode';
import {
  ActionPerformer,
  AppCatalog,
  Clock,
  DeviceAction,
  ImageNode,
  ImageText,
  NameMemory,
  OwnerSecrets,
  PiiCandidate,
  PiiDetector,
  Planner,
  ProgressEvent,
  ProgressStage,
  RefusalNotice,
  ScreenReader,
  UserChannel,
} from './ports';
import { Destinations, displayText, IMAGE_ORIGIN, restoreType } from './restore';
import {
  ActionOutcome,
  ObserveResult,
  OwnerSecret,
  RawNode,
  RawScreen,
  TaskCancelled,
  TaskDone,
  TaskFailCause,
  TaskFailed,
  TaskPlannerError,
  TaskResult,
  TaskStepLimit,
} from './result';
import { scopeOf, validateAction } from './validate';
import { Origin, Vault } from './vault';
import { Action, AppEntry, Blindfold, PlanRequest, PROTOCOL, Screen, StepOutcome, StepRecord, TapAction } from './wire';

export const MAX_STEPS: number = 30;
export const MAX_INVALID_IN_A_ROW: number = 3;
export const OBSERVE_RETRY_MS: number = 500;
// Screen reads before observe_failed. An app's cold start can outlast two reads, failing with a timeout and then
// with no window while its window comes up.
export const OBSERVE_ATTEMPTS: number = 4;
export const SETTLE_MS: number = 400;
// The agent app's own name on the phone (device/AppScope app_name). The catalog never lists the agent (the planner
// cannot open it), but Settings and the system dialogs name it, so it reads like any installed app's label.
// The refusal code of a tap on a payment's, purchase's or deletion's final control (commit.ts).
export const OWNER_MUST_CONFIRM: string = 'owner_must_confirm';
export const AGENT_LABEL: string = 'House Rules';
// The planner's thought is kept as the step's note: its only memory of what it read on earlier screens.
export const MAX_THOUGHT_NOTE: number = 500;
const THOUGHT_SEPARATOR: string = ' | ';
// Images whose sides are both at least this share of the screen's width are read for text (photos, not icons).
export const MIN_IMAGE_SHARE: number = 0.2;
export const MAX_IMAGES_READ: number = 2;

export interface AgentDeps {
  screen: ScreenReader;
  performer: ActionPerformer;
  apps: AppCatalog;
  planner: Planner;
  user: UserChannel;
  clock: Clock;
  words: CommonWords;
  // detector runs before each masked screen (stricter only); imageText reads the large images of each screen;
  // secrets are loaded at the start of a masked task. NoPiiDetector, NoImageText and NoOwnerSecrets (defaults.ts)
  // stand in where a runtime has no real one.
  detector: PiiDetector;
  imageText: ImageText;
  secrets: OwnerSecrets;
  // names remembered across tasks (memory.ts), read and added to in a masked task; none in runtimes without one.
  names?: NameMemory;
}

export interface TaskOptions {
  sessionId: string;
  task: string;
  blindfold: Blindfold;
  maxSteps: number; // MAX_STEPS unless a test needs fewer
}

interface StepDone {
  kind: 'continue';
}

type StepEnd = StepDone | TaskResult;

export async function runTask(deps: AgentDeps, options: TaskOptions): Promise<TaskResult> {
  const run = new TaskRun(deps, options);
  return run.run();
}

class TaskRun {
  private deps: AgentDeps;
  private options: TaskOptions;
  private vault: Vault = new Vault();
  private destinations: Destinations = new Destinations();
  private history: StepRecord[] = [];
  // The screen the last step's tap acted on, while that tap's record is still ok.
  private tappedOn: RawScreen | undefined = undefined;
  private invalidInARow: number = 0;
  private apps: AppEntry[] = [];
  private remembered: string[] = [];
  private words: CommonWords;
  private task: string = '';

  constructor(deps: AgentDeps, options: TaskOptions) {
    this.deps = deps;
    this.options = options;
    this.words = deps.words;
  }

  async run(): Promise<TaskResult> {
    const listed = await this.deps.apps.list();
    if (listed.kind === 'error') {
      const unlisted = this.failed('apps_unavailable', 'could not list the installed apps: ' + listed.message);
      this.finish(0, unlisted.kind);
      return unlisted;
    }
    this.apps = listed.apps;
    this.words = this.deps.words.withLabels(listed.apps.map((a: AppEntry) => a.label).concat([AGENT_LABEL]));
    if (this.options.blindfold === 'on') {
      await this.loadOwnerSecrets();
      await this.loadNames();
    }
    this.task = this.options.blindfold === 'on' ? maskTask(this.options.task, this.vault, this.words) : this.options.task;
    for (let step = 1; step <= this.options.maxSteps; step++) {
      const end = await this.step(step);
      if (end.kind !== 'continue') {
        this.finish(step, end.kind);
        return end;
      }
    }
    const limit: TaskStepLimit = { kind: 'step_limit', history: this.history };
    this.finish(this.options.maxSteps, limit.kind);
    return limit;
  }

  private async step(step: number): Promise<StepEnd> {
    if (this.deps.user.cancelRequested()) {
      return this.cancelled();
    }
    this.progress(step, 'observe', '');
    let observed: ObserveResult = await this.deps.screen.observe();
    for (let reads = 1; observed.kind === 'error' && reads < OBSERVE_ATTEMPTS; reads++) {
      await this.deps.clock.sleep(OBSERVE_RETRY_MS);
      observed = await this.deps.screen.observe();
    }
    if (observed.kind === 'error') {
      return this.failed('observe_failed', 'could not read the screen: ' + observed.code);
    }
    const seen: RawScreen = observed;
    this.markUnchangedTap(seen);
    if (this.options.blindfold === 'on') {
      await this.rememberNames(seen);
    }
    const lines = await this.imageLines(seen);
    const raw: RawScreen = { kind: 'ok', app: seen.app, nodes: seen.nodes.concat(lines) };
    const screen: Screen = this.options.blindfold === 'on'
      ? await this.maskedScreen(seen, lines)
      : unmaskedScreen(raw);
    const request: PlanRequest = {
      protocol: PROTOCOL,
      sessionId: this.options.sessionId,
      step: step,
      task: this.task,
      blindfold: this.options.blindfold,
      screen: screen,
      apps: this.apps,
      history: this.history.slice(),
      handles: this.options.blindfold === 'on' ? this.vault.handleInfos() : [],
    };
    this.progress(step, 'plan', '');
    const planned = await this.deps.planner.plan(request);
    if (planned.kind === 'unavailable') {
      return this.plannerError('unavailable', planned.message);
    }
    if (planned.kind === 'error') {
      return this.plannerError(planned.code, planned.message);
    }
    if (this.deps.user.cancelRequested()) {
      return this.cancelled();
    }
    const checked = validateAction(planned.action, scopeOf(request));
    if (checked.kind === 'invalid') {
      this.record(step, planned.action, 'invalid', checked.code + ': ' + checked.message, raw);
      this.invalidInARow++;
      if (this.invalidInARow >= MAX_INVALID_IN_A_ROW) {
        return this.failed('invalid_actions', MAX_INVALID_IN_A_ROW + ' invalid actions in a row');
      }
      return continueLoop();
    }
    this.invalidInARow = 0;
    const end = await this.act(step, checked.action, raw, planned.thought.slice(0, MAX_THOUGHT_NOTE));
    const last = this.history[this.history.length - 1];
    if (checked.action.type === 'tap' && last.outcome === 'ok') {
      this.tappedOn = seen;
    }
    return end;
  }

  // A tap that left the screen as it was (on the Mate a row under a see-through title bar takes the tap on the
  // bar) is recorded as unchanged, so the next request tells the planner, from the read the step makes anyway.
  private markUnchangedTap(seen: RawScreen): void {
    const before = this.tappedOn;
    this.tappedOn = undefined;
    if (before === undefined || !sameScreen(before, seen)) {
      return;
    }
    const at = this.history.length - 1;
    const last = this.history[at];
    this.history[at] = { step: last.step, action: last.action, outcome: 'unchanged', note: last.note };
  }

  private async act(step: number, action: Action, raw: RawScreen, thought: string): Promise<StepEnd> {
    this.progress(step, 'act', action.type);
    switch (action.type) {
      case 'done': {
        this.record(step, action, 'ok', thought, raw);
        const done: TaskDone = {
          kind: 'done',
          summary: action.summary,
          displaySummary: displayText(action.summary, this.vault),
          history: this.history,
        };
        return done;
      }
      case 'fail':
        this.record(step, action, 'ok', thought, raw);
        return this.failed('agent_gave_up', action.reason);
      case 'wait':
        await this.deps.clock.sleep(action.ms);
        this.record(step, action, 'ok', thought, raw);
        return continueLoop();
      case 'open_app': {
        const opened = await this.deps.apps.open(action.app);
        await this.settle(opened);
        this.record(step, action, outcomeOf(opened), thought, raw);
        return continueLoop();
      }
      case 'type': {
        const restored = await restoreType(action, raw, this.vault, this.deps.user, this.destinations);
        if (restored.kind === 'refused') {
          this.record(step, action, 'refused', withThought(restored.code + ': ' + restored.note, thought), raw);
          return continueLoop();
        }
        const typed = await this.deps.performer.perform(restored.action);
        await this.settle(typed);
        const note = restored.note === '' ? thought : withThought(restored.note, thought);
        this.record(step, action, outcomeOf(typed), note, raw);
        return continueLoop();
      }
      default: {
        const commit = action.type === 'tap' ? this.ownerMustConfirm(action, raw) : '';
        if (commit !== '') {
          this.record(step, action, 'refused', withThought(commit, thought), raw);
          return continueLoop();
        }
        const performed = await this.deps.performer.perform(toDeviceAction(action));
        await this.settle(performed);
        this.record(step, action, outcomeOf(performed), thought, raw);
        return continueLoop();
      }
    }
  }

  // A tap on a control that commits a payment, a purchase or a deletion (commit.ts) is refused: the phone tells the
  // owner to press it, and the planner gets the refusal note ('' when the tap may go ahead).
  private ownerMustConfirm(action: TapAction, raw: RawScreen): string {
    const target = targetNode(action, raw);
    const label = target === undefined ? '' : commitLabel(target, raw);
    if (label === '') {
      return '';
    }
    const reason = OWNER_MUST_CONFIRM + ': node ' + action.target +
      ' commits a payment, a purchase or a deletion; only the owner presses it';
    const notice: RefusalNotice = {
      handle: '',
      valueType: '',
      fieldKind: '',
      app: raw.app,
      reason: reason,
      displayReason: reason,
      code: OWNER_MUST_CONFIRM,
      control: label,
    };
    this.deps.user.showRefusal(notice);
    return reason;
  }

  private async settle(outcome: ActionOutcome): Promise<void> {
    if (outcome.kind === 'ok') {
      await this.deps.clock.sleep(SETTLE_MS);
    }
  }

  // The masked screen: the observed nodes, then each line read from an image, masked with the image origin
  // (restore.ts asks the owner before typing a misread-looking IBAN from a picture).
  private async maskedScreen(seen: RawScreen, lines: RawNode[]): Promise<Screen> {
    const screen = maskScreenWith(seen, this.vault, this.words, await this.personalWords(seen), controlLabels(seen));
    for (const l of lines) {
      const origin: Origin = { app: seen.app, node: l.id, fieldKind: IMAGE_ORIGIN };
      screen.nodes.push({
        id: l.id,
        role: l.role,
        text: maskText(l.text, this.vault, this.words, origin),
        hint: '',
        bounds: l.bounds.slice(),
        flags: [],
        parent: l.parent,
      });
    }
    return screen;
  }

  // Text in the screen's large images (photos), as Text nodes under each image, one per line read, numbered after
  // the observed nodes. A line located but not read, and an image the reader cannot read (no model, capture
  // denied, an error), add nothing: the image stays as the tree shows it. Read with Blindfold off too, so the
  // comparison run is the same agent without the masking.
  private async imageLines(seen: RawScreen): Promise<RawNode[]> {
    const lines: RawNode[] = [];
    const root = seen.nodes.length > 0 ? seen.nodes[0].bounds : [];
    if (root.length !== 4) {
      return lines;
    }
    const minSide = (root[2] - root[0]) * MIN_IMAGE_SHARE;
    let nextId = 0;
    for (const n of seen.nodes) {
      nextId = Math.max(nextId, n.id + 1);
    }
    let read = 0;
    for (const n of seen.nodes) {
      const b = n.bounds;
      if (read >= MAX_IMAGES_READ || n.role !== 'Image' || b.length !== 4 || b[2] - b[0] < minSide ||
        b[3] - b[1] < minSide) {
        continue;
      }
      read++;
      const image: ImageNode = { id: n.id, bounds: b.slice() };
      const got = await this.deps.imageText.read(image);
      if (got.kind !== 'ok') {
        continue;
      }
      for (const l of got.lines) {
        if (l.text.trim() === '') {
          continue;
        }
        lines.push({
          id: nextId + lines.length,
          role: 'Text',
          text: l.text.trim(),
          hint: '',
          bounds: l.bounds.slice(),
          flags: [],
          parent: n.id,
        });
      }
    }
    return lines;
  }

  // Asks the detector about the words the rules would let through, but not about control labels (controlLabels);
  // node id -> [start, end) pairs of the words it judged personal. A detector that fails or finds nothing gives none,
  // so the rules' masking stands as it is.
  private async personalWords(raw: RawScreen): Promise<Map<number, number[]>> {
    const out = new Map<number, number[]>();
    const set: CandidateSet = candidateSet(raw, this.words);
    const labels = controlLabels(raw);
    const asked: PiiCandidate[] = [];
    for (let i = 0; i < set.candidates.length; i++) {
      if (!labels.has(set.nodes[i])) {
        asked.push(set.candidates[i]);
      }
    }
    if (asked.length === 0) {
      return out;
    }
    const judged = await this.deps.detector.detect(asked);
    if (judged.kind !== 'ok') {
      return out;
    }
    for (const v of judged.verdicts) {
      if (!v.personal || v.id < 0 || v.id >= set.candidates.length) {
        continue;
      }
      const c = set.candidates[v.id];
      const node = set.nodes[v.id];
      const pairs = out.get(node) ?? [];
      pairs.push(c.start);
      pairs.push(c.start + c.text.length);
      out.set(node, pairs);
    }
    return out;
  }

  private record(step: number, action: Action, outcome: StepOutcome, note: string, raw: RawScreen): void {
    const rec: StepRecord = { step: step, action: action, outcome: outcome, note: note };
    this.history.push(rec);
    const event: ProgressEvent = {
      step: step,
      stage: 'act',
      note: outcome,
      record: rec,
      displayNote: displayText(note, this.vault),
    };
    if (outcome !== 'invalid') {
      this.label(event, action, raw);
    }
    this.deps.user.progress(event);
  }

  // The step log's names and typed text for a validated action (an invalid one can be any JSON).
  private label(event: ProgressEvent, action: Action, raw: RawScreen): void {
    if (action.type === 'type') {
      event.displayText = displayText(action.text, this.vault);
    }
    if (action.type === 'open_app') {
      for (const a of this.apps) {
        if (a.app === action.app) {
          event.appLabel = a.label;
        }
      }
    }
    const target = targetNode(action, raw);
    if (target !== undefined) {
      const label = displayLabel(target, raw);
      if (label.length > 0) {
        event.targetLabel = label;
      }
    }
  }

  // The owner's saved values are masked on every screen and in the task. If they cannot be loaded the task runs on
  // the rules alone and the phone gets the reason (owner_secrets_unavailable | owner_secrets_failed), so it never
  // looks as if nothing was saved.
  // The remembered names and the owner's saved names, masked from the task on.
  private async loadNames(): Promise<void> {
    const owned: string[] = this.vault.ownerSecrets().filter((s: OwnerSecret) => s.kind === 'name')
      .map((s: OwnerSecret) => s.value);
    let known: string[] = [];
    if (this.deps.names !== undefined) {
      const r = await this.deps.names.remembered();
      if (r.kind === 'ok') {
        known = r.names;
      } else {
        this.progress(0, 'observe', 'name_memory_' + r.kind);
      }
    }
    this.remembered = mergeNames(known, owned, MAX_NAMES + owned.length);
    this.words = this.words.withRemembered(this.remembered);
  }

  // Names in the screen's strong slots (a name field) that are new: masked from this screen on, and stored.
  private async rememberNames(seen: RawScreen): Promise<void> {
    const lower = this.remembered.map((n: string) => n.toLowerCase());
    const fresh = capturedNames(seen, this.words).filter((n: string) => lower.indexOf(n.toLowerCase()) < 0);
    if (fresh.length === 0) {
      return;
    }
    this.remembered = mergeNames(this.remembered, fresh, MAX_NAMES + this.remembered.length);
    this.words = this.words.withRemembered(this.remembered);
    if (this.deps.names !== undefined) {
      const w = await this.deps.names.remember(fresh);
      if (w.kind !== 'ok') {
        this.progress(0, 'observe', 'name_memory_' + w.kind);
      }
    }
  }

  private async loadOwnerSecrets(): Promise<void> {
    const loaded = await this.deps.secrets.load();
    if (loaded.kind === 'ok') {
      this.vault.setOwnerSecrets(loaded.secrets);
      for (const s of loaded.secrets) {
        if (s.kind === 'detail') {
          const origin: Origin = { app: '', node: -1, fieldKind: 'owner' };
          this.vault.offerDetail(s, maskText(s.label ?? '', this.vault, this.deps.words, origin));
        }
      }
    } else {
      this.progress(0, 'observe', 'owner_secrets_' + loaded.kind);
    }
  }

  // The last event of a task: how it ended, and for the phone only what the vault hid.
  private finish(step: number, note: string): void {
    const event: ProgressEvent = { step: step, stage: 'finished', note: note, hidden: this.vault.hiddenValues() };
    this.deps.user.progress(event);
  }

  private progress(step: number, stage: ProgressStage, note: string): void {
    const event: ProgressEvent = { step: step, stage: stage, note: note };
    this.deps.user.progress(event);
  }

  private failed(cause: TaskFailCause, reason: string): TaskFailed {
    const r: TaskFailed = {
      kind: 'failed',
      cause: cause,
      reason: reason,
      displayReason: displayText(reason, this.vault),
      history: this.history,
    };
    return r;
  }

  private cancelled(): TaskCancelled {
    const r: TaskCancelled = { kind: 'cancelled', history: this.history };
    return r;
  }

  private plannerError(code: string, message: string): TaskPlannerError {
    const r: TaskPlannerError = { kind: 'planner_error', code: code, message: message, history: this.history };
    return r;
  }
}

function continueLoop(): StepDone {
  const r: StepDone = { kind: 'continue' };
  return r;
}

// A step's note when something happened besides the action: that first, then the planner's thought, cut to fit
// MAX_THOUGHT_NOTE so the planner still sees both what happened and what it had read.
function withThought(happened: string, thought: string): string {
  if (thought === '') {
    return happened.slice(0, MAX_THOUGHT_NOTE);
  }
  const room = MAX_THOUGHT_NOTE - happened.length - THOUGHT_SEPARATOR.length;
  if (room <= 0) {
    return happened.slice(0, MAX_THOUGHT_NOTE);
  }
  return happened + THOUGHT_SEPARATOR + thought.slice(0, room);
}

function sameScreen(a: RawScreen, b: RawScreen): boolean {
  if (a.app !== b.app || a.nodes.length !== b.nodes.length) {
    return false;
  }
  for (let i = 0; i < a.nodes.length; i++) {
    const x = a.nodes[i];
    const y = b.nodes[i];
    if (x.id !== y.id || x.role !== y.role || x.text !== y.text || x.hint !== y.hint || x.parent !== y.parent ||
      x.bounds.join(',') !== y.bounds.join(',') || x.flags.join(',') !== y.flags.join(',')) {
      return false;
    }
  }
  return true;
}

function outcomeOf(outcome: ActionOutcome): StepOutcome {
  return outcome.kind;
}

// The raw node an action points at, if it has a target that is on the screen.
function targetNode(action: Action, raw: RawScreen): RawNode | undefined {
  let target = -1;
  switch (action.type) {
    case 'tap':
    case 'long_press':
    case 'type':
    case 'scroll':
      target = action.target;
      break;
    default:
      return undefined;
  }
  for (const n of raw.nodes) {
    if (n.id === target) {
      return n;
    }
  }
  return undefined;
}

// tap, long_press, scroll, back and home go to the device unchanged.
function toDeviceAction(action: Action): DeviceAction {
  return action as DeviceAction;
}
