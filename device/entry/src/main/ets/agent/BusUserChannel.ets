import {
  ActionOutcome,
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
import { BannerCheck } from '../bus/Banners';

// No reply from the phone in this time counts as cancel (ask) or deny (approve).
const REPLY_TIMEOUT_MS = 120000;

// Brings the agent's own screen forward for a question or an approval, and the app that was in front back after.
export interface ForegroundSwitch {
  // The app that was in front ('' if it could not be read).
  bringOwn(): Promise<string>;
  // ok once `app` is in front again.
  restore(app: string): Promise<ActionOutcome>;
}

type Send = (event: Object) => void;
type AnswerWaiter = (answer: AnswerCommand | undefined) => void;
type ApprovalWaiter = (approve: ApproveCommand | undefined) => void;

// UserChannel over the bus, speaking core's control.ts: questions, approvals, refusals and progress go to the agent
// UI as AgentEvents; the UI's AnswerCommand / ApproveCommand / CancelCommand come back through the on* methods.
// A question brings the agent's screen to the front first, and the app that was in front comes back after the reply
// (or the timeout), so the next observe reads that app. An approval does the same only when House Rules' banners are
// off: with banners on, the UI asks in a banner over the app and nothing changes in front.
export class BusUserChannel implements UserChannel {
  private send: Send;
  private foreground: ForegroundSwitch;
  private banners: BannerCheck;
  private cancelled: boolean = false;
  private answerWaiter: AnswerWaiter | undefined = undefined;
  private approvalWaiters: Map<string, ApprovalWaiter> = new Map<string, ApprovalWaiter>();
  private nextRequest: number = 1;

  constructor(send: Send, foreground: ForegroundSwitch, banners: BannerCheck) {
    this.send = send;
    this.foreground = foreground;
    this.banners = banners;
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

  async ask(question: string): Promise<UserAnswer> {
    const cancelled: UserCancelled = { kind: 'cancelled' };
    if (this.cancelled) {
      return cancelled;
    }
    const front = await this.foreground.bringOwn();
    // A cancel that came while the agent's screen was opening found no question to cancel.
    if (this.cancelled) {
      return cancelled;
    }
    const answer = await this.waitForAnswer(question, cancelled);
    await this.putBack(front);
    return answer;
  }

  async approve(request: ApprovalRequest): Promise<Approval> {
    const denied: ApprovalDenied = { kind: 'denied' };
    if (this.cancelled) {
      return denied;
    }
    if (await this.banners.on()) {
      return this.cancelled ? denied : this.waitForApproval(request, denied);
    }
    const front = await this.foreground.bringOwn();
    if (this.cancelled) {
      return denied;
    }
    const approval = await this.waitForApproval(request, denied);
    const back = await this.putBack(front);
    // The value is released only into the app it was approved for: if that app did not come back, it is denied.
    if (approval.kind === 'approved' && !back) {
      return denied;
    }
    return approval;
  }

  // Reopens the app that was in front; true once it is back. After a cancel the task ends and the user stays on
  // the agent's screen.
  private async putBack(front: string): Promise<boolean> {
    if (this.cancelled) {
      return false;
    }
    return (await this.foreground.restore(front)).kind === 'ok';
  }

  private waitForAnswer(question: string, cancelled: UserCancelled): Promise<UserAnswer> {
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

  private waitForApproval(request: ApprovalRequest, denied: ApprovalDenied): Promise<Approval> {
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
    if (event.appLabel !== undefined) {
      msg.appLabel = event.appLabel;
    }
    if (event.targetLabel !== undefined) {
      msg.targetLabel = event.targetLabel;
    }
    if (event.displayNote !== undefined) {
      msg.displayNote = event.displayNote;
    }
    if (event.displayText !== undefined) {
      msg.displayText = event.displayText;
    }
    this.send(msg);
  }

  cancelRequested(): boolean {
    return this.cancelled;
  }
}
