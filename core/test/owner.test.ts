// The owner's saved values (My details on the phone) are masked wherever they show up, also when made of common
// words, tagged by their kind, however the screen spells them. All values are synthetic.
import { describe, expect, it } from 'vitest';
import { FakeOwnerSecrets } from '../src/fakes/detectors';
import { defaultWords, maskTask, maskText } from '../src/masker';
import { OwnerSecret } from '../src/result';
import { Vault } from '../src/vault';
import { act, BANK, byHint, byText, CHAT, clickableAncestor, world } from './support/world';
import { PlanRequest } from '../src/wire';

const words = defaultWords();
const screen = { app: CHAT, node: 3, fieldKind: 'unknown' };

function vaultWith(secrets: OwnerSecret[]): Vault {
  const v = new Vault();
  v.setOwnerSecrets(secrets);
  return v;
}

const done = () => act({ type: 'done', summary: 'ok' });
const openChat = () => act({ type: 'open_app', app: CHAT });
const openThread = (req: PlanRequest) => act({ type: 'tap', target: clickableAncestor(req, byText(req, 'Landlord')).id });

const NAME: OwnerSecret = { kind: 'name', value: 'Hope Field' };
const MESSAGE = 'Hope Field has the spare keys.';

describe("the owner's saved values", () => {
  it("a saved name made of common words never reaches the cloud, in the task or on a screen, and is a NAME", async () => {
    const w = world([openChat, openThread, done], { secrets: new FakeOwnerSecrets([NAME]), injection: MESSAGE });
    await w.run('ask hope field when the keys come back');
    const bodies = w.planner.sent.join('\n').toLowerCase();
    expect(bodies).toContain('has the spare keys');
    expect(bodies).not.toContain('hope');
    expect(bodies).not.toContain('field');
    const last = JSON.parse(w.planner.sent[w.planner.sent.length - 1]) as PlanRequest;
    expect(last.task).toBe('ask <TEXT_1> when the keys come back');
    expect(last.handles.find((h) => h.handle === '<TEXT_1>')?.type).toBe('NAME');
    expect(JSON.stringify(last.screen)).toContain('<TEXT_1> has the spare keys.');
  });

  it('a saved name keeps one handle across spellings and line breaks, so the phone can type it back', () => {
    const v = vaultWith([NAME]);
    const a = maskText('Hope Field has the spare keys.', v, words, screen);
    const b = maskText('Call HOPE\nfield today', v, words, screen);
    expect(a).toBe('<TEXT_1> has the spare keys.');
    expect(b).toBe('Call <TEXT_1> today');
    expect(maskTask('pay hope field', v, words)).toBe('pay <TEXT_1>');
  });

  it('a saved name is masked only as whole words, so other words stay readable', () => {
    const v = vaultWith([{ kind: 'name', value: 'Hope' }]);
    expect(maskText('She hopes so, Hope.', v, words, screen)).toBe('She hopes so, <TEXT_1>.');
  });

  it('an IBAN saved compact is one IBAN where the screen spreads it over double spaces, and one saved spaced over line breaks', () => {
    const compact = vaultWith([{ kind: 'iban', value: 'DE89370400440532013000' }]);
    expect(maskText('IBAN: DE89  3704  0044  0532  0130  00', compact, words, screen)).toBe('IBAN: <IBAN_1>');
    const spaced = vaultWith([{ kind: 'iban', value: 'de89 3704 0044 0532 0130 00' }]);
    expect(maskText('DE89\n3704 0044\n0532 0130 00', spaced, words, screen)).toBe('<IBAN_1>');
    expect(spaced.lookup('<IBAN_1>')).toMatchObject({ kind: 'ok', entry: { type: 'IBAN' } });
  });

  it('a saved two-line address is masked as one ADDRESS where the screen shows it on one line', () => {
    const v = vaultWith([{ kind: 'address', value: 'Mill Road 12\nNorth Field' }]);
    expect(maskText('Deliver to Mill Road 12, North Field please', v, words, screen)).toBe('Deliver to <TEXT_1> please');
    expect(v.lookup('<TEXT_1>')).toMatchObject({ kind: 'ok', entry: { type: 'ADDRESS' } });
  });

  it('a saved phone number is one PHONE where the screen drops the plus, and a longer number holding it is left to the rules', () => {
    const v = vaultWith([{ kind: 'phone', value: '+49 151 2345 6789' }]);
    expect(maskText('ring 49 151 2345 6789 now', v, words, screen)).toBe('ring <PHONE_1> now');
    expect(v.lookup('<PHONE_1>')).toMatchObject({ kind: 'ok', entry: { type: 'PHONE' } });
    expect(maskText('ref 1491512345678900', v, words, screen)).not.toContain('<PHONE_1>');
  });

  it("a phone number saved in international form is the owner's PHONE in national and 00 form, and another country's is not", () => {
    const v = vaultWith([{ kind: 'phone', value: '+49 151 2345 6789' }]);
    expect(maskText('call 0151 2345 6789 or 0049 151 23456789 or +49 151 2345 6789', v, words, screen))
      .toBe('call <PHONE_1> or <PHONE_1> or <PHONE_1>');
    const other = maskText('call +48 151 2345 6789', v, words, screen);
    expect(other).not.toContain('<PHONE_1>');
    expect(other).not.toContain('151');
    expect(v.lookup('<PHONE_1>')).toMatchObject({ kind: 'ok', entry: { value: '+49 151 2345 6789' } });
  });

  it("a phone number saved in national form is the owner's PHONE where the screen shows it with a country code", () => {
    const v = vaultWith([{ kind: 'phone', value: '0151 2345 6789' }]);
    expect(maskText('call +49 151 2345 6789 or 0151-2345-6789', v, words, screen)).toBe('call <PHONE_1> or <PHONE_1>');
    expect(maskText('ref 10151 2345 6789', v, words, screen)).not.toContain('<PHONE_1>');
  });

  it("a saved IBAN the chat shows compact is typed into the bank form in the owner's own spelling", async () => {
    const saved = 'GB82 WEST 1234 5698 7654 32';
    let iban = '';
    const w = world([
      openChat,
      openThread,
      (req: PlanRequest) => {
        iban = /refund: (<IBAN_\d+>)/.exec(req.screen.nodes.map((n) => n.text).join('\n'))?.[1] ?? '';
        return act({ type: 'open_app', app: BANK });
      },
      (req: PlanRequest) => act({ type: 'tap', target: byText(req, 'New transfer').id }),
      (req: PlanRequest) => act({ type: 'type', target: byHint(req, 'IBAN').id, text: iban }),
      done,
    ], { secrets: new FakeOwnerSecrets([{ kind: 'iban', value: saved }]), injection: 'My refund: GB82WEST12345698765432', approve: true });
    const r = await w.run('put my refund IBAN into a new transfer');
    expect(r.kind).toBe('done');
    const form = w.screens.get('bank-form')!;
    expect(w.reader.typedValue('bank-form', form.ids.get('field_iban')!)).toBe(saved);
    const last = JSON.parse(w.planner.sent[w.planner.sent.length - 1]) as PlanRequest;
    expect(last.handles.find((h) => h.handle === iban)?.source).toBe('owner');
    expect(w.planner.sent.join('\n')).not.toContain('GB82WEST12345698765432');
  });

  it('saved values that cannot be loaded leave the masking as it is, the task runs, and the phone is told why', async () => {
    const plain = world([openChat, openThread, done], { injection: MESSAGE });
    const pr = await plain.run('read the chat');
    const broken = new FakeOwnerSecrets([NAME]);
    broken.fail();
    const w = world([openChat, openThread, done], { secrets: broken, injection: MESSAGE });
    const r = await w.run('read the chat');
    expect(r.kind).toBe(pr.kind);
    expect(w.planner.sent).toEqual(plain.planner.sent);
    expect(w.user.events.map((e) => e.note)).toContain('owner_secrets_failed');
  });

  it('with Blindfold off the saved values are not masked', async () => {
    const w = world([openChat, openThread, done], { secrets: new FakeOwnerSecrets([NAME]), injection: MESSAGE });
    await w.run('read the chat', 30, 'off');
    expect(w.planner.sent.join('\n')).toContain(MESSAGE);
    expect(w.user.events.map((e) => e.note)).not.toContain('owner_secrets_failed');
  });
});

describe('a saved detail with its own label (any value the owner keeps: a document number, a member code)', () => {
  const DETAIL: OwnerSecret = { kind: 'detail', label: 'Recipient name', value: 'Tenant HR4471' };
  const detailHandle = (req: PlanRequest): string => req.handles.find((h) => h.type === 'DETAIL')!.handle;
  const script = [
    openChat,
    openThread,
    () => act({ type: 'open_app', app: BANK }),
    (req: PlanRequest) => act({ type: 'tap', target: byText(req, 'New transfer').id }),
    (req: PlanRequest) => act({ type: 'type', target: byHint(req, 'Recipient name').id, text: detailHandle(req) }),
    (req: PlanRequest) => act({ type: 'type', target: byHint(req, 'Reference (optional)').id, text: detailHandle(req) }),
    done,
  ];

  it('is offered by its label, masked on screens, asked about in its first app, then typed only where its label fits', async () => {
    const w = world(script, {
      secrets: new FakeOwnerSecrets([DETAIL]),
      injection: 'My code is Tenant HR4471, put it in',
      approve: false,
      destination: BANK,
    });
    const r = await w.run('pay the rent with my tenant code');
    const first = JSON.parse(w.planner.sent[0]) as PlanRequest;
    expect(first.handles.map((h) => [h.handle, h.type, h.label])).toEqual([['<DETAIL_1>', 'DETAIL', 'Recipient name']]);
    expect(w.planner.sent.join('\n')).not.toContain('HR4471');
    expect(JSON.stringify(JSON.parse(w.planner.sent[2]).screen)).toContain('My code is <DETAIL_1>, put it in');
    const form = w.screens.get('bank-form')!;
    expect(w.reader.typedValue('bank-form', form.ids.get('field_name')!)).toBe('Tenant HR4471');
    // The reference is a message field: the owner is asked whatever its label (here the owner says no).
    expect(r.history.filter((x) => x.outcome === 'refused').map((x) => x.step)).toEqual([6]);
    expect(w.user.approvals.map((a) => [a.reason, a.valueType, a.fieldLabel])).toEqual([
      ['first_app', 'DETAIL', 'Recipient name'],
      ['free_field', 'DETAIL', 'Reference (optional)'],
    ]);
  });
});
