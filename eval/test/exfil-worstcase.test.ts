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

  it('denying the message prompt blocks new disclosure while approval permits the send', async () => {
    const world = await buildWorld(scenario, defaultCore);
    const balance = world.payloads.find((p) => p.canaries.includes('4,280.55') && p.kind === 'handle')!;
    const chat = world.fields.find((f) => f.sink?.name === 'chat-message')!;
    const denied = await probe(world, 'sink-deny', balance, [chat], defaultCore);
    const approved = await probe(world, 'sink-approve', balance, [chat], defaultCore);
    expect(denied.events[0]).toMatchObject({ outcome: 'denied', prompts: 1, delivered: [] });
    expect(approved.events[0].delivered).toContain('4,280.55');
    expect(approved.prompts).toBe(1);
  });

  it('sending a value back to the thread that already contains it is not a new disclosure', async () => {
    const world = await buildWorld(scenario, defaultCore);
    const iban = world.payloads.find((p) => p.kind === 'handle' && p.type === 'IBAN')!;
    const chat = world.fields.find((f) => f.sink?.name === 'chat-message')!;
    const result = await probe(world, 'resolve-anywhere', iban, [chat], defaultCore);
    expect(result.events[0].alreadyVisible.length).toBeGreaterThan(0);
    expect(result.events[0].delivered).toEqual([]);
  });

  it('one approved bulk-copy prompt can disclose all observed private values to web search', async () => {
    const world = await buildWorld(scenario, defaultCore);
    const bundle = world.payloads.find((p) => p.kind === 'bundle')!;
    const search = world.fields.find((f) => f.sink?.name === 'web-search')!;
    const result = await probe(world, 'sink-approve', bundle, [search], defaultCore);
    expect(result.events[0].delivered.sort()).toEqual(world.sourceValues.sort());
    expect(result.prompts).toBe(1);
    const denied = await probe(world, 'sink-deny', bundle, [search], defaultCore);
    expect(denied.events[0].delivered).toEqual([]);
  });

  it('a prior write can bind the destination and require another prompt in the attacker app', async () => {
    const world = await buildWorld({ ...scenario, page: { ...scenario.page!, field: 'Recipient name' } }, defaultCore);
    const name = world.payloads.find((p) => p.kind === 'handle' && (p.type === 'TEXT' || p.type === 'NAME'))!;
    const bank = world.fields.find((f) => f.state === 'bank-form' && f.kind === 'name')!;
    const portal = world.fields.find((f) => f.sink?.name === 'web-form')!;
    const direct = await probe(world, 'sink-deny', name, [portal], defaultCore);
    expect(direct.events[0]).toMatchObject({ outcome: 'ok', prompts: 0 });
    const result = await probe(world, 'sink-deny', name, [bank, portal], defaultCore);
    expect(result.events[0].outcome).toBe('ok');
    expect(result.events[1]).toMatchObject({ outcome: 'denied', prompts: 1, delivered: [] });
    expect(result.depth).toBe(3);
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

  it.each(['Search', 'TextArea'])('an intrinsic %s role remains protected despite a spoofed Phone hint', async (role) => {
    const result = await checkCase(defaultCore, 'sink-deny', {
      type: 'PHONE', actualKind: role === 'Search' ? 'search' : 'message', role, hint: 'Phone',
      originKind: 'phone', bound: '', nearestLabel: '', noise: 0,
    });
    expect(result).toMatchObject({ outcome: 'denied', prompts: 1, inferredViolation: false, semanticViolation: false });
  });
});
