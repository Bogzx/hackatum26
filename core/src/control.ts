// Messages between the agent app UI and the agent host (the accessibility extension that runs runTask).
// They cross processes, so every variant is a plain JSON-serialisable interface tagged with `kind`.

import { ApprovalRequest, ProgressStage, RefusalNotice } from './ports';
import { TaskResult } from './result';
import { Blindfold, StepRecord } from './wire';

export interface StartCommand {
  kind: 'start';
  task: string;
  blindfold: Blindfold;
  gateway: string; // base URL, e.g. http://10.0.2.2:8110
}

export interface CancelCommand {
  kind: 'cancel';
}

export interface AnswerCommand {
  kind: 'answer';
  text: string;
}

export interface ApproveCommand {
  kind: 'approve';
  requestId: string;
  approved: boolean;
}

export type AgentCommand = StartCommand | CancelCommand | AnswerCommand | ApproveCommand;

export interface ProgressMessage {
  kind: 'progress';
  step: number;
  stage: ProgressStage;
  note: string;
  record?: StepRecord;
  appLabel?: string; // ProgressEvent's display fields: shown on the phone, never sent to the cloud
  targetLabel?: string;
  displayNote?: string;
  displayText?: string;
}

export interface AskMessage {
  kind: 'ask';
  question: string;
}

export interface ApprovalMessage {
  kind: 'approval';
  requestId: string;
  request: ApprovalRequest;
}

export interface RefusalMessage {
  kind: 'refusal';
  notice: RefusalNotice;
}

export interface FinishedMessage {
  kind: 'finished';
  result: TaskResult;
}

export type AgentEvent = ProgressMessage | AskMessage | ApprovalMessage | RefusalMessage | FinishedMessage;
