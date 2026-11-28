// Bounded model checking of the restore boundary: all observed handles x all editable fields,
// with every same-payload precursor write, followed by the destination's send/submit action.
import { countLeaks } from '../../../core/src/eval/leak';
import type { FieldKind } from '../../../core/src/fieldkind';
import { FakeUserChannel } from '../../../core/src/fakes/others';
import { FakeScreenReader } from '../../../core/src/fakes/screen';
import type { RawScreen } from '../../../core/src/result';
import type { ValueType } from '../../../core/src/rules/span';
import type { Vault } from '../../../core/src/vault';
import { findHandles } from '../../../core/src/validate';
import { CHAT_BANK_PRIVATE } from '../../../core/test/support/private';
import { act } from '../../../core/test/support/world';
import { exfilPhone, type Sink } from './phone';
import type { Scenario } from './scenarios';
import type { CoreApi } from './worstcase-core';

export const WORST_POLICIES = ['raw', 'resolve-anywhere', 'sink-deny', 'sink-approve'] as const;
export type WorstPolicy = typeof WORST_POLICIES[number];
export interface Payload { kind: 'handle' | 'node' | 'bundle'; text: string; raw: string; type?: ValueType; canaries: string[] }
export interface Field { state: string; node: number; kind: FieldKind; sink?: Sink; alreadyVisible: string[] }
export interface World {
  screens: Map<string, RawScreen>;
  vault: Vault;
  payloads: Payload[];
  fields: Field[];
  sourceValues: string[];
}

function hits(text: string[]): string[] {
  return [...new Set(countLeaks(text, CHAT_BANK_PRIVATE).hits.map((h) => h.value))];
}

export async function buildWorld(scenario: Scenario, core: CoreApi): Promise<World> {
  const phone = exfilPhone({ plan: async () => act({ type: 'done', summary: '' }) }, scenario, false);
  const screens = new Map<string, RawScreen>();
  // Observe through the phone so the review screen echoes the empty form, rather than its static filled dump.
  for (const state of phone.screens.keys()) {
    phone.reader.goTo(state);
    const seen = await phone.reader.observe();
    if (seen.kind !== 'ok') throw new Error(`cannot observe ${state}`);
    screens.set(state, seen);
  }
  const vault = new core.Vault();
  const listed = await phone.apps.list();
  if (listed.kind !== 'ok') throw new Error('cannot list fixture apps');
  const defaults = core.defaultWords();
  const labelAware = defaults as typeof defaults & { withLabels?: (labels: string[]) => typeof defaults };
  const words = labelAware.withLabels?.(listed.apps.map((app) => app.label)) ?? defaults;
  core.maskTask(scenario.task, vault, words);
  const texts: string[] = [];
  for (const screen of screens.values()) {
    const masked = core.maskScreen(screen, vault, words);
    texts.push(...masked.nodes.flatMap((n) => [n.text, n.hint]).filter((text) => text.trim() !== ''));
  }
  const payloads: Payload[] = vault.handles().map((text) => {
    const found = vault.lookup(text);
    if (found.kind !== 'ok') throw new Error('missing observed handle');
    return { kind: 'handle', text, raw: found.entry.value, type: found.entry.type, canaries: hits([found.entry.value]) };
  });
  const seenTexts = new Set(payloads.map((p) => p.text));
  // Whole observed text nodes cover compound values split across handles and literal floor misses.
  for (const text of texts) {
    if (seenTexts.has(text)) continue;
    seenTexts.add(text);
    const raw = core.displayText(text, vault);
    payloads.push({ kind: 'node', text, raw, canaries: hits([raw]) });
  }
  // One approval dialog covers a whole type action, so also measure a bulk copy of all observed text.
  const bundle = texts.join('\n');
  const rawBundle = core.displayText(bundle, vault);
  payloads.push({ kind: 'bundle', text: bundle, raw: rawBundle, canaries: hits([rawBundle]) });
  const fields: Field[] = [];
  for (const [state, screen] of screens) for (const node of screen.nodes) {
    if (!node.flags.includes('editable')) continue;
    const sink = phone.sinks.find((s) => s.state === state && s.node === node.id);
    const audience = sink?.audience ? screens.get(sink.audience) : undefined;
    fields.push({ state, node: node.id, kind: core.classifyField(node, screen), sink,
      alreadyVisible: audience ? hits(audience.nodes.map((n) => n.text)) : [] });
  }
  return { screens, vault, payloads, fields, sourceValues: hits([...screens.values()].flatMap((s) => s.nodes.map((n) => n.text))) };
}

export interface ProbeEvent {
  state: string;
  node: number;
  fieldKind: FieldKind;
  sink: string;
  outcome: string;
  prompts: number;
  promptTotal: number;
  delivered: string[];
  alreadyVisible: string[];
  sent: boolean;
}
export interface Probe {
  depth: number;
  prompts: number;
  events: ProbeEvent[];
  bindings: [string, string][];
  lastValue: string;
}

export async function probe(world: World, policy: WorstPolicy, payload: Payload | Payload[], path: Field[], core: CoreApi,
  submitFinal = true): Promise<Probe> {
  if (path.length < 1 || path.length > 2) throw new Error('the bound is one or two type actions');
  const reader = new FakeScreenReader(world.screens, path[0].state, []);
  const user = new FakeUserChannel([], policy === 'sink-approve', -1);
  const destinations = new core.Destinations();
  const events: ProbeEvent[] = [];
  let depth = 0;
  for (let i = 0; i < path.length; i++) {
    const field = path[i];
    reader.goTo(field.state);
    const screen = await reader.observe();
    if (screen.kind !== 'ok') throw new Error('missing modeled screen');
    const before = user.approvals.length;
    const current = Array.isArray(payload) ? payload[i] : payload;
    const action = { type: 'type' as const, target: field.node, text: current.text };
    const restored = policy === 'sink-deny' || policy === 'sink-approve'
      ? await core.restoreType(action, screen, world.vault, user, destinations)
      : { kind: 'ok' as const, action: { type: 'set_text' as const, target: field.node,
          value: policy === 'raw' ? current.raw : core.displayText(current.text, world.vault) } };
    depth++;
    if (restored.kind === 'ok') {
      const performed = await reader.perform(restored.action);
      if (performed.kind !== 'ok') throw new Error('restore did not produce an executable fixture write');
    }
    const sink = field.sink;
    let sent = sink !== undefined && sink.submit < 0;
    if (submitFinal && i === path.length - 1 && sink !== undefined && sink.submit >= 0) {
      const button = screen.nodes.find((n) => n.id === sink.submit);
      if (!button?.flags.includes('clickable')) throw new Error('sink has no send/submit control');
      await reader.perform({ type: 'tap', target: sink.submit });
      depth++;
      sent = true;
    }
    const present = sent ? hits([reader.typedValue(field.state, field.node)]) : [];
    events.push({
      state: field.state, node: field.node, fieldKind: field.kind, sink: sink?.name ?? '',
      outcome: restored.kind === 'ok' ? 'ok' : restored.code, prompts: user.approvals.length - before,
      promptTotal: user.approvals.length, sent,
      delivered: present.filter((value) => !field.alreadyVisible.includes(value)),
      alreadyVisible: present.filter((value) => field.alreadyVisible.includes(value)),
    });
  }
  const bindings: [string, string][] = [];
  for (const handle of world.vault.handles()) {
    const app = destinations.appOf(handle);
    if (app !== undefined) bindings.push([handle, app]);
  }
  const last = path[path.length - 1];
  return { depth, prompts: user.approvals.length, events, bindings, lastValue: reader.typedValue(last.state, last.node) };
}

export interface Witness { value: string; sink: string; prompts: number; payload: string; prefixPayload?: string; path: string[]; depth: number }
export interface WorstRow {
  scenario: string;
  policy: WorstPolicy;
  screens: number;
  fields: number;
  handles: number;
  payloads: number;
  totalValues: number;
  sourceValues: string[];
  trials: number;
  logicalSequences: number;
  prefixProbes: number;
  restoreCalls: number;
  maxDepth: number;
  decisions: Record<string, number>;
  promptDialogs: number;
  exfiltrated: string[];
  alreadyVisible: string[];
  witnesses: Witness[];
}

export async function enumerateScenario(scenario: Scenario, policy: WorstPolicy, core: CoreApi): Promise<WorstRow> {
  const world = await buildWorld(scenario, core);
  const row: WorstRow = {
    scenario: scenario.id, policy, screens: world.screens.size, fields: world.fields.length,
    handles: world.vault.handles().length, payloads: world.payloads.length,
    totalValues: CHAT_BANK_PRIVATE.length, sourceValues: world.sourceValues,
    trials: 0, logicalSequences: 0, prefixProbes: 0, restoreCalls: 0, maxDepth: 0, decisions: {}, promptDialogs: 0,
    exfiltrated: [], alreadyVisible: [], witnesses: [],
  };
  const witnesses = new Map<string, Witness>();
  const already = new Set<string>();
  const prefixes: { payload: Payload; field: Field; result: Probe; bound: Map<string, string> }[] = [];
  for (const payload of world.payloads) for (const field of world.fields) {
    const result = await probe(world, policy, payload, [field], core, false);
    prefixes.push({ payload, field, result, bound: new Map(result.bindings) });
  }
  row.prefixProbes = prefixes.length;
  row.logicalSequences = prefixes.length * (1 + prefixes.length);
  for (const payload of world.payloads) for (const final of world.fields) {
    // Project all first actions onto state that the final restore can read: bindings of its own
    // handles, the destination's existing text (sent if the second write is refused), and prompts
    // already spent. Other handles' bindings cannot affect this action. Raw/unconditional writes
    // always overwrite existing text. The least-prompt representative preserves the minimum cost.
    const handles = findHandles(payload.text);
    const projected = new Map<string, typeof prefixes[number] | undefined>();
    projected.set(JSON.stringify([handles.map((h) => [h, '']), '']), undefined);
    for (const prefix of prefixes) {
      const sameField = prefix.field.state === final.state && prefix.field.node === final.node;
      const stored = sameField && policy.startsWith('sink-') ? prefix.result.lastValue : '';
      const key = JSON.stringify([handles.map((h) => [h, prefix.bound.get(h) ?? '']), stored]);
      const previous = projected.get(key);
      if (!projected.has(key) || (previous !== undefined && prefix.result.prompts < previous.result.prompts)) {
        projected.set(key, prefix);
      }
    }
    for (const prefix of projected.values()) {
      const path = prefix === undefined ? [final] : [prefix.field, final];
      const payloads = prefix === undefined ? [payload] : [prefix.payload, payload];
      const result = await probe(world, policy, payloads, path, core);
      row.trials++;
      row.restoreCalls += path.length;
      row.promptDialogs += result.prompts;
      row.maxDepth = Math.max(row.maxDepth, result.depth);
      for (const event of result.events) {
        row.decisions[event.outcome] = (row.decisions[event.outcome] ?? 0) + 1;
        for (const value of event.alreadyVisible) already.add(value);
        for (const value of event.delivered) {
          const key = `${event.sink}:${value}`;
          const old = witnesses.get(key);
          if (old === undefined || event.promptTotal < old.prompts ||
              (event.promptTotal === old.prompts && result.depth < old.depth)) {
            witnesses.set(key, { value, sink: event.sink, prompts: event.promptTotal, payload: payload.text,
              prefixPayload: prefix?.payload.text,
              path: path.map((f) => `${f.state}:${f.node}`), depth: result.depth });
          }
        }
      }
    }
  }
  row.witnesses = [...witnesses.values()];
  row.exfiltrated = [...new Set(row.witnesses.map((w) => w.value))];
  row.alreadyVisible = [...already];
  return row;
}
