// Audit the actual restore boundary: a dialog grants exactly its named handles to exactly its app.
import { describe, expect, it } from 'vitest';
import { FakeUserChannel } from '../../core/src/fakes/others';
import type { RawScreen } from '../../core/src/result';
import { findHandles } from '../../core/src/validate';
import { defaultCore } from '../src/exfil/worstcase-core';

function session(approve: boolean) {
  const vault = new defaultCore.Vault();
  const destinations = new defaultCore.Destinations();
  const user = new FakeUserChannel(approve, -1);
  const add = (label: string, value: string): string => vault.offerDetail({ kind: 'detail', label, value }, label);
  const name = add('Given names', 'Liana Maren');
  const address = add('Address', '7 Fixture Lane');
  const document = add('Document number', 'DEMO-0001');
  const initial = [name, address, document];
  const allowed = (app: string): string[] => vault.handles().filter(h => destinations.allows(h, app));
  const write = async (handle: string, hint: string, app = 'org.example.form', role = 'TextInput') => {
    const screen: RawScreen = { kind: 'ok', app, nodes: [{ id: 0, role, text: '', hint, flags: ['editable'],
      parent: -1, bounds: [0, 0, 300, 50] }] };
    const before = new Set(allowed(app));
    const promptsBefore = user.approvals.length;
    const result = await defaultCore.restoreType({ type: 'type', target: 0, text: handle }, screen, vault, user, destinations);
    const prompts = user.approvals.slice(promptsBefore);
    const named = prompts.flatMap(p => findHandles(p.handle));
    for (const prompt of prompts) {
      expect(prompt.app).toBe(app);
      const details = findHandles(prompt.handle).flatMap(h => {
        const hit = vault.lookup(h);
        if (hit.kind !== 'ok') throw new Error('dialog named an unknown handle');
        return hit.entry.type === 'DETAIL' ? [hit.entry.label] : [];
      });
      expect(prompt.labels).toEqual(details);
    }
    // An approval can add exactly the handles in that approval, never a later entry or an unnamed type.
    expect(allowed(app).filter(h => !before.has(h)).sort()).toEqual(
      approve ? [...new Set(named)].filter(h => !before.has(h)).sort() : [],
    );
    if (result.kind === 'ok') {
      for (const h of result.restoredHandles) expect(allowed(app)).toContain(h);
    }
    return { result, prompts, named };
  };
  return { vault, destinations, user, add, name, address, document, initial, allowed, write };
}

describe('owner-detail consent stays within the values named by each dialog', () => {
  it('one yes names the existing details, permits matching fields, and does not cover a later detail', async () => {
    const s = session(true);
    const first = await s.write(s.name, 'Given names (as in passport)');
    expect(first.result.kind).toBe('ok');
    expect(first.named.sort()).toEqual(s.initial.sort());
    const again = await s.write(s.address, 'Home address');
    expect(again.result.kind).toBe('ok');
    expect(again.prompts).toEqual([]);
    const added = s.add('Nationality', 'Demo Republic');
    expect(s.allowed('org.example.form')).not.toContain(added);
    const later = await s.write(added, 'Nationality');
    expect(later.named).toEqual([added]);
    expect(later.result.kind).toBe('ok');
  });

  it('one no denies all named details without repeating the question, but a later detail has its own question', async () => {
    const s = session(false);
    const first = await s.write(s.name, 'Given names');
    expect(first.named.sort()).toEqual(s.initial.sort());
    expect(first.result).toMatchObject({ kind: 'refused', code: 'denied' });
    const again = await s.write(s.address, 'Home address');
    expect(again.result).toMatchObject({ kind: 'refused', code: 'denied' });
    expect(again.prompts).toEqual([]);
    const added = s.add('Nationality', 'Demo Republic');
    const later = await s.write(added, 'Nationality');
    expect(later.named).toEqual([added]);
    expect(later.result).toMatchObject({ kind: 'refused', code: 'denied' });
    expect(s.allowed('org.example.form')).toEqual([]);
  });

  it.each([true, false])('an answer of %s applies only to that app and that task', async (answer) => {
    const s = session(answer);
    await s.write(s.name, 'Given names');
    expect(s.allowed('org.example.other')).toEqual([]);
    const other = await s.write(s.address, 'Home address', 'org.example.other');
    expect(other.named.sort()).toEqual(s.initial.sort());
    const nextTask = session(answer);
    expect(nextTask.allowed('org.example.form')).toEqual([]);
    const next = await nextTask.write(nextTask.name, 'Given names');
    expect(next.named.sort()).toEqual(nextTask.initial.sort());
  });

  it('a refused field grants nothing, even after the same details were approved for that app', async () => {
    const s = session(true);
    const incompatible = await s.write(s.name, 'Phone number');
    expect(incompatible.result).toMatchObject({ kind: 'refused', code: 'wrong_field' });
    expect(incompatible.prompts).toEqual([]);
    expect(s.allowed('org.example.form')).toEqual([]);
    await s.write(s.name, 'Given names');
    for (const role of ['Search', 'RichEditor']) {
      const refused = await s.write(s.name, 'Given names', 'org.example.form', role);
      expect(refused.result).toMatchObject({ kind: 'refused', code: 'wrong_field' });
      expect(refused.prompts).toEqual([]);
    }
  });

  it('an owner-detail approval does not silently grant an unrelated IBAN', async () => {
    const s = session(true);
    const iban = s.vault.handleFor('IBAN', 'DE89370400440532013000',
      { app: 'org.example.bank', node: 1, fieldKind: 'iban' }, 'rule');
    const first = await s.write(s.name, 'Given names');
    expect(first.named).not.toContain(iban);
    expect(s.allowed('org.example.form')).not.toContain(iban);
    const transfer = await s.write(iban, 'IBAN');
    expect(transfer.named).toEqual([iban]);
    expect(transfer.result.kind).toBe('ok');
  });
});
