import {
  ActionOutcome,
  ApproveCommand,
  Approval,
  ApprovalDenied,
  ApprovalGranted,
  ApprovalMessage,
  ApprovalRequest,
  ProgressEvent,
  RefusalMessage,
  RefusalNotice,
  UserChannel,
} from 'blindfold_core';
import { PhoneProgressMessage } from '../bus/Messages';
import { BannerCheck } from '../bus/Banners';

// No reply from the phone in this time counts as deny.
const REPLY_TIMEOUT_MS = 120000;

// Brings the agent's own screen forward for an approval, and the app that was in front back after.
export interface ForegroundSwitch {
  // The app in front ('' if it could not be read).
  front(): Promise<string>;
  // The app that was in front ('' if it could not be read).
  bringOwn(): Promise<string>;
  // ok once `app` is in front again.
  restore(app: string): Promise<ActionOutcome>;
  // ok once `app` is in front again after the owner answered outside it (the notification shade left over it).
  uncover(app: string): Promise<ActionOutcome>;
}

type Send = (event: Object) => void;
type ApprovalWaiter = (approve: ApproveCommand | undefined) => void;

// UserChannel over the bus, speaking core's control.ts: approvals, refusals and progress go to the agent UI as
// AgentEvents; the UI's ApproveCommand / CancelCommand come back through the on* methods.
// When House Rules' banners are off, an approval brings the agent's screen to the front first, and the app that was
// in front comes back after the reply (or the timeout), so the next observe reads that app. With banners on, the UI
// asks in a banner over the app and nothing changes in front, unless the owner answers from the notification shade
// (the banner folds into it after about 5 s): the shade stays down over the app until the channel closes it.
export class BusUserChannel implements UserChannel {
  private send: Send;
  private foreground: ForegroundSwitch;
  private banners: BannerCheck;
  private cancelled: boolean = false;
  private approvalWaiters: Map<string, ApprovalWaiter> = new Map<string, ApprovalWaiter>();
  private nextRequest: number = 1;

  constructor(send: Send, foreground: ForegroundSwitch, banners: BannerCheck) {
    this.send = send;
    this.foreground = foreground;
    this.banners = banners;
  }

  onCancel(): void {
    this.cancelled = true;
    this.approvalWaiters.forEach((w: ApprovalWaiter) => w(undefined));
    this.approvalWaiters.clear();
  }

  onApprove(cmd: ApproveCommand): void {
    const w = this.approvalWaiters.get(cmd.requestId);
    if (w) {
      w(cmd);
    }
  }

  async approve(request: ApprovalRequest): Promise<Approval> {
    const denied: ApprovalDenied = { kind: 'denied' };
    if (this.cancelled) {
      return denied;
    }
    if (await this.banners.on()) {
      if (this.cancelled) {
        return denied;
      }
      const app = await this.foreground.front();
      const answer = await this.waitForApproval(request, denied);
      const uncovered = !this.cancelled && (await this.foreground.uncover(app)).kind === 'ok';
      return answer.kind === 'approved' && !uncovered ? denied : answer;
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
    const msg: PhoneProgressMessage = { kind: 'progress', step: event.step, stage: event.stage, note: event.note };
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
    if (event.hidden !== undefined) {
      msg.hidden = event.hidden;
    }
    this.send(msg);
  }

  cancelRequested(): boolean {
    return this.cancelled;
  }
}
