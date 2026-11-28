import { describe, expect, it } from 'vitest';
import { defaultWords, maskScreen, maskTask, maskText, unmaskedScreen } from '../src/masker';
import { RawScreen } from '../src/result';
import { Origin, Vault } from '../src/vault';
import bankForm from './fixtures/bank-form.json';
import bankHome from './fixtures/bank-home.json';
import bankReview from './fixtures/bank-review.json';
import chatThread from './fixtures/chat-thread.json';
import contactsFormFilled from './fixtures/contacts-form-filled.json';
import { Dump, loadDump } from './support/dump';
import { calendarWorld } from './support/world';
import { FIXTURE_SCREENS } from './support/screens';

const origin: Origin = { app: 'org.example.chat', node: 3, fieldKind: 'unknown' };

function mask(text: string, vault: Vault = new Vault()): string {
  return maskText(text, vault, defaultWords(), origin);
}

describe('masker: default-deny, so private values never reach the cloud', () => {
  it('a chat message with a name, an IBAN, a phone and an amount keeps only common words', () => {
    const vault = new Vault();
    const out = mask(
      'Hi, the rent is due. Please transfer 850.00 EUR to Maria Nowak, IBAN DE89 3704 0044 0532 0130 00, or call +48 600 123 456.',
      vault,
    );
    expect(out).toBe(
      'Hi, the rent is due. Please transfer <AMOUNT_1> to <TEXT_1>, IBAN <IBAN_1>, or call <PHONE_1>.',
    );
    expect(vault.values()).toEqual(['850.00 EUR', 'Maria Nowak', 'DE89 3704 0044 0532 0130 00', '+48 600 123 456']);
  });

  it('a button label is filtered like any text: "Pay Anna Kowalska" leaks nothing', () => {
    const out = mask('Pay Anna Kowalska');
    expect(out).toBe('Pay <TEXT_1>');
  });

  it('a first name that is also a frequent word is still masked', () => {
    expect(mask('Anna')).toBe('<TEXT_1>');
    expect(mask('John')).toBe('<TEXT_1>');
    expect(mask('Piotr')).toBe('<TEXT_1>');
  });

  // Lines as the stock Settings and Contacts apps of the emulator image show them.
  it('stock settings labels stay readable, so the planner can find the row it was asked to change', () => {
    for (const label of ['Screen timeout', 'All day', 'Sounds & vibration', 'More connectivity options', 'Ringtone', 'Favorites']) {
      expect(mask(label)).toBe(label);
    }
  });

  it('sensitive terms are masked even though they are common words', () => {
    expect(mask('my cancer therapy')).toBe('my <TEXT_1>');
    expect(mask('Ich bin schwanger')).toBe('Ich bin <TEXT_1>');
  });

  it('the same IBAN on two screens, spaced differently, gets the same handle', () => {
    const vault = new Vault();
    const a = mask('IBAN DE89 3704 0044 0532 0130 00', vault);
    const b = mask('to DE89370400440532013000', vault);
    expect(a).toBe('IBAN <IBAN_1>');
    expect(b).toBe('to <IBAN_1>');
  });

  it('text that looks like a handle cannot impersonate one', () => {
    const out = mask('send <IBAN_1> now');
    expect(out).not.toContain('<IBAN_1>');
  });

  it('a name in prose of a language without a word list gets its own handle, so the recipient field gets only the name', () => {
    const vault = new Vault();
    expect(mask('Bonjour, François Lefèvre ici', vault)).toBe('<TEXT_1>, <TEXT_2> <TEXT_3>');
    expect(mask('Ciao, sono Giuseppe Bianchi', vault)).toBe('<TEXT_4>, <TEXT_5> <TEXT_6>');
    expect(mask('Привет, меня зовут Дмитрий Иванов', vault)).toBe('<TEXT_7>, <TEXT_8> <TEXT_9>');
    expect(vault.values()).toContain('François Lefèvre');
    expect(vault.values()).toContain('Giuseppe Bianchi');
    expect(vault.values()).toContain('Дмитрий Иванов');
  });

  it('non-Latin scripts and emoji are masked', () => {
    expect(mask('Привет Анна')).toBe('<TEXT_1>');
  });

  it('a password field never sends its text, even when the password is a common word', () => {
    const raw: RawScreen = {
      kind: 'ok',
      app: 'org.example.login',
      nodes: [{ id: 1, role: 'TextInput', text: 'summer house', hint: 'Password', bounds: [0, 0, 9, 9], flags: ['editable', 'password'], parent: -1 }],
    };
    expect(maskScreen(raw, new Vault(), defaultWords()).nodes[0].text).toBe('<TEXT_1>');
    expect(unmaskedScreen(raw).nodes[0].text).toBe('');
  });

  it('the bank form chrome survives, so the planner can tell the fields apart', () => {
    const vault = new Vault();
    const screen = maskScreen(loadDump(bankForm as Dump).screen, vault, defaultWords());
    const texts = screen.nodes.map((n) => n.text + '|' + n.hint).join(' ');
    for (const label of ['New transfer', 'Recipient name', 'IBAN', 'Amount (EUR)', 'Review']) {
      expect(texts).toContain(label);
    }
  });

  it('transaction rows keep their category words, so the planner can find the bill it was asked to pay', () => {
    const vault = new Vault();
    const task = maskTask('pay the electricity bill', vault, defaultWords());
    const bill = /<TEXT_\d+>/.exec(task)?.[0] ?? '';
    expect(task).toBe('pay the electricity ' + bill);
    const screen = maskScreen(loadDump(bankHome as Dump).screen, vault, defaultWords());
    const texts = screen.nodes.map((n) => n.text);
    for (const label of ['Monthly transit pass', 'Electricity ' + bill]) {
      expect(texts).toContain(label);
    }
    expect(texts.join('\n')).toContain('Groceries, ');
  });

  it('the demo apps\' banner "Demo app, synthetic data" reads in full on every screen, so it holds no handle', () => {
    for (const [, loaded] of FIXTURE_SCREENS) {
      const screen = maskScreen(loaded.screen, new Vault(), defaultWords());
      expect(screen.nodes[loaded.ids.get('demo_notice')!].text).toBe('Demo app, synthetic data');
    }
  });

  it('the same person on the chat and on the bank review screen gets the same handle', () => {
    const vault = new Vault();
    const chat = maskScreen(loadDump(chatThread as Dump).screen, vault, defaultWords());
    const review = maskScreen(loadDump(bankReview as Dump).screen, vault, defaultWords());
    const chatText = chat.nodes.map((n) => n.text).join('\n');
    const reviewText = review.nodes.map((n) => n.text).join('\n');
    const iban = vault.handleInfos().filter((h) => h.type === 'IBAN')[0].handle;
    expect(chatText).toContain(iban);
    expect(reviewText).toContain(iban);
    const raw = JSON.stringify(chat) + JSON.stringify(review);
    expect(raw).not.toContain('Maria Nowak');
    expect(raw).not.toContain('0532');
  });
});

describe('masker: every number and every URL is covered, whatever the detectors overlap', () => {
  it('an amount with more decimals than a price leaves no digit in clear', () => {
    const out = mask('€12.3456');
    expect(out).toMatch(/^<AMOUNT_1>/);
    expect(out.replace(/<[A-Z]+_[0-9]+>/g, '')).toBe('');
  });

  it('a reset link with an email in its query is one URL handle, so its token never reaches the cloud', () => {
    const vault = new Vault();
    const link = 'https://example.com/reset?email=alice@example.com&token=correct';
    expect(mask('Open ' + link + ' now', vault)).toBe('Open <URL_1> now');
    expect(vault.values()).toEqual([link]);
  });

  it('an email on its own is still an EMAIL handle', () => {
    expect(mask('write to alice@example.com')).toBe('write to <EMAIL_1>');
  });

  it('a PIN written in circled, superscript or other non-ASCII digits is masked', () => {
    for (const pin of ['①②③④', '¹²³⁴', '₁₂₃₄', '❶❷❸❹', '١٢٣٤', '１２３４', 'Ⅻ', '½', '〇']) {
      const out = mask('PIN ' + pin);
      expect(out).not.toContain(pin);
      expect(out).toMatch(/^PIN <(NUM|TEXT)_1>$/);
    }
  });

  it('a name written in circled letters is masked', () => {
    expect(mask('Ⓐⓝⓝⓐ')).toBe('<TEXT_1>');
  });
});

describe('vault: a URL handle restores the exact URL it was issued for', () => {
  it('two links that differ only in path case get different handles', () => {
    const vault = new Vault();
    expect(mask('https://example.com/Invoice/A', vault)).toBe('<URL_1>');
    expect(mask('https://example.com/invoice/a', vault)).toBe('<URL_2>');
    const hit = vault.lookup('<URL_2>');
    expect(hit.kind === 'ok' && hit.entry.value).toBe('https://example.com/invoice/a');
  });

  it('the same link with a different case in scheme or host shares one handle', () => {
    const vault = new Vault();
    expect(mask('https://example.com/Invoice/A?id=Xy', vault)).toBe('<URL_1>');
    expect(mask('HTTPS://Example.COM/Invoice/A?id=Xy', vault)).toBe('<URL_1>');
    expect(mask('www.Example.com/Invoice', vault)).toBe('<URL_2>');
    expect(mask('www.example.com/Invoice', vault)).toBe('<URL_2>');
  });
});

describe('masker: a value typed into a name, phone, address, email or IBAN field is masked whole', () => {
  // Stock Contacts' new-contact sheet (cut from the emulator), its Name field holding `name`.
  const contactForm = (name: string): { raw: RawScreen; field: number } => {
    const raw = loadDump(contactsFormFilled as Dump).screen;
    const field = raw.nodes.find((n) => n.hint === 'Name' && n.flags.indexOf('editable') >= 0)!.id;
    const nodes = raw.nodes.map((n) => (n.id === field ? { ...n, text: name } : n));
    return { raw: { ...raw, nodes }, field };
  };

  it('a name made of common words in the Name field reaches the cloud as one handle, not as readable words', () => {
    const vault = new Vault();
    const { raw, field } = contactForm('Dawn Rivers');
    const shown = maskScreen(raw, vault, defaultWords()).nodes[field].text;
    expect(shown).toMatch(/^<TEXT_\d+>$/);
    const hit = vault.lookup(shown);
    expect(hit.kind === 'ok' ? [hit.entry.type, hit.entry.value] : []).toEqual(['NAME', 'Dawn Rivers']);
  });

  it('the name typed in the field stays masked when it shows up later in a chat line', () => {
    const vault = new Vault();
    const { raw, field } = contactForm('Dawn Rivers');
    const handle = maskScreen(raw, vault, defaultWords()).nodes[field].text;
    expect(handle).toMatch(/^<TEXT_\d+>$/);
    expect(maskText('Dawn Rivers called about the boiler', vault, defaultWords(), origin))
      .toBe(handle + ' called about the boiler');
  });

  it('a field that shows its own placeholder as its text stays readable', () => {
    const { raw, field } = contactForm('Name');
    expect(maskScreen(raw, new Vault(), defaultWords()).nodes[field].text).toBe('Name');
  });

  it('text in a phone field that is not a phone number is masked whole as text, never keyed on its digits', () => {
    const vault = new Vault();
    const raw = loadDump(contactsFormFilled as Dump).screen;
    const phone = raw.nodes.find((n) => n.hint === 'Phone number')!.id;
    const nodes = raw.nodes.map((n) => (n.id === phone ? { ...n, text: 'Dawn Rivers' } : n));
    const shown = maskScreen({ ...raw, nodes }, vault, defaultWords()).nodes[phone].text;
    expect(shown).toMatch(/^<TEXT_\d+>$/);
    expect(maskScreen(raw, vault, defaultWords()).nodes[phone].text).toBe('<PHONE_1>');
  });

  it('a place from a chat stays masked on the Mate\'s location page, where its row shows the typed place and address', () => {
    // Golden 8's screens: Demo Chat's birthday thread, then the Mate Calendar's location search page with the place
    // typed into its search box and shown again as the row below it, as the phone does.
    const place = 'Trattoria Sole, Landsberger Str. 12';
    const w = calendarWorld([]);
    const vault = new Vault();
    const chat = maskScreen(w.screens.get('chat-thread-dinner')!.screen, vault, defaultWords());
    expect(chat.nodes.map((n) => n.text)).toContain("Dinner for <TEXT_1>'s birthday, tomorrow 19:30 at <TEXT_2>, <TEXT_3>");
    const raw = w.screens.get('cal-location')!.screen;
    const box = raw.nodes.find((n) => n.hint === 'Enter location')!.id;
    const row = raw.nodes.find((n) => n.role === 'Text' && n.bounds.join() === '141,467,479,533')!.id;
    const typed = { ...raw, nodes: raw.nodes.map((n) => (n.id === box || n.id === row ? { ...n, text: place } : n)) };
    const shown = maskScreen(typed, vault, defaultWords()).nodes;
    expect(shown[row].text).toBe('<TEXT_2>, <TEXT_3>');
  });
});
