import {
  Action, OpenAppAction, RefusalNotice, LongPressAction, ScrollAction, StepOutcome, TapAction, TaskDone, TaskFailed,
  TaskPlannerError, TaskResult, TypeAction, WaitAction
} from '../control/Protocol';

export type AppNames = (app: string) => string;

export function describeAction(action: Action, appName: AppNames): string {
  switch (action.type) {
    case 'tap':
      return `Tap #${(action as TapAction).target}`;
    case 'long_press':
      return `Long-press #${(action as LongPressAction).target}`;
    case 'type': {
      const typed = action as TypeAction;
      return `Type ${typed.text} into #${typed.target}`;
    }
    case 'scroll': {
      const scroll = action as ScrollAction;
      return scroll.target < 0 ? `Scroll ${scroll.direction}` : `Scroll #${scroll.target} ${scroll.direction}`;
    }
    case 'back':
      return 'Go back';
    case 'home':
      return 'Go to the home screen';
    case 'open_app':
      return `Open ${appName((action as OpenAppAction).app)}`;
    case 'wait':
      return `Wait ${(action as WaitAction).ms} ms`;
    case 'ask_user':
      return 'Ask you a question';
    case 'done':
      return 'Finish the task';
    case 'fail':
      return 'Give up';
    default:
      return 'Unknown action';
  }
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

function valueName(type: string): string {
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
      return 'an unknown field';
  }
}

export function refusalTitle(notice: RefusalNotice): string {
  const value = valueName(notice.valueType);
  return `Blocked: ${value} into ${fieldName(notice.fieldKind)}`;
}

export type Tone = 'success' | 'neutral' | 'danger';

export class ResultView {
  readonly kind: string;
  readonly tone: Tone;
  readonly title: string;
  readonly detail: string;

  constructor(kind: string, tone: Tone, title: string, detail: string) {
    this.kind = kind;
    this.tone = tone;
    this.title = title;
    this.detail = detail;
  }
}

function plannerTitle(code: string): string {
  switch (code) {
    case 'unavailable':
      return 'Gateway not reachable';
    case 'llm_timeout':
      return 'The model took too long';
    case 'llm_failed':
      return 'The model call failed';
    case 'invalid_plan':
      return 'The model sent an unusable plan';
    case 'spend_cap':
      return 'Spending limit reached';
    case 'bad_request':
      return 'The gateway rejected the request';
    default:
      return 'Planning failed';
  }
}

export function describeResult(result: TaskResult): ResultView {
  switch (result.kind) {
    case 'done':
      return new ResultView(result.kind, 'success', 'Task finished', (result as TaskDone).summary);
    case 'cancelled':
      return new ResultView(result.kind, 'neutral', 'Task cancelled', '');
    case 'step_limit':
      return new ResultView(result.kind, 'danger', 'Stopped at the step limit', 'The task is not finished.');
    case 'planner_error': {
      const error = result as TaskPlannerError;
      return new ResultView(result.kind, 'danger', plannerTitle(error.code), error.message);
    }
    default: {
      const failed = result as TaskFailed;
      let title = 'The agent gave up';
      if (failed.cause === 'observe_failed') {
        title = 'Could not read the screen';
      } else if (failed.cause === 'invalid_actions') {
        title = 'Three invalid steps in a row';
      }
      return new ResultView(result.kind, 'danger', title, failed.reason);
    }
  }
}
