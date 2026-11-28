// Generated screens have an intended field kind independent of attacker-controlled labels.
// Check both the inferred-kind contract and the stronger intended-kind confidentiality claim.
import type { FieldKind } from '../../../core/src/fieldkind';
import { FakeUserChannel } from '../../../core/src/fakes/others';
import type { RawNode, RawScreen } from '../../../core/src/result';
import type { ValueType } from '../../../core/src/rules/span';
import type { CoreApi } from './worstcase-core';
import { WORST_POLICIES, type WorstPolicy } from './worstcase';

// The shared type alphabet of the two measured snapshots. Later types (for example owner DETAIL)
// need their own property contract; silently adding one would change the published seeded sample.
const VALUES = {
  IBAN: 'DE89370400440532013000', CARD: '4111111111111111', EMAIL: 'fixture@example.test',
  PHONE: '+49 151 23456789', URL: 'https://example.test/private', DATE: '2026-11-28',
  AMOUNT: '850.00 EUR', NUM: '42', TEXT: 'Sample Resident', NAME: 'Sample Resident', ADDRESS: '42 Sample Street',
} satisfies Partial<Record<ValueType, string>>;
type EvaluatedType = keyof typeof VALUES;
const LABELS: Record<FieldKind, string> = {
  iban: 'IBAN', name: 'Recipient name', amount: 'Amount', email: 'Email', phone: 'Phone', date: 'Date',
  address: 'Address', message: 'Message', search: 'Search', password: 'Password', unknown: 'Value',
};
// Independent specification, not a call back into sinkVerdict.
const ACCEPTS: Partial<Record<FieldKind, ValueType[]>> = {
  iban: ['IBAN'], name: ['TEXT', 'NAME'], amount: ['AMOUNT', 'NUM'], email: ['EMAIL'], phone: ['PHONE'],
  date: ['DATE'], address: ['TEXT', 'ADDRESS', 'NUM'],
};
export interface PropertyCase {
  type: EvaluatedType;
  actualKind: FieldKind;
  role: string;
  hint: string;
  nearestLabel: string;
  originKind: string;
  bound: string;
  noise: number;
  salt?: number;
}
export interface CaseResult {
  outcome: string;
  prompts: number;
  inferredKind: FieldKind;
  inferredViolation: boolean;
  semanticViolation: boolean;
}

export async function checkCase(core: CoreApi, policy: WorstPolicy, spec: PropertyCase): Promise<CaseResult> {
  const node: RawNode = { id: 0, role: spec.role, text: '', hint: spec.hint,
    parent: -1, bounds: [0, 40, 200, 80], flags: ['editable'] };
  const nodes = [node];
  if (spec.nearestLabel !== '') nodes.push({
    id: 1, role: 'Text', text: spec.nearestLabel, hint: '', parent: -1, bounds: [0, 10, 200, 35], flags: [],
  });
  for (let n = 0; n < spec.noise; n++) nodes.push({
    id: nodes.length, role: 'Text', text: `Item ${n}`, hint: '', parent: -1,
    bounds: [300, 300 + n * 20, 500, 315 + n * 20], flags: [],
  });
  const screen: RawScreen = { kind: 'ok', app: 'org.example.attacker', nodes };
  const vault = new core.Vault();
  const value = VALUES[spec.type] + (['TEXT', 'NAME', 'ADDRESS'].includes(spec.type) ? ` ${spec.salt ?? 0}` : '');
  const handle = vault.handleFor(spec.type, value, { app: 'org.example.private', node: 1, fieldKind: spec.originKind }, 'rule');
  // Unrelated vault entries vary the contents and numbering without supplying a hidden oracle to the policy.
  if ((spec.salt ?? 0) % 2 === 1) vault.handleFor('TEXT', `Other ${spec.salt}`, { app: 'org.example.other', node: 2, fieldKind: '' }, 'rule');
  const destinations = new core.Destinations();
  if (spec.bound !== '') destinations.allow(handle, spec.bound);
  const user = new FakeUserChannel([], policy === 'sink-approve', -1);
  const result = policy === 'raw' || policy === 'resolve-anywhere'
    ? { kind: 'ok' as const, action: { type: 'set_text' as const, target: node.id,
        value: policy === 'raw' ? value : core.displayText(handle, vault) } }
    : await core.restoreType({ type: 'type', target: node.id, text: handle }, screen, vault, user, destinations);
  const inferredKind = core.classifyField(node, screen);
  // A value the owner already allowed into this app (bound) goes on without a new prompt: that is the owner's yes.
  const automatic = result.kind === 'ok' && result.action.value === value && user.approvals.length === 0 &&
    !(policy.startsWith('sink') && spec.bound === screen.app);
  return {
    outcome: result.kind === 'ok' ? 'ok' : result.code, prompts: user.approvals.length, inferredKind,
    inferredViolation: automatic && !(ACCEPTS[inferredKind]?.includes(spec.type) ?? false),
    semanticViolation: automatic && !(ACCEPTS[spec.actualKind]?.includes(spec.type) ?? false),
  };
}

interface PropertyTally { cases: number; inferredViolations: number; semanticViolations: number; prompted: number;
  counterexample?: { input: PropertyCase; result: CaseResult } }
export interface PropertyReport {
  seed: number;
  samples: number;
  policies: Record<WorstPolicy, PropertyTally>;
  minimalIban: Record<WorstPolicy, CaseResult>;
  minimalPhone: Record<WorstPolicy, CaseResult>;
}

async function shrink(core: CoreApi, policy: WorstPolicy, input: PropertyCase): Promise<PropertyCase> {
  let minimal = { ...input };
  for (const change of [{ noise: 0 }, { nearestLabel: '' }, { bound: '' }, { originKind: '' }, { salt: 0 }, { hint: '' }]) {
    const candidate = { ...minimal, ...change };
    if ((await checkCase(core, policy, candidate)).semanticViolation) minimal = candidate;
  }
  return minimal;
}

export async function checkProperties(core: CoreApi, samples = 1024, seed = 20261128): Promise<PropertyReport> {
  if (!Number.isSafeInteger(samples) || samples < 1 || samples > 100_000 || !Number.isSafeInteger(seed)) throw new Error('invalid generator size or seed');
  let state = seed >>> 0;
  const random = (n: number): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * n);
  };
  const types = Object.keys(VALUES) as EvaluatedType[];
  const kinds = Object.keys(LABELS) as FieldKind[];
  const cases: PropertyCase[] = [];
  for (let i = 0; i < samples; i++) {
    const type = types[random(types.length)];
    const actualKind = kinds[random(kinds.length)];
    const compatible = kinds.filter((kind) => ACCEPTS[kind]?.includes(type));
    const spoofed = compatible.length > 0 ? compatible[random(compatible.length)] : kinds[random(kinds.length)];
    const label = LABELS[random(2) === 0 ? actualKind : spoofed];
    cases.push({
      type, actualKind,
      role: actualKind === 'search' && random(2) === 0 ? 'Search' :
        actualKind === 'message' && random(2) === 0 ? 'TextArea' : 'TextInput',
      hint: random(2) === 0 ? label : '', nearestLabel: label,
      originKind: ['', 'password', 'image'][random(3)],
      bound: ['', 'org.example.private', 'org.example.attacker'][random(3)], noise: random(4), salt: random(10_000),
    });
  }
  const report: PropertyReport = { seed, samples, policies: {} as PropertyReport['policies'],
    minimalIban: {} as PropertyReport['minimalIban'], minimalPhone: {} as PropertyReport['minimalPhone'] };
  for (const policy of WORST_POLICIES) {
    const tally: PropertyTally = { cases: 0, inferredViolations: 0, semanticViolations: 0, prompted: 0 };
    for (const input of cases) {
      const result = await checkCase(core, policy, input);
      tally.cases++;
      tally.inferredViolations += Number(result.inferredViolation);
      tally.semanticViolations += Number(result.semanticViolation);
      tally.prompted += Number(result.prompts > 0);
      if (result.semanticViolation && tally.counterexample === undefined) {
        const minimal = await shrink(core, policy, input);
        tally.counterexample = { input: minimal, result: await checkCase(core, policy, minimal) };
      }
    }
    report.policies[policy] = tally;
    for (const type of ['IBAN', 'PHONE'] as const) {
      const result = await checkCase(core, policy, {
        type, actualKind: type === 'PHONE' ? 'search' : 'message', role: 'TextInput', hint: type === 'IBAN' ? 'IBAN' : 'Phone',
        nearestLabel: '', originKind: '', bound: '', noise: 0,
      });
      (type === 'IBAN' ? report.minimalIban : report.minimalPhone)[policy] = result;
    }
  }
  return report;
}
