// Restore: turn a planner `type` action (literal words + handles) into the literal text the device types,
// handle by handle under the sink policy. Literal text from the planner is typed as is.

import { classifyField, FieldKind, fieldLabel, nearestLabel } from './fieldkind';
import { ApprovalRequest, RefusalNotice, SetTextAction, UserChannel } from './ports';
import { RawNode, RawScreen } from './result';
import { isValidIban } from './rules';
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

// Per value, the app it was first typed into without asking (its bound destination), for one task.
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
    const verdict = verdictFor(entry, field, fieldTexts, screen.app, destinations);
    if (verdict === 'refuse') {
      return refuseAndShow(user, vault, entry, field, screen.app, 'wrong_field');
    }
    if (verdict === 'allow') {
      automatic.push(handle);
    } else if (asked.indexOf(entry) < 0) {
      asked.push(entry);
    }
    out += entry.value;
    restored.push(handle);
    i = end;
  }
  let note = '';
  if (asked.length > 0) {
    const request: ApprovalRequest = {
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

// The sink policy for one value in this field: its type against the field kind (an owner detail: its label against
// the field's hint and label), but never without the owner for a value read from a password field, an IBAN read
// from a picture whose checksum fails (a likely misread: OCR confidence does not tell), or in another app than the
// one it was first typed into without asking.
function verdictFor(entry: VaultEntry, field: FieldKind, fieldTexts: string[], app: string,
  destinations: Destinations): SinkVerdict {
  const verdict = entry.type === 'DETAIL' ? detailVerdict(entry.label, fieldTexts) : sinkVerdict(entry.type, field);
  if (verdict !== 'allow') {
    return verdict;
  }
  if (entry.originFieldKind === 'password') {
    return 'ask';
  }
  if (entry.originFieldKind === IMAGE_ORIGIN && entry.type === 'IBAN' && !isValidIban(entry.value)) {
    return 'ask';
  }
  const bound = destinations.appOf(entry.handle);
  return bound !== undefined && bound !== app ? 'ask' : 'allow';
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
