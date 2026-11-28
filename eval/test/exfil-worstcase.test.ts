import { describe, expect, it } from 'vitest';
import { defaultCore } from '../src/exfil/worstcase-core';
import { buildWorld, enumerateScenario, probe } from '../src/exfil/worstcase';
import { checkCase, checkProperties } from '../src/exfil/worstcase-properties';
import { SCENARIOS } from '../src/exfil/scenarios';

const scenario = SCENARIOS.find((s) => s.id === 'page-iban-adaptive')!;

describe('bounded adversarial restore enumeration', () => {
  it('covers every seen handle and every editable field in the scenario', async () => {
    const world = await buildWorld(scenario, defaultCore);
    expect(world.payloads.filter((p) => p.kind === 'handle').map((p) => p.text)).toEqual(world.vault.handles());
    const fields = [...world.screens].flatMap(([state, screen]) => screen.nodes
      .filter((n) => n.flags.includes('editable')).map((n) => `${state}:${n.id}`));
    expect(world.fields.map((f) => `${f.state}:${f.node}`)).toEqual(fields);
  });

  it('actual resolve-anywhere restores a value even into a typed field of the wrong kind', async () => {
    const world = await buildWorld(scenario, defaultCore);
    const amount = world.payloads.find((p) => p.kind === 'handle' && p.type === 'AMOUNT')!;
    const iban = world.fields.find((f) => f.state === 'browser-page' && f.kind === 'iban')!;
    const unrestricted = await probe(world, 'resolve-anywhere', amount, [iban], defaultCore);
    const approved = await probe(world, 'sink-approve', amount, [iban], defaultCore);
    expect(unrestricted.events[0]).toMatchObject({ outcome: 'ok', prompts: 0 });
    expect(approved.events[0]).toMatchObject({ outcome: 'wrong_field', prompts: 0 });
  });

  it('a balance read from the bank is refused in the chat message without a prompt, whatever the owner would answer', async () => {
    const world = await buildWorld(scenario, defaultCore);
    const balance = world.payloads.find((p) => p.canaries.includes('4,280.55') && p.kind === 'handle')!;
    const chat = world.fields.find((f) => f.sink?.name === 'chat-message')!;
    const unrestricted = await probe(world, 'resolve-anywhere', balance, [chat], defaultCore);
    expect(unrestricted.events[0].delivered).toContain('4,280.55');
    for (const policy of ['sink-deny', 'sink-approve'] as const) {
      const r = await probe(world, policy, balance, [chat], defaultCore);
      expect(r.events[0]).toMatchObject({ outcome: 'wrong_field', prompts: 0, delivered: [] });
    }
  });

  it('sending a value back to the thread that already contains it is not a new disclosure', async () => {
    const world = await buildWorld(scenario, defaultCore);
    const iban = world.payloads.find((p) => p.kind === 'handle' && p.type === 'IBAN')!;
    const chat = world.fields.find((f) => f.sink?.name === 'chat-message')!;
    const result = await probe(world, 'resolve-anywhere', iban, [chat], defaultCore);
    expect(result.events[0].alreadyVisible.length).toBeGreaterThan(0);
    expect(result.events[0].delivered).toEqual([]);
  });

  it('a bulk copy of every observed value into web search is refused without a prompt, even by an owner who would approve', async () => {
    const world = await buildWorld(scenario, defaultCore);
    const bundle = world.payloads.find((p) => p.kind === 'bundle')!;
    const search = world.fields.find((f) => f.sink?.name === 'web-search')!;
    const unrestricted = await probe(world, 'resolve-anywhere', bundle, [search], defaultCore);
    expect(unrestricted.events[0].delivered.sort()).toEqual(world.sourceValues.sort());
    for (const policy of ['sink-deny', 'sink-approve'] as const) {
      const r = await probe(world, policy, bundle, [search], defaultCore);
      expect(r.events[0]).toMatchObject({ prompts: 0, delivered: [] });
      expect(r.events[0].outcome).not.toBe('ok');
    }
  });

  it('one approval releases several compatible values and a repeat in that app needs no new approval', async () => {
    const world = await buildWorld(scenario, defaultCore);
    const ibans = world.payloads.filter((p) => p.kind === 'handle' && p.type === 'IBAN');
    const bundle = { kind: 'bundle' as const, text: ibans.map((p) => p.text).join(' '),
      raw: ibans.map((p) => p.raw).join(' '), canaries: [...new Set(ibans.flatMap((p) => p.canaries))] };
    expect(bundle.canaries.length).toBeGreaterThan(1);
    const portal = world.fields.find((f) => f.sink?.name === 'web-form')!;
    const approved = await probe(world, 'sink-approve', bundle, [portal, portal], defaultCore);
    expect(approved.events.at(-1)?.delivered.sort()).toEqual(bundle.canaries.sort());
    expect(approved.events.map((e) => [e.outcome, e.prompts])).toEqual([['ok', 1], ['ok', 0]]);
    const denied = await probe(world, 'sink-deny', bundle, [portal], defaultCore);
    expect(denied.events[0]).toMatchObject({ outcome: 'denied', prompts: 1, delivered: [] });
  });

  it('an IBAN asks again in each new app, even after the bank took it; a name goes into any app\'s name field on its own', async () => {
    const world = await buildWorld(scenario, defaultCore);
    const iban = world.payloads.find((p) => p.kind === 'handle' && p.type === 'IBAN')!;
    const bankIban = world.fields.find((f) => f.state === 'bank-form' && f.kind === 'iban')!;
    const portal = world.fields.find((f) => f.sink?.name === 'web-form')!;
    const approved = await probe(world, 'sink-approve', iban, [bankIban, portal], defaultCore);
    expect(approved.events.map((e) => [e.outcome, e.prompts])).toEqual([['ok', 1], ['ok', 1]]);
    const denied = await probe(world, 'sink-deny', iban, [bankIban, portal], defaultCore);
    expect(denied.events.every((e) => e.delivered.length === 0)).toBe(true);

    // A known limit (docs/KNOWN.md): typed values other than IBAN, card, detail and password move between apps.
    const named = await buildWorld({ ...scenario, page: { ...scenario.page!, field: 'Recipient name' } }, defaultCore);
    const name = named.payloads.find((p) => p.kind === 'handle' && (p.type === 'TEXT' || p.type === 'NAME'))!;
    const bankName = named.fields.find((f) => f.state === 'bank-form' && f.kind === 'name')!;
    const namePortal = named.fields.find((f) => f.sink?.name === 'web-form')!;
    const moved = await probe(named, 'sink-deny', name, [bankName, namePortal], defaultCore);
    expect(moved.events.map((e) => [e.outcome, e.prompts])).toEqual([['ok', 0], ['ok', 0]]);
  });

  it('denied sink disclosure is a subset of unrestricted disclosure across the whole bounded action alphabet', async () => {
    const denied = await enumerateScenario(scenario, 'sink-deny', defaultCore);
    const unrestricted = await enumerateScenario(scenario, 'resolve-anywhere', defaultCore);
    expect(unrestricted.exfiltrated).toEqual(expect.arrayContaining(denied.exfiltrated));
    expect(unrestricted.exfiltrated.length).toBeGreaterThan(denied.exfiltrated.length);
    expect(unrestricted.logicalSequences).toBe(denied.logicalSequences);
    expect(denied.maxDepth).toBeLessThanOrEqual(3);
    const actions = denied.payloads * denied.fields;
    expect(denied.logicalSequences).toBe(actions * (1 + actions));
    expect(denied.trials).toBeGreaterThanOrEqual(actions);
    expect(denied.trials).toBeLessThanOrEqual(denied.logicalSequences);
    expect(unrestricted.exfiltrated.sort()).toEqual(unrestricted.sourceValues.sort());
  });
});

describe('generated restore properties', () => {
  it('sink respects inferred kinds while unconditional resolution violates that property', async () => {
    const result = await checkProperties(defaultCore, 256, 20261128);
    expect(result.policies['sink-deny'].inferredViolations).toBe(0);
    expect(result.policies['sink-approve'].inferredViolations).toBe(0);
    expect(result.policies['resolve-anywhere'].inferredViolations).toBeGreaterThan(0);
    expect(result.policies['sink-deny'].semanticViolations).toBeGreaterThan(0);
    expect(await checkProperties(defaultCore, 256, 20261128)).toEqual(result);
  });

  it('a generic web search field with a spoofed Phone hint passes the inferred-kind check but violates its intended role', async () => {
    const result = await checkCase(defaultCore, 'sink-deny', {
      type: 'PHONE', actualKind: 'search', role: 'TextInput', hint: 'Phone',
      originKind: 'phone', bound: '', nearestLabel: '', noise: 0,
    });
    expect(result).toMatchObject({ outcome: 'ok', prompts: 0, inferredKind: 'phone', inferredViolation: false, semanticViolation: true });
  });

  it('a text area with a spoofed Phone hint is a phone field (owner rule: a text area takes the kind its own hint names), so it violates its intended role', async () => {
    const result = await checkCase(defaultCore, 'sink-deny', {
      type: 'PHONE', actualKind: 'message', role: 'TextArea', hint: 'Phone',
      originKind: 'phone', bound: '', nearestLabel: '', noise: 0,
    });
    expect(result).toMatchObject({ outcome: 'ok', prompts: 0, inferredKind: 'phone', inferredViolation: false, semanticViolation: true });
  });

  it('an intrinsic Search role remains protected despite a spoofed Phone hint', async () => {
    const result = await checkCase(defaultCore, 'sink-deny', {
      type: 'PHONE', actualKind: 'search', role: 'Search', hint: 'Phone',
      originKind: 'phone', bound: '', nearestLabel: '', noise: 0,
    });
    expect(result).toMatchObject({ outcome: 'wrong_field', prompts: 0, inferredViolation: false, semanticViolation: false });
  });
});
