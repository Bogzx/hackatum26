// Restore: turn a planner `type` action (literal words + handles) into the literal text the device types,
// handle by handle under the sink policy. Literal text from the planner is typed as is.

import { classifyField, FieldKind, fieldLabel, nearestLabel } from './fieldkind';
import { ApprovalReason, ApprovalRequest, ApprovalValue, RefusalNotice, SetTextAction, UserChannel } from './ports';
import { RawNode, RawScreen } from './result';
import { isValidIban } from './rules';
import { ValueType } from './rules/span';
import { detailVerdict, sinkVerdict, SinkVerdict } from './sink';
import { handleEndAt } from './validate';
import { Vault, VaultEntry } from './vault';
import { TypeAction } from './wire';

export interface Restored {
  kind: 'ok';
  action: SetTextAction;
  restoredHandles: string[];
  note: string; // for the planner and the recordings: the approval the owner gave, '' when none was asked
}

// The origin kind of a value read from a picture on the screen (on-device OCR, possibly misread).
export const IMAGE_ORIGIN: string = 'image';

export type RefusalCode = 'unknown_handle' | 'wrong_field' | 'misread' | 'denied' | 'unknown_target';

export interface RestoreRefused {
  kind: 'refused';
  code: RefusalCode;
  handle: string;
  fieldKind: string;
  note: string; // for the planner: handles and kinds only, never values
}

export type RestoreResult = Restored | RestoreRefused;

// Values that go into an app only with the owner's yes, once for each app: an injected message can lead the planner
// to any app with a field labelled for them, so each destination is the owner's to name.
const OWNER_PER_APP: ValueType[] = ['IBAN', 'CARD', 'DETAIL'];

// The task's origin kind for a value the owner wrote into the task text (masker's maskTask).
const TASK_ORIGIN: string = 'task';

// Per value, the apps the owner allowed it into, and the apps the owner said no to, for one task.
export class Destinations {
  private allowed: Map<string, string[]> = new Map<string, string[]>();
  private denied: Map<string, string[]> = new Map<string, string[]>();

  denies(handle: string, app: string): boolean {
    const apps = this.denied.get(handle);
    return apps !== undefined && apps.indexOf(app) >= 0;
  }

  deny(handle: string, app: string): void {
    const apps = this.denied.get(handle) ?? [];
    if (apps.indexOf(app) < 0) {
      apps.push(app);
    }
    this.denied.set(handle, apps);
  }

  allows(handle: string, app: string): boolean {
    const apps = this.allowed.get(handle);
    return apps !== undefined && apps.indexOf(app) >= 0;
  }

  // The apps the value is allowed into, in the order the owner allowed them.
  appsOf(handle: string): string[] {
    return (this.allowed.get(handle) ?? []).slice();
  }

  allow(handle: string, app: string): void {
    const apps = this.allowed.get(handle) ?? [];
    if (apps.indexOf(app) < 0) {
      apps.push(app);
    }
    this.allowed.set(handle, apps);
  }
}

export async function restoreType(
  action: TypeAction,
  screen: RawScreen,
  vault: Vault,
  user: UserChannel,
  destinations: Destinations,
): Promise<RestoreResult> {
  const node = findNode(screen, action.target);
  if (node === undefined) {
    return refused('unknown_target', '', 'unknown', 'target ' + action.target + ' is not on the screen');
  }
  const field: FieldKind = classifyField(node, screen);
  const fieldTexts: string[] = [node.hint, nearestLabel(node, screen)];
  const text = action.text;
  // Every value is checked before anything is asked, so a refused value is refused without a question, and the
  // values the field needs the owner for are asked about in one dialog.
  let out = '';
  const restored: string[] = [];
  const asked: VaultEntry[] = [];
  const reasons: ApprovalReason[] = []; // reasons[k] for asked[k]
  let i = 0;
  while (i < text.length) {
    const end = handleEndAt(text, i);
    if (end === i) {
      out += text.charAt(i);
      i++;
      continue;
    }
    const handle = text.substring(i, end);
    const hit = vault.lookup(handle);
    if (hit.kind === 'not_found') {
      return refused('unknown_handle', handle, field, handle + ' is not in the vault');
    }
    const entry = hit.entry;
    const judged = verdictFor(entry, field, fieldTexts, screen.app, destinations);
    if (judged.verdict === 'refuse') {
      return refuseAndShow(user, vault, entry, field, screen.app, judged.code);
    }
    if (judged.verdict === 'ask' && asked.indexOf(entry) < 0) {
      asked.push(entry);
      reasons.push(judged.reason);
    }
    out += entry.value;
    restored.push(handle);
    i = end;
  }
  let note = '';
  if (asked.length > 0) {
    // The owner's details go into an app together: the first question for one names them all, and its answer holds
    // for every one of them in this app for the task.
    if (asked.some((e: VaultEntry) => e.type === 'DETAIL')) {
      for (const h of vault.handles()) {
        const other = vault.lookup(h);
        if (other.kind === 'ok' && other.entry.type === 'DETAIL' && asked.indexOf(other.entry) < 0 &&
          !destinations.allows(h, screen.app) && !destinations.denies(h, screen.app)) {
          asked.push(other.entry);
        }
      }
    }
    const request: ApprovalRequest = {
      reason: requestReason(reasons),
      handle: asked.map((e: VaultEntry) => e.handle).join(' '),
      values: countByType(asked),
      labels: asked.filter((e: VaultEntry) => e.type === 'DETAIL').map((e: VaultEntry) => e.label),
      value: out,
      fieldKind: field,
      app: screen.app,
      fieldLabel: fieldLabel(node, screen),
    };
    const approval = await user.approve(request);
    if (approval.kind === 'denied') {
      for (const e of asked) {
        if (e.type === 'DETAIL') {
          destinations.deny(e.handle, screen.app);
        }
      }
      return refuseAndShow(user, vault, asked[0], field, screen.app, 'denied');
    }
    note = 'approved: the user approved typing ' + request.handle + ' into ' + article(field) + ' field';
  }
  for (const e of asked) {
    destinations.allow(e.handle, screen.app);
  }
  const set: SetTextAction = { type: 'set_text', target: action.target, value: out };
  const ok: Restored = { kind: 'ok', action: set, restoredHandles: restored, note: note };
  return ok;
}

// The values the approval names: each type once, with how many of the asked values have it.
function countByType(entries: VaultEntry[]): ApprovalValue[] {
  const out: ApprovalValue[] = [];
  for (const e of entries) {
    let k = 0;
    while (k < out.length && out[k].type !== e.type) {
      k++;
    }
    if (k === out.length) {
      const v: ApprovalValue = { type: e.type, count: 1 };
      out.push(v);
    } else {
      out[k].count++;
    }
  }
  return out;
}

interface Judged {
  verdict: SinkVerdict;
  reason: ApprovalReason; // why 'ask' asks
  code: RefusalCode; // why 'refuse' refuses
}

// The sink policy for one value in this field. The field kind decides first (an owner detail: its label against the
// field's hint and label). A field no kind vouches for (free text, search, password, unknown) takes only a value the
// owner wrote into the task, or a password-field value into a password field; any other value is refused there. An
// IBAN read from a picture whose checksum fails is refused (a likely misread: OCR confidence does not tell). The
// owner is asked before a password-field value, an IBAN, a card number or an owner detail goes into an app they have
// not allowed it into yet.
function verdictFor(entry: VaultEntry, field: FieldKind, fieldTexts: string[], app: string,
  destinations: Destinations): Judged {
  const secret = entry.originFieldKind === 'password';
  const verdict = entry.type === 'DETAIL' ? detailVerdict(entry.label, field, fieldTexts) : sinkVerdict(entry.type, field);
  if (verdict === 'refuse') {
    return refuse('wrong_field');
  }
  if (verdict === 'ask' && !(secret ? field === 'password' : entry.originFieldKind === TASK_ORIGIN)) {
    return refuse('wrong_field');
  }
  if (entry.originFieldKind === IMAGE_ORIGIN && entry.type === 'IBAN' && !isValidIban(entry.value)) {
    return refuse('misread');
  }
  if (secret) {
    return perApp(entry, app, destinations, 'secret_origin');
  }
  if (OWNER_PER_APP.indexOf(entry.type) >= 0) {
    return perApp(entry, app, destinations, 'first_app');
  }
  return judged('allow', 'first_app', 'wrong_field');
}

function perApp(entry: VaultEntry, app: string, destinations: Destinations, reason: ApprovalReason): Judged {
  if (destinations.denies(entry.handle, app)) {
    return refuse('denied');
  }
  return destinations.allows(entry.handle, app) ? judged('allow', reason, 'wrong_field') : judged('ask', reason, 'wrong_field');
}

function refuse(code: RefusalCode): Judged {
  return judged('refuse', 'first_app', code);
}

function judged(verdict: SinkVerdict, reason: ApprovalReason, code: RefusalCode): Judged {
  const j: Judged = { verdict: verdict, reason: reason, code: code };
  return j;
}

// One dialog for every value asked about: 'first_app' only when that is the reason for all of them.
function requestReason(reasons: ApprovalReason[]): ApprovalReason {
  for (const r of reasons) {
    if (r !== 'first_app') {
      return r;
    }
  }
  return 'first_app';
}

// The phone's copy of a text with handles (a summary, a reason, a note): every handle the vault knows becomes its
// value. Only for the owner's own screen; whatever goes into a PlanRequest keeps the handles.
export function displayText(text: string, vault: Vault): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const end = handleEndAt(text, i);
    if (end === i) {
      out += text.charAt(i);
      i++;
      continue;
    }
    const hit = vault.lookup(text.substring(i, end));
    out += hit.kind === 'ok' ? hit.entry.value : text.substring(i, end);
    i = end;
  }
  return out;
}

function refuseAndShow(user: UserChannel, vault: Vault, entry: VaultEntry, field: FieldKind, app: string,
  code: RefusalCode): RestoreRefused {
  const reason =
    code === 'denied'
      ? 'the user did not approve typing ' + entry.handle + ' into ' + article(field) + ' field'
      : code === 'misread'
        ? entry.handle + ' was read from a picture and fails the IBAN checksum'
        : entry.handle + ' is ' + article(entry.type) + ' value and this is ' + article(field) + ' field';
  const notice: RefusalNotice = {
    handle: entry.handle,
    valueType: entry.type,
    fieldKind: field,
    app: app,
    reason: reason,
    displayReason: displayText(reason, vault),
    code: code,
  };
  user.showRefusal(notice);
  return refused(code, entry.handle, field, reason);
}

// The word with "a" or "an". The words are value types and field kinds: "an" before a vowel sound ("an IBAN",
// "an unknown field"), "a URL".
function article(word: string): string {
  const w = word.toLowerCase();
  return 'aeio'.indexOf(w.charAt(0)) >= 0 || w.startsWith('un') ? 'an ' + word : 'a ' + word;
}

function refused(code: RefusalCode, handle: string, field: string, note: string): RestoreRefused {
  const r: RestoreRefused = { kind: 'refused', code: code, handle: handle, fieldKind: field, note: note };
  return r;
}

function findNode(screen: RawScreen, id: number): RawNode | undefined {
  for (const n of screen.nodes) {
    if (n.id === id) {
      return n;
    }
  }
  return undefined;
}
