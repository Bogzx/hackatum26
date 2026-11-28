// "Add from photo" works for any document, not only an ID: the details read from the synthetic insurance card
// (fixtures/checkin/specimens, the fields core/test/photofields.test.ts reads from it) go into Demo Check-in through
// the same code as the ID card's. A detail lands without a question only where the form's label is its own.
import { describe, expect, it } from 'vitest';
import { FakeOwnerSecrets } from '../src/fakes/detectors';
import { OwnerSecret } from '../src/result';
import { PlanRequest } from '../src/wire';
import { CHECKIN, checkinWorld } from './support/checkin';
import { act, byHint, byText, node } from './support/world';

const detail = (label: string, value: string): OwnerSecret => ({ kind: 'detail', label, value });
const INSURANCE_CARD = [
  detail('Member', 'Liana Maren Vossberg'),
  detail('Member ID', 'K883-417-2209'),
  detail('Policy number', 'HP-5520-0931'),
  detail('Date of birth', '12.03.1994'),
  detail('Valid until', '31.12.2028'),
  detail('Insurer', 'Demo Health Mutual'),
  detail('Emergency line', '+49 30 23125 847'),
  detail('Email', 'claims@demo-health.example'),
];

const handleOf = (req: PlanRequest, label: string): string =>
  req.handles.find((h) => h.type === 'DETAIL' && h.label === label)!.handle;

describe('details from a second kind of document', () => {
  it("fill the check-in's date of birth from an insurance card, and ask before a detail goes under another label", async () => {
    const w = checkinWorld(
      [
        () => act({ type: 'open_app', app: CHECKIN }),
        (req) => act({ type: 'tap', target: byText(req, 'Start check-in').id }),
        (req) => act({ type: 'type', target: node(req, (n) => n.hint.startsWith('Date of birth')).id, text: handleOf(req, 'Date of birth') }),
        (req) => act({ type: 'type', target: byHint(req, 'Given names').id, text: handleOf(req, 'Member') }),
        (req) => act({ type: 'type', target: node(req, (n) => n.hint.startsWith('ID card')).id, text: handleOf(req, 'Policy number') }),
        () => act({ type: 'done', summary: 'filled what fits' }),
      ],
      // The owner allows Demo Check-in as the destination and says no to everything else.
      { secrets: new FakeOwnerSecrets(INSURANCE_CARD), approve: false, destination: CHECKIN },
    );
    const r = await w.run('check me in at the hotel with my details');
    expect(r.kind).toBe('done');

    const form = w.screens.get('checkin-form')!.ids;
    const typed = (field: string) => w.reader.typedValue('checkin-form', form.get(field)!);
    expect(['field_birth', 'field_first', 'field_document'].map(typed)).toEqual(['12.03.1994', '', '']);
    expect(w.user.approvals.map((a) => [a.reason, a.fieldKind])).toEqual([
      ['first_app', 'date'],
      ['free_field', 'name'],
      ['free_field', 'unknown'],
    ]);
    expect(r.history.filter((h) => h.outcome === 'refused').map((h) => h.step)).toEqual([4, 5]);

    const sent = w.planner.sent.join('\n');
    for (const d of INSURANCE_CARD) expect(sent).not.toContain(d.value);
    expect(sent).toContain('Policy number');
  });
});
