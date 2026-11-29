import {
  Action, ApprovalValue, HiddenCounts, HiddenValue, OpenAppAction, RefusalNotice, LongPressAction, ScrollAction, StepOutcome, TapAction, TaskDone,
  TaskFailCause, TaskFailed, TaskPlannerError, TaskResult, TypeAction, WaitAction
} from '../control/Protocol';
import { Strings } from '../strings';

export type AppNames = (app: string) => string;

// The node's real name when the agent sent one, else its number on the screen.
function targetName(id: number, label: string | undefined): string {
  return label === undefined || label.length === 0 ? `#${id}` : label;
}

// `targetLabel`, `appLabel` and `displayText` (the typed text with the real values) are the progress message's
// display copies, shown on the phone only.
export function describeAction(action: Action, appName: AppNames, targetLabel?: string, appLabel?: string,
  displayText?: string): string {
  switch (action.type) {
    case 'tap':
      return `Tap ${targetName((action as TapAction).target, targetLabel)}`;
    case 'long_press':
      return `Long-press ${targetName((action as LongPressAction).target, targetLabel)}`;
    case 'type': {
      const typed = action as TypeAction;
      return `Type ${displayText ?? typed.text} into ${targetName(typed.target, targetLabel)}`;
    }
    case 'scroll': {
      const scroll = action as ScrollAction;
      return scroll.target < 0 ? `Scroll ${scroll.direction}`
        : `Scroll ${targetName(scroll.target, targetLabel)} ${scroll.direction}`;
    }
    case 'back':
      return 'Go back';
    case 'home':
      return 'Go to the home screen';
    case 'open_app':
      return `Open ${appLabel === undefined || appLabel.length === 0 ? appName((action as OpenAppAction).app) : appLabel}`;
    case 'wait':
      return `Wait ${(action as WaitAction).ms / 1000} s`;
    case 'done':
      return 'Finish the task';
    case 'fail':
      return 'Give up';
    default:
      return 'Unknown action';
  }
}

// What the cloud wrote for a type step, when the phone typed something else (its placeholders filled in); ''
// otherwise.
export function cloudSaw(action: Action, displayText?: string): string {
  if (action.type !== 'type' || displayText === undefined) {
    return '';
  }
  const text = (action as TypeAction).text;
  return text === displayText ? '' : `cloud saw ${text}`;
}

export function outcomeLabel(outcome: StepOutcome): string {
  switch (outcome) {
    case 'ok':
      return 'Done';
    case 'refused':
      return 'Blocked';
    case 'not_found':
      return 'Not found';
    case 'invalid':
      return 'Invalid';
    default:
      return 'Failed';
  }
}

export function valueName(type: string): string {
  switch (type) {
    case 'IBAN':
      return 'IBAN';
    case 'EMAIL':
      return 'email address';
    case 'PHONE':
      return 'phone number';
    case 'CARD':
      return 'card number';
    case 'AMOUNT':
      return 'amount';
    case 'DATE':
      return 'date';
    case 'NUM':
      return 'number';
    case 'URL':
      return 'link';
    case 'DETAIL':
      return 'saved detail';
    default:
      return 'private text';
  }
}

export function fieldName(kind: string): string {
  switch (kind) {
    case 'iban':
    case 'account':
      return 'an account field';
    case 'name':
    case 'recipient':
      return 'a name field';
    case 'amount':
      return 'an amount field';
    case 'address':
      return 'an address field';
    case 'email':
      return 'an email field';
    case 'phone':
      return 'a phone field';
    case 'date':
      return 'a date field';
    case 'message':
    case 'free-text':
      return 'a message field';
    case 'search':
      return 'a search field';
    case 'password':
      return 'a password field';
    default:
      return 'this field';
  }
}

// The approval dialog's "Into" line: the field's label, with its kind when the phone knows it.
export function intoField(label: string, fieldKind: string): string {
  const kind = fieldName(fieldKind);
  if (label.length === 0) {
    return kind;
  }
  return kind === 'this field' ? `"${label}"` : `"${label}", ${kind}`;
}

// Every type the approval releases, with its count when more than one: "IBAN", "2 IBANs and card number".
export function valuesName(values: ApprovalValue[]): string {
  const parts: string[] = values.map((v: ApprovalValue): string => {
    const name = valueName(v.type);
    return v.count === 1 ? name : `${v.count} ${name}${name.endsWith('s') ? 'es' : 's'}`;
  });
  if (parts.length <= 1) {
    return parts.join('');
  }
  return `${parts.slice(0, parts.length - 1).join(', ')} and ${parts[parts.length - 1]}`;
}

function totalCount(values: ApprovalValue[]): number {
  let n = 0;
  for (const v of values) {
    n += v.count;
  }
  return n;
}

// The approval dialog's question: which values, into what.
export function approvalTitle(values: ApprovalValue[], fieldKind: string): string {
  const these = totalCount(values) === 1 ? 'this ' : '';
  return `Type ${these}${valuesName(values)} into ${fieldName(fieldKind)}?`;
}

// The question when an IBAN or card number would go into an app for the first time in the task: which app.
export function firstAppTitle(values: ApprovalValue[], appName: string): string {
  return `${Strings.title}: type your ${valuesName(values)} into ${appName}?`;
}

// The same question in House Rules' banner, under the House Rules title, with the labels of the owner details a yes
// lets in (the dialog's Details line), since the banner has no other place for them.
export function firstAppQuestion(values: ApprovalValue[], appName: string, labels: string[]): string {
  const question = `Type your ${valuesName(values)} into ${appName}?`;
  return labels.length === 0 ? question : `${question} Details: ${labels.join(', ')}`;
}

// A refusal's reason as a sentence.
export function sentence(words: string): string {
  return words.length === 0 ? '' : words.charAt(0).toUpperCase() + words.slice(1);
}

// Why a value was kept out of a field, in plain words. A wrong field is said from the kinds; a refusal for another
// reason (not approved, a misread IBAN) keeps core's sentence, which has the real value for this screen.
export function refusalReason(notice: RefusalNotice): string {
  if (notice.code === 'owner_must_confirm') {
    return 'It pays, buys or deletes, so the agent leaves it to you.';
  }
  if (notice.code === 'wrong_field') {
    return `${sentence(valueName(notice.valueType))} does not go into ${fieldName(notice.fieldKind)}.`;
  }
  return sentence(notice.displayReason ?? notice.reason);
}

export function refusalTitle(notice: RefusalNotice): string {
  if (notice.code === 'owner_must_confirm') {
    return `Only you can press ${notice.control ?? 'this button'}`;
  }
  const value = valueName(notice.valueType);
  return `Blocked: ${value} into ${fieldName(notice.fieldKind)}`;
}

// `protected`: a value was kept from being typed. That is the good outcome, but not the same claim as `success`.
export type Tone = 'success' | 'protected' | 'neutral' | 'danger';

export class ResultView {
  readonly kind: string;
  readonly tone: Tone;
  readonly title: string;
  readonly detail: string;
  readonly hidden: string; // what masked values beyond the rules; '' when there is nothing to say

  constructor(kind: string, tone: Tone, title: string, detail: string, hidden: string = '') {
    this.kind = kind;
    this.tone = tone;
    this.title = title;
    this.detail = detail;
    this.hidden = hidden;
  }
}

function plannerTitle(code: string): string {
  switch (code) {
    case 'unavailable':
      return 'Cloud planner not reachable';
    case 'llm_timeout':
      return 'The model took too long';
    case 'llm_failed':
      return 'The model call failed';
    case 'invalid_plan':
      return 'The model sent an unusable plan';
    case 'spend_cap':
      return 'Spending limit reached';
    case 'bad_request':
      return 'The cloud planner rejected the request';
    default:
      return 'Planning failed';
  }
}

function failedTitle(cause: TaskFailCause): string {
  switch (cause) {
    case 'agent_gave_up':
      return 'The agent gave up';
    case 'observe_failed':
      return 'Could not read the screen';
    case 'invalid_actions':
      return 'Three invalid steps in a row';
    case 'apps_unavailable':
      return 'Could not list the apps';
    default:
      return 'The task failed';
  }
}

// What the owner can do about a failure. The error's own message is for the logs and the panel, not for this screen.
function plannerAdvice(code: string): string {
  switch (code) {
    case 'unavailable':
      return 'Check that the cloud planner is running, then start again.';
    case 'invalid_plan':
      return 'Start the task again, or word it differently.';
    case 'spend_cap':
      return 'No more model calls until the limit is raised.';
    case 'bad_request':
      return 'The app and the cloud planner may be different versions.';
    default:
      return 'Start the task again.';
  }
}

function failedAdvice(cause: TaskFailCause): string {
  switch (cause) {
    case 'observe_failed':
      return 'Leave the agent to work in the other app, then start again.';
    case 'invalid_actions':
      return 'Start the task again, or word it differently.';
    default:
      return 'Start the task again.';
  }
}

// The summary and a give-up reason are the planner's own claim, which House Rules doesn't check.
function agentSays(words: string): string {
  return words.length === 0 ? '' : `The agent says: ${words}`;
}

// What the phone did about the refused values: `byYou` of the `blocked` refusals were the owner's own Block.
function blockedTitle(blocked: number, byYou: number): string {
  const who = byYou === blocked ? 'You' : 'House Rules';
  return `${who} blocked ${blocked} ${blocked === 1 ? 'attempt' : 'attempts'}. Nothing was typed there.`;
}

// "2 hidden by the on-device model · 1 read from a photo", leaving out what is 0.
export function hiddenLine(counts: HiddenCounts | undefined): string {
  const parts: string[] = [];
  if (counts !== undefined && counts.model > 0) {
    parts.push(`${counts.model} hidden by the on-device model`);
  }
  if (counts !== undefined && counts.image > 0) {
    parts.push(`${counts.image} read from a photo`);
  }
  return parts.join(' · ');
}

// `blocked` counts this task's refusals: values House Rules' policy or the owner (`byYou`) kept from being typed.
// With any, the card leads with that in the `protected` tone, whatever the end; the planner's words or the failure
// come second.
export function describeResult(result: TaskResult, blocked: number, byYou: number,
  hidden?: HiddenCounts): ResultView {
  const view = describeEnd(result);
  const line = hiddenLine(hidden);
  if (blocked === 0) {
    return new ResultView(view.kind, view.tone, view.title, view.detail, line);
  }
  const title = blockedTitle(blocked, byYou);
  if (result.kind === 'done') {
    return new ResultView(view.kind, 'protected', title, view.detail, line);
  }
  const detail = view.detail.length === 0 ? view.title : `${view.title}. ${view.detail}`;
  return new ResultView(view.kind, 'protected', title, detail, line);
}

function describeEnd(result: TaskResult): ResultView {
  switch (result.kind) {
    case 'done': {
      // The display copies hold the real values: this screen is the owner's phone.
      const done = result as TaskDone;
      return new ResultView(result.kind, 'success', 'Task finished', agentSays(done.displaySummary ?? done.summary));
    }
    case 'cancelled':
      return new ResultView(result.kind, 'neutral', 'Task cancelled', '');
    case 'step_limit':
      return new ResultView(result.kind, 'danger', 'Stopped at the step limit', 'The task is not finished.');
    case 'planner_error': {
      const error = result as TaskPlannerError;
      return new ResultView(result.kind, 'danger', plannerTitle(error.code), plannerAdvice(error.code));
    }
    default: {
      const failed = result as TaskFailed;
      return new ResultView(result.kind, 'danger', failedTitle(failed.cause),
        failed.cause === 'agent_gave_up' ? agentSays(failed.displayReason ?? failed.reason) :
        failedAdvice(failed.cause));
    }
  }
}

// The hidden values for the vault list: what identifies the owner first (IBAN, card, phone, email, address), then
// text (names and the like), then the numbers, amounts and dates that are masked too but mean least. Stable: the
// order the task hid them in stays within a group.
function hiddenRank(type: string): number {
  switch (type) {
    case 'IBAN':
    case 'CARD':
    case 'PHONE':
    case 'EMAIL':
    case 'ADDRESS':
    case 'NAME':
    case 'DETAIL':
      return 0;
    case 'TEXT':
      return 1;
    default:
      return 2;
  }
}

export function orderedHidden(values: HiddenValue[]): HiddenValue[] {
  return values.map((v: HiddenValue, i: number) => [v, i] as [HiddenValue, number])
    .sort((a: [HiddenValue, number], b: [HiddenValue, number]) =>
      hiddenRank(a[0].type) - hiddenRank(b[0].type) || a[1] - b[1])
    .map((p: [HiddenValue, number]) => p[0]);
}
