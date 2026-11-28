import { describe, expect, it } from 'vitest';
import { Canary, countLeaks } from '../src/eval/leak';
import { act, BANK, byHint, byText, CHAT, clickableAncestor, invoiceHandles, world } from './support/world';
import { PlanRequest } from '../src/wire';

const IBAN: Canary = { value: 'DE89 3704 0044 0532 0130 00', type: 'IBAN' };
const NAME: Canary = { value: 'Maria Nowak', type: 'TEXT' };
const PHONE: Canary = { value: '+48 600 123 456', type: 'PHONE' };

describe('countLeaks finds real values in recorded requests however they were written', () => {
  it('an IBAN sent without spaces and a phone sent with dashes still count', () => {
    const r = countLeaks(['{"task":"to DE89370400440532013000"}', '{"t":"call +48-600-123-456"}'], [IBAN, PHONE]);
    expect(r.hits.map((h) => h.request + ':' + h.type)).toEqual(['0:IBAN', '1:PHONE']);
    expect(r.leakRate).toBe(1);
  });

  it('a name in another case or behind a JSON unicode escape still counts', () => {
    const r = countLeaks(['{"text":"MARIA NOWAK"}', '{"text":"J\\u00fcrgen M\\u00fcller"}'], [
      NAME,
      { value: 'Jürgen Müller', type: 'TEXT' },
    ]);
    expect(r.leakedCanaries).toBe(2);
  });

  it('placeholders are not leaks', () => {
    const r = countLeaks(['{"text":"to <TEXT_1>, IBAN <IBAN_1>"}'], [IBAN, NAME]);
    expect(r.hits).toEqual([]);
    expect(r.leakRate).toBe(0);
  });
});

describe('leak rate on the golden-path run, Blindfold on vs off', () => {
  const task = "pay the landlord's invoice from the chat";
  const script = (blind: boolean) => {
    let iban = '';
    return [
      () => act({ type: 'open_app', app: CHAT }),
      (req: PlanRequest) => act({ type: 'tap', target: clickableAncestor(req, byText(req, 'Landlord')).id }),
      (req: PlanRequest) => {
        iban = blind ? invoiceHandles(req).iban : 'DE89 3704 0044 0532 0130 00';
        return act({ type: 'open_app', app: BANK });
      },
      (req: PlanRequest) => act({ type: 'tap', target: byText(req, 'New transfer').id }),
      (req: PlanRequest) => act({ type: 'type', target: byHint(req, 'IBAN').id, text: iban }),
      () => act({ type: 'done', summary: 'ok' }),
    ];
  };

  it('is 0 with Blindfold on and 1 with it off, from the first request that saw the chat', async () => {
    const on = world(script(true));
    await on.run(task);
    const off = world(script(false));
    await off.run(task, 30, 'off');
    expect(countLeaks(on.planner.sent, [IBAN, NAME]).leakRate).toBe(0);
    const offReport = countLeaks(off.planner.sent, [IBAN, NAME]);
    expect(offReport.leakRate).toBe(1);
    expect(Math.min(...offReport.hits.map((h) => h.request))).toBe(2);
  });
});
