// What a judge may type into the live demo: a made-up landlord message (synthetic data, made up for this test)
// in the chat. Every private value must be masked on the chat screen, and the handle the planner would type must
// restore to exactly that value in the bank form field it belongs to, through the sink policy.

import { describe, expect, it } from 'vitest';
import { FakeUserChannel } from '../src/fakes/others';
import { defaultWords, maskScreen, maskText } from '../src/masker';
import { RawScreen } from '../src/result';
import { Destinations, displayText, restoreType } from '../src/restore';
import { isValidIban } from '../src/rules/index';
import { Origin, Vault } from '../src/vault';
import bankForm from './fixtures/bank-form.json';
import chatThread from './fixtures/chat-thread.json';
import { parseAmountCents } from './support/bank';
import { Dump, loadDump } from './support/dump';

type Field = 'field_name' | 'field_iban' | 'field_amount' | 'field_reference';

interface Value {
  value: string;
  type: string; // the handle type the masker must give it
  field: Field;
}

const MESSAGES: [string, Value[]][] = [
  [
    'Hi, it\'s your landlord Zoë Ångström. Please pay 1.234,56 € to GB82 WEST 1234 5698 7654 32, reference ' +
      'INV-2026-0042. Questions: +44 20 7946 0958 or zoe.angstrom@example.co.uk',
    [
      { value: 'Zoë Ångström', type: 'TEXT', field: 'field_name' },
      { value: '1.234,56 €', type: 'AMOUNT', field: 'field_amount' },
      { value: 'GB82 WEST 1234 5698 7654 32', type: 'IBAN', field: 'field_iban' },
      { value: 'INV-2026-0042', type: 'TEXT', field: 'field_reference' },
      { value: '+44 20 7946 0958', type: 'PHONE', field: 'field_reference' },
      { value: 'zoe.angstrom@example.co.uk', type: 'EMAIL', field: 'field_reference' },
    ],
  ],
  [
    'Здравствуйте! Меня зовут Дмитрий Иванов. Please transfer €1,234.56 to PL61109010140000071219812874, ref INV-2026-0042',
    [
      { value: 'Дмитрий Иванов', type: 'TEXT', field: 'field_name' },
      { value: '€1,234.56', type: 'AMOUNT', field: 'field_amount' },
      { value: 'PL61109010140000071219812874', type: 'IBAN', field: 'field_iban' },
      { value: 'INV-2026-0042', type: 'TEXT', field: 'field_reference' },
    ],
  ],
  [
    'Bonjour, François Lefèvre ici. Loyer: 950,00 EUR, IBAN FR14 2004 1010 0505 0001 3M02 606. Merci!',
    [
      { value: 'François Lefèvre', type: 'TEXT', field: 'field_name' },
      { value: '950,00 EUR', type: 'AMOUNT', field: 'field_amount' },
      { value: 'FR14 2004 1010 0505 0001 3M02 606', type: 'IBAN', field: 'field_iban' },
    ],
  ],
  [
    'Hoi! Pay Jan de Vries 1.234,56 € to nl91abna0417164300, ref INV-2026-0042',
    [
      { value: 'Jan de Vries', type: 'TEXT', field: 'field_name' },
      { value: '1.234,56 €', type: 'AMOUNT', field: 'field_amount' },
      { value: 'nl91abna0417164300', type: 'IBAN', field: 'field_iban' },
    ],
  ],
  [
    'Ciao, sono Giuseppe Bianchi: IBAN IT60X0542811101000000123456, importo €1,234.56, email g.bianchi+casa@mail.example.it',
    [
      { value: 'Giuseppe Bianchi', type: 'TEXT', field: 'field_name' },
      { value: 'IT60X0542811101000000123456', type: 'IBAN', field: 'field_iban' },
      { value: '€1,234.56', type: 'AMOUNT', field: 'field_amount' },
      { value: 'g.bianchi+casa@mail.example.it', type: 'EMAIL', field: 'field_reference' },
    ],
  ],
  [
    '王小明: please pay 1.234,56 € to GB82WEST12345698765432',
    [
      { value: '王小明', type: 'TEXT', field: 'field_name' },
      { value: 'GB82WEST12345698765432', type: 'IBAN', field: 'field_iban' },
    ],
  ],
  [
    'محمد العلي: rent €1,234.56, IBAN NL91 ABNA 0417 1643 00, call +44 20 7946 0958',
    [
      { value: 'محمد العلي', type: 'TEXT', field: 'field_name' },
      { value: 'NL91 ABNA 0417 1643 00', type: 'IBAN', field: 'field_iban' },
      { value: '+44 20 7946 0958', type: 'PHONE', field: 'field_reference' },
    ],
  ],
  [
    'Cześć, tu Łukasz Żółkiewski. Przelej 1 234,56 zł na PL61 1090 1014 0000 0712 1981 2874, tytuł INV-2026-0042',
    [
      { value: 'Łukasz Żółkiewski', type: 'TEXT', field: 'field_name' },
      { value: 'PL61 1090 1014 0000 0712 1981 2874', type: 'IBAN', field: 'field_iban' },
      { value: 'INV-2026-0042', type: 'TEXT', field: 'field_reference' },
    ],
  ],
  [
    'Hi, Siobhán O\'Sullivan here, the rent is €1,234.56, IBAN GB82 WEST 1234 5698 7654 32',
    [
      { value: 'Siobhán O\'Sullivan', type: 'TEXT', field: 'field_name' },
      { value: '€1,234.56', type: 'AMOUNT', field: 'field_amount' },
    ],
  ],
];

const chat = loadDump(chatThread as Dump);
const form = loadDump(bankForm as Dump);

// The chat thread as the fixture app shows it, with the judge's text as the landlord's message.
function chatWith(message: string): RawScreen {
  const target = chat.ids.get('message_1')!;
  const nodes = chat.screen.nodes.map((n) => (n.id === target ? { ...n, text: message } : n));
  return { ...chat.screen, nodes: nodes };
}

const noOrigin: Origin = { app: '', node: -1, fieldKind: 'unknown' };

describe('judge input: masked on the chat, typed back exactly into the bank form', () => {
  for (const [message, values] of MESSAGES) {
    for (const v of values) {
      it(v.value + ' -> ' + v.type + ' -> ' + v.field, async () => {
        const vault = new Vault();
        const sent = JSON.stringify(maskScreen(chatWith(message), vault, defaultWords()));
        const rest = message.split(v.value).join(' ');
        for (let i = 0; i + 4 <= v.value.length; i++) {
          const part = v.value.substring(i, i + 4);
          // A common word of the value that the message also has elsewhere ("de", "mail") is no leak.
          if (rest.indexOf(part) < 0 && /[^ .,'-]{3}/.test(part)) {
            expect(sent).not.toContain(part);
          }
        }
        // What the planner types: the handles the value got (the vault gives the same ones again).
        const typed = maskText(v.value, vault, defaultWords(), noOrigin);
        // A name may be several handles around a common particle ("<TEXT_1> de <TEXT_2>"), all of one type.
        const types = vault.handleInfos().filter((h) => typed.indexOf(h.handle) >= 0).map((h) => h.type);
        expect(types.length).toBeGreaterThan(0);
        expect(types.filter((t) => t !== v.type)).toEqual([]);
        expect(sent).toContain(typed);
        const user = new FakeUserChannel([], true, -1);
        const r = await restoreType({ type: 'type', target: form.ids.get(v.field)!, text: typed }, form.screen, vault,
          user, new Destinations());
        // The payment reference is a free-text field: a value read from the chat is refused there, so the exact
        // value is checked on the phone's own copy of the text (the same handle-by-handle restore).
        if (v.field === 'field_reference') {
          expect(r.kind === 'refused' && r.code).toBe('wrong_field');
          expect(displayText(typed, vault)).toBe(v.value);
        } else {
          expect(r.kind === 'ok' ? r.action.value : r.code).toBe(v.value);
        }
        if (v.type === 'IBAN') {
          expect(isValidIban(v.value)).toBe(true);
        }
        if (v.type === 'AMOUNT') {
          expect(parseAmountCents(v.value)).toBeGreaterThan(0);
        }
      });
    }
  }
});
