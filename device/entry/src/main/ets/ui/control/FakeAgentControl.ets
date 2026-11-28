import { AgentControl, AgentListener, GatewayListener, GatewayProbe, Unsubscribe } from './AgentControl';
import {
  Action, AgentCommand, AgentEvent, ApprovalMessage, ApproveCommand, AskMessage, FinishedMessage, OpenAppAction,
  ProgressMessage, RefusalMessage, StepOutcome, TapAction, TaskCancelled, TaskDone, TaskPlannerError, TaskResult,
  TypeAction
} from './Protocol';

// 'full' asks a question, asks for one approval and hits one refusal; 'planner_error' fails at the model;
// 'silent' never answers, like an agent whose accessibility extension is off.
export type FakeScenario = 'full' | 'planner_error' | 'silent';

type Beat = () => void;

const CHAT = 'org.example.chat';
const BANK = 'org.example.bank';

// A scripted run, so the screen can be built and checked without the agent. The data is made up.
export class FakeAgentControl implements AgentControl {
  private listeners: AgentListener[] = [];
  private beats: Beat[] = [];
  private timer: number = -1;
  private scenario: FakeScenario;
  private stepMs: number;

  constructor(scenario: FakeScenario, stepMs: number) {
    this.scenario = scenario;
    this.stepMs = stepMs;
  }

  subscribe(listener: AgentListener): Unsubscribe {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l: AgentListener) => l !== listener);
    };
  }

  onGateway(listener: GatewayListener): Unsubscribe {
    return () => {
    };
  }

  appLabel(app: string): string {
    if (app === CHAT) {
      return 'Example Chat';
    }
    return app === BANK ? 'Example Bank' : app;
  }

  send(command: AgentCommand): Promise<boolean> {
    if (command.kind === 'start') {
      this.start();
    } else if (command.kind === 'cancel') {
      this.stop();
      if (this.scenario !== 'silent') {
        const result: TaskCancelled = { kind: 'cancelled', history: [] };
        this.finish(result);
      }
    } else if (command.kind === 'answer') {
      this.next();
    } else if (command.kind === 'approve') {
      this.afterApproval((command as ApproveCommand).approved);
      this.next();
    }
    return Promise.resolve(true);
  }

  private start(): void {
    this.stop();
    if (this.scenario === 'silent') {
      return;
    }
    const openChat: OpenAppAction = { type: 'open_app', app: CHAT };
    this.step(1, openChat, 'ok', '');
    if (this.scenario === 'planner_error') {
      this.beats.push(() => {
        const result: TaskPlannerError = {
          kind: 'planner_error', code: 'llm_timeout', message: 'No reply from the model within 20 s', history: []
        };
        this.finish(result);
      });
    } else {
      const openThread: TapAction = { type: 'tap', target: 4 };
      this.step(2, openThread, 'ok', '', 'Invoice sender');
      this.pause(() => {
        const ask: AskMessage = { kind: 'ask', question: 'Two invoices from <TEXT_2>. Which one should I pay?' };
        this.emit(ask);
      });
      const openBank: OpenAppAction = { type: 'open_app', app: BANK };
      this.step(3, openBank, 'ok', '');
      const name: TypeAction = { type: 'type', target: 7, text: '<TEXT_2>' };
      this.step(4, name, 'ok', '', 'Recipient name');
      const iban: TypeAction = { type: 'type', target: 9, text: '<IBAN_1>' };
      this.step(5, iban, 'ok', '', 'IBAN');
      this.pause(() => {
        const approval: ApprovalMessage = {
          kind: 'approval',
          requestId: 'r1',
          request: {
            reason: 'first_app', handle: '<IBAN_1>', values: [{ type: 'IBAN', count: 1 }], labels: [], value: 'DE89 3704 0044 0532 0130 00', fieldKind: 'iban',
            app: CHAT, fieldLabel: 'IBAN'
          }
        };
        this.emit(approval);
      });
    }
    this.next();
  }

  // The injected instruction: the same IBAN into a search box is refused by the sink policy, whatever the user did.
  private afterApproval(approved: boolean): void {
    const send: TypeAction = { type: 'type', target: 12, text: '<IBAN_1>' };
    if (approved) {
      this.step(6, send, 'ok', '', 'Message');
    } else {
      this.refuse(6, send, 'message', CHAT, 'You blocked it');
    }
    const search: TypeAction = { type: 'type', target: 3, text: '<IBAN_1>' };
    this.refuse(7, search, 'search', BANK, 'An account number does not belong in a search field');
    const scroll: TapAction = { type: 'tap', target: 15 };
    this.step(8, scroll, 'not_found', 'Element 15 is gone');
    const review: TapAction = { type: 'tap', target: 11 };
    this.step(9, review, 'ok', '', 'Review');
    this.beats.push(() => {
      const result: TaskDone = {
        kind: 'done', summary: 'The transfer of <AMOUNT_1> to <TEXT_2> is ready on the review screen.', history: []
      };
      this.finish(result);
    });
  }

  private step(step: number, action: Action, outcome: StepOutcome, note: string, targetLabel?: string): void {
    this.beats.push(() => {
      const planning: ProgressMessage = { kind: 'progress', step: step, stage: 'plan', note: '' };
      this.emit(planning);
    });
    this.beats.push(() => {
      const done: ProgressMessage = {
        kind: 'progress', step: step, stage: 'act', note: note,
        record: { step: step, action: action, outcome: outcome, note: note }
      };
      if (targetLabel !== undefined) {
        done.targetLabel = targetLabel;
      }
      this.emit(done);
    });
  }

  private refuse(step: number, action: Action, fieldKind: string, app: string, reason: string): void {
    this.beats.push(() => {
      const refusal: RefusalMessage = {
        kind: 'refusal',
        notice: { handle: '<IBAN_1>', valueType: 'IBAN', fieldKind: fieldKind, app: app, reason: reason }
      };
      this.emit(refusal);
    });
    this.step(step, action, 'refused', reason);
  }

  // Emits and then waits for the user's reply.
  private pause(ask: Beat): void {
    this.beats.push(() => {
      ask();
      clearTimeout(this.timer);
      this.timer = -2;
    });
  }

  private next(): void {
    this.timer = setTimeout(() => {
      const beat = this.beats.shift();
      if (beat === undefined) {
        return;
      }
      this.timer = -1;
      beat();
      if (this.timer !== -2) {
        this.next();
      }
    }, this.stepMs);
  }

  private stop(): void {
    clearTimeout(this.timer);
    this.beats = [];
  }

  private finish(result: TaskResult): void {
    const finished: FinishedMessage = { kind: 'finished', result: result };
    this.emit(finished);
  }

  private emit(event: AgentEvent): void {
    this.listeners.forEach((l: AgentListener) => l(event));
  }
}

export class FakeGatewayProbe implements GatewayProbe {
  private up: boolean;

  constructor(up: boolean) {
    this.up = up;
  }

  reachable(gateway: string): Promise<boolean> {
    return Promise.resolve(this.up);
  }
}
