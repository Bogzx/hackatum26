// Restore: turn a planner `type` action (literal words + handles) into the literal text the device types,
// handle by handle under the sink policy. Literal text from the planner is typed as is.

import { classifyField, FieldKind, fieldLabel, nearestLabel } from './fieldkind';
import { ApprovalReason, ApprovalRequest, RefusalNotice, SetTextAction, UserChannel } from './ports';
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

export type RefusalCode = 'unknown_handle' | 'wrong_field' | 'denied' | 'unknown_target';

export interface RestoreRefused {
  kind: 'refused';
  code: RefusalCode;
  handle: string;
  fieldKind: string;
  note: string; // for the planner: handles and kinds only, never values
}

export type RestoreResult = Restored | RestoreRefused;

// Values that go into a first app only with the owner's yes: an injected message can lead the planner to any app
// with a field labelled for them, so the first destination is the owner's to name.
const OWNER_FIRST_APP: ValueType[] = ['IBAN', 'CARD', 'DETAIL'];

// Per value, the app it was first typed into without asking, or that the owner approved as its first app (its bound
// destination), for one task.
export class Destinations {
  private bound: Map<string, string> = new Map<string, string>();

  appOf(handle: string): string | undefined {
    return this.bound.get(handle);
  }

  // The first binding of a handle stays.
  bind(handle: string, app: string): void {
    if (!this.bound.has(handle)) {
      this.bound.set(handle, app);
    }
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
  const automatic: string[] = []; // handles typed without asking: bound to this app once the whole type is ok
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
      return refuseAndShow(user, vault, entry, field, screen.app, 'wrong_field');
    }
    if (judged.verdict === 'allow') {
      automatic.push(handle);
    } else if (asked.indexOf(entry) < 0) {
      asked.push(entry);
      reasons.push(judged.reason);
    }
    out += entry.value;
    restored.push(handle);
    i = end;
  }
  let note = '';
  if (asked.length > 0) {
    const request: ApprovalRequest = {
      reason: requestReason(reasons),
      handle: asked.map((e: VaultEntry) => e.handle).join(' '),
      valueType: sharedType(asked),
      value: out,
      fieldKind: field,
      app: screen.app,
      fieldLabel: fieldLabel(node, screen),
    };
    const approval = await user.approve(request);
    if (approval.kind === 'denied') {
      return refuseAndShow(user, vault, asked[0], field, screen.app, 'denied');
    }
    note = 'approved: the user approved typing ' + request.handle + ' into ' + article(field) + ' field';
  }
  for (const h of automatic) {
    destinations.bind(h, screen.app);
  }
  for (let k = 0; k < asked.length; k++) {
    if (reasons[k] === 'first_app') {
      destinations.bind(asked[k].handle, screen.app);
    }
  }
  const set: SetTextAction = { type: 'set_text', target: action.target, value: out };
  const ok: Restored = { kind: 'ok', action: set, restoredHandles: restored, note: note };
  return ok;
}

// The type the approval names: the values' own when they share one, else private text.
function sharedType(entries: VaultEntry[]): string {
  for (const e of entries) {
    if (e.type !== entries[0].type) {
      return 'TEXT';
    }
  }
  return entries[0].type;
}

interface Judged {
  verdict: SinkVerdict;
  reason: ApprovalReason; // why 'ask' asks
}

// The sink policy for one value in this field: its type against the field kind (an owner detail: the field kind and
// its label against the field's hint and label), but never without the owner for a value read from a password field, an IBAN read
// from a picture whose checksum fails (a likely misread: OCR confidence does not tell), in another app than its
// bound one, or an IBAN, card number or owner detail in its first app.
function verdictFor(entry: VaultEntry, field: FieldKind, fieldTexts: string[], app: string,
  destinations: Destinations): Judged {
  const verdict = entry.type === 'DETAIL' ? detailVerdict(entry.label, field, fieldTexts) : sinkVerdict(entry.type, field);
  if (verdict !== 'allow') {
    return judged(verdict, 'free_field');
  }
  if (entry.originFieldKind === 'password') {
    return judged('ask', 'secret_origin');
  }
  if (entry.originFieldKind === IMAGE_ORIGIN && entry.type === 'IBAN' && !isValidIban(entry.value)) {
    return judged('ask', 'misread');
  }
  const bound = destinations.appOf(entry.handle);
  if (bound !== undefined) {
    return bound === app ? judged('allow', 'free_field') : judged('ask', 'other_app');
  }
  return OWNER_FIRST_APP.indexOf(entry.type) >= 0 ? judged('ask', 'first_app') : judged('allow', 'free_field');
}

function judged(verdict: SinkVerdict, reason: ApprovalReason): Judged {
  const j: Judged = { verdict: verdict, reason: reason };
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
      : entry.handle + ' is ' + article(entry.type) + ' value and this is ' + article(field) + ' field';
  const notice: RefusalNotice = {
    handle: entry.handle,
    valueType: entry.type,
    fieldKind: field,
    app: app,
    reason: reason,
    displayReason: displayText(reason, vault),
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
