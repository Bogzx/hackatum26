import {
  AnswerCommand,
  ApproveCommand,
  Approval,
  ApprovalDenied,
  ApprovalGranted,
  ApprovalMessage,
  ApprovalRequest,
  AskMessage,
  ProgressEvent,
  ProgressMessage,
  RefusalMessage,
  RefusalNotice,
  UserAnswer,
  UserAnswered,
  UserCancelled,
  UserChannel,
} from 'blindfold_core';

// No reply from the phone in this time counts as cancel (ask) or deny (approve).
const REPLY_TIMEOUT_MS = 120000;

type Send = (event: Object) => void;
type AnswerWaiter = (answer: AnswerCommand | undefined) => void;
type ApprovalWaiter = (approve: ApproveCommand | undefined) => void;

// UserChannel over the bus, speaking core's control.ts: questions, approvals, refusals and progress go to the agent
// UI as AgentEvents; the UI's AnswerCommand / ApproveCommand / CancelCommand come back through the on* methods.
export class BusUserChannel implements UserChannel {
  private send: Send;
  private cancelled: boolean = false;
  private answerWaiter: AnswerWaiter | undefined = undefined;
  private approvalWaiters: Map<string, ApprovalWaiter> = new Map<string, ApprovalWaiter>();
  private nextRequest: number = 1;

  constructor(send: Send) {
    this.send = send;
  }

  onCancel(): void {
    this.cancelled = true;
    if (this.answerWaiter) {
      this.answerWaiter(undefined);
    }
    this.approvalWaiters.forEach((w: ApprovalWaiter) => w(undefined));
    this.approvalWaiters.clear();
  }

  onAnswer(cmd: AnswerCommand): void {
    if (this.answerWaiter) {
      this.answerWaiter(cmd);
    }
  }

  onApprove(cmd: ApproveCommand): void {
    const w = this.approvalWaiters.get(cmd.requestId);
    if (w) {
      w(cmd);
    }
  }

  ask(question: string): Promise<UserAnswer> {
    const cancelled: UserCancelled = { kind: 'cancelled' };
    if (this.cancelled) {
      return Promise.resolve<UserAnswer>(cancelled);
    }
    return new Promise<UserAnswer>((resolve) => {
      const timer = setTimeout(() => finish(undefined), REPLY_TIMEOUT_MS);
      const finish = (answer: AnswerCommand | undefined): void => {
        clearTimeout(timer);
        this.answerWaiter = undefined;
        if (answer === undefined) {
          resolve(cancelled);
        } else {
          const a: UserAnswered = { kind: 'answer', text: answer.text };
          resolve(a);
        }
      };
      this.answerWaiter = finish;
      const msg: AskMessage = { kind: 'ask', question: question };
      this.send(msg);
    });
  }

  approve(request: ApprovalRequest): Promise<Approval> {
    const denied: ApprovalDenied = { kind: 'denied' };
    if (this.cancelled) {
      return Promise.resolve<Approval>(denied);
    }
    const requestId = String(this.nextRequest++);
    return new Promise<Approval>((resolve) => {
      const timer = setTimeout(() => finish(undefined), REPLY_TIMEOUT_MS);
      const finish = (cmd: ApproveCommand | undefined): void => {
        clearTimeout(timer);
        this.approvalWaiters.delete(requestId);
        if (cmd !== undefined && cmd.approved) {
          const g: ApprovalGranted = { kind: 'approved' };
          resolve(g);
        } else {
          resolve(denied);
        }
      };
      this.approvalWaiters.set(requestId, finish);
      const msg: ApprovalMessage = { kind: 'approval', requestId: requestId, request: request };
      this.send(msg);
    });
  }

  showRefusal(notice: RefusalNotice): void {
    const msg: RefusalMessage = { kind: 'refusal', notice: notice };
    this.send(msg);
  }

  progress(event: ProgressEvent): void {
    const msg: ProgressMessage = { kind: 'progress', step: event.step, stage: event.stage, note: event.note };
    if (event.record !== undefined) {
      msg.record = event.record;
    }
    this.send(msg);
  }

  cancelRequested(): boolean {
    return this.cancelled;
  }
}
