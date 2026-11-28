// What the user asked for and the controls the agent needs stay readable; values stay masked. Found by the
// coverage run on stock apps (tasks masked to "make the screen <TEXT_1>", keypads masked to <NUM_n>).
import { describe, expect, it } from 'vitest';
import { defaultWords, maskScreen, maskTask, maskText } from '../src/masker';
import { RawNode, RawScreen } from '../src/result';
import { Origin, Vault } from '../src/vault';
import calculatorDump from './fixtures/calculator-expression.json';
import annaThread from './fixtures/chat-thread-anna.json';
import filesDialogDump from './fixtures/files-notification-dialog.json';
import aboutDump from './fixtures/settings-about.json';
import newNoteDump from './fixtures/notes-new-note.json';
import connectivityDump from './fixtures/settings-connectivity.json';
import { Dump, loadDump } from './support/dump';

const words = defaultWords();
const origin: Origin = { app: 'org.example.chat', node: 3, fieldKind: 'unknown' };
const task = (t: string) => maskTask(t, new Vault(), words);

function keypad(labels: string[]): RawScreen {
  const nodes: RawNode[] = [{ id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 360, 720], flags: [], parent: -1 }];
  labels.forEach((l, i) => nodes.push({ id: i + 1, role: 'Button', text: l, hint: '', bounds: [0, 40 * i, 90, 40 * i + 40], flags: ['clickable'], parent: 0 }));
  return { kind: 'ok', app: 'org.example.calculator', nodes };
}

describe('the goal and the controls stay readable', () => {
  it('the task keeps its goal words, so the planner knows what was asked', () => {
    expect(task('make the screen brighter')).toBe('make the screen brighter');
    expect(task('open the Documents folder on the phone')).toBe('open the Documents folder on the phone');
    expect(task('show my albums and recent searches')).toBe('show my albums and recent searches');
  });

  it('small numbers in the task stay readable, so a sum or a setting can be done', () => {
    expect(task('what is 12 times 7?')).toBe('what is 12 times 7?');
    expect(task('set the brightness to 80')).toBe('set the brightness to 80');
  });

  it('keypad keys stay readable: digits and operator words on buttons are not personal data', () => {
    const labels = ['1', '7', '0', 'minus', 'times', 'divide', 'equals'];
    const out = maskScreen(keypad(labels), new Vault(), words);
    expect(out.nodes.slice(1).map((n) => n.text)).toEqual(labels);
  });
});

describe('values stay masked', () => {
  it('numbers that can be values stay masked: amounts and long numbers in the task, numbers inside a message', () => {
    expect(task('send 850 to the landlord')).not.toContain('850');
    expect(task('what is 1234 times 7?')).not.toContain('1234');
    expect(task('the code is 4.5')).not.toContain('4.5');
    expect(maskText('I live in flat 12 now', new Vault(), words, origin)).not.toContain('12');
    const out = maskScreen(keypad(['12 Main St', '+49 151']), new Vault(), words);
    expect(out.nodes[1].text).not.toContain('12');
    expect(out.nodes[2].text).not.toContain('151');
  });

  it('surnames that look like an inflected word stay masked (the name filter covers the inflections)', () => {
    for (const name of ['Turner', 'Fisher']) {
      expect(maskText('please call ' + name + ' today', new Vault(), words, origin)).not.toContain(name);
    }
  });
});

function screen(nodes: [string, string, string, string[]][]): RawScreen {
  const out: RawNode[] = [{ id: 0, role: 'root', text: '', hint: '', bounds: [0, 0, 360, 720], flags: [], parent: -1 }];
  nodes.forEach(([role, text, hint, flags], i) =>
    out.push({ id: i + 1, role, text, hint, bounds: [0, 40 * i, 360, 40 * i + 40], flags, parent: 0 }));
  return { kind: 'ok', app: 'org.example.shop', nodes: out };
}

describe('small numbers on screen', () => {
  it('a quantity, a badge or a count stays readable, so the agent can check what its taps did', () => {
    const out = maskScreen(screen([
      ['Text', '3', '', []],
      ['Text', '3 items · 4.20 EUR', '', []],
      ['Text', '2 × Milk', '', []],
      ['Search', '', 'Search 12 contacts', ['clickable', 'editable']],
      ['Text', 'Ready in 5 minutes', '', []],
    ]), new Vault(), words);
    expect(out.nodes.slice(1).map((n) => n.text + n.hint)).toEqual([
      '3', '3 items · <AMOUNT_1>', '2 × Milk', 'Search 12 contacts', 'Ready in 5 minutes',
    ]);
  });

  it('a small number that can be part of a value stays masked: house numbers, times, ages, typed digits', () => {
    const out = maskScreen(screen([
      ['Text', 'Lindenstraße 12, 80331 München', '', []],
      ['Text', 'see you at the hall at 7.', '', []],
      ['Text', 'I am 34 years old', '', []],
      ['Text', 'flat 12 now', '', []],
      ['TextInput', '7', 'Code', ['clickable', 'editable']],
      ['Text', '27 Orchard Way', '', []],
    ]), new Vault(), words);
    for (const [i, digits] of [[1, '12'], [2, '7'], [3, '34'], [4, '12'], [5, '7'], [6, '27']] as [number, string][]) {
      expect(out.nodes[i].text).not.toContain(digits);
    }
  });
});

describe('who someone is to the owner', () => {
  it('a trade or a relation in the task stays readable, so the planner saves the person, not "plumber Anna"', () => {
    expect(task('save the plumber Anna recommended in the chat as a contact'))
      .toMatch(/^save the plumber <TEXT_\d+> recommended in the chat as a contact$/);
    expect(task('ask the electrician my neighbour knows')).toBe('ask the electrician my neighbour knows');
  });

  it("a chat message keeps who and what it is about readable, and the names and number masked", () => {
    const out = maskScreen(loadDump(annaThread as unknown as Dump).screen, new Vault(), words).nodes.map((n) => n.text);
    expect(out).toContainEqual(expect.stringMatching(/^<TEXT_\d+> \(neighbour\)$/));
    expect(out).toContainEqual(expect.stringMatching(
      /^The plumber who fixed our boiler: <TEXT_\d+>, <PHONE_\d+>\. Say I sent you!$/));
  });
});

describe('quantities and settings on screen', () => {
  it('storage sizes and zoom factors stay readable, so the agent can tell how full the phone is and which zoom is on', () => {
    const shown = ['Used 4 GB of 8 GB', 'Utility  ·  278 KB', '78.9 MB', '10x', '3.5x'];
    const out = maskScreen(screen(shown.map((t): [string, string, string, string[]] => ['Text', t, '', []])),
      new Vault(), words);
    expect(out.nodes.slice(1).map((n) => n.text)).toEqual(shown);
  });

  it('a slider shows its position, so the agent can check that the brightness went up', () => {
    const out = maskScreen(screen([['Slider', '101.655586', '', ['clickable']]]), new Vault(), words);
    expect(out.nodes[1].text).toBe('101.655586');
  });

  it('digits before a unit stay masked when they belong to a value: a phone number, an IBAN, a house number', () => {
    const out = maskScreen(screen([
      ['Text', 'call +49 151 2345 6789 GB', '', []],
      ['Text', 'DE89370400440532013000 GB', '', []],
      ['Text', 'Lindenstraße 12 B', '', []],
      ['Slider', 'Lindenstraße 12', '', ['clickable']],
    ]), new Vault(), words);
    for (const [i, digits] of [[1, '6789'], [2, '3000'], [3, '12'], [4, '12']] as [number, string][]) {
      expect(out.nodes[i].text).not.toContain(digits);
    }
  });
});

describe('clock times', () => {
  // Owner, 2026-11-28: the agent must see the time of an event to set a time picker or an alarm; a time of day alone
  // says little about anyone. Dates stay masked.
  it('a time of day stays readable in a message and on a calendar form, so the agent can set it; the date stays masked', () => {
    const vault = new Vault();
    const mask = (t: string) => maskText(t, vault, words, origin);
    expect(mask('Dinner on Friday 19:30, see you')).toBe('Dinner on Friday 19:30, see you');
    expect(mask('6:30 PM')).toBe('6:30 PM');
    expect(mask('7:05:30 am')).toBe('7:05:30 am');
    expect(mask('November 28 5:30 PM')).toMatch(/^<DATE_\d+> 5:30 PM$/);
    expect(mask('on 28.11.2026 at 14:02')).toMatch(/^on <DATE_\d+> at 14:02$/);
  });

  it('a time in the task stays readable, so the planner can set it (the Mate lost "7:15" as <DATE_1>)', () => {
    expect(task('set an alarm for 7:15')).toBe('set an alarm for 7:15');
    expect(task('remind me at 7:15 to call the plumber')).toContain('at 7:15 to call');
  });
});

describe('versions and single counts', () => {
  it('an app version stays readable, so the agent can tell whether an update arrived', () => {
    const shown = ['2.3.0', 'Version 5.12.4 → 5.13.0', 'Build 7.1.205'];
    const out = maskScreen(screen(shown.map((t): [string, string, string, string[]] => ['Text', t, '', []])),
      new Vault(), words);
    expect(out.nodes.slice(1).map((n) => n.text)).toEqual(shown);
  });

  it('dotted numbers that can be values stay masked: a date, an IP address, an amount, phone numbers, sort codes', () => {
    const out = maskScreen(screen([
      ['Text', '3.11.24', '', []],
      ['Text', '28.11.2026', '', []],
      ['Text', '192.168.4.20', '', []],
      ['Text', 'owes me 45.50', '', []],
      ['Text', 'Mobil 49.151.234.56.78', '', []],
      ['Text', 'BE 32.475.12.34.56', '', []],
      ['Text', 'Sort code 12.34.56', '', []],
      ['Text', 'sort code 20.45.77', '', []],
      ['Text', 'code 12.34.567', '', []],
      ['Text', '99.88.77', '', []],
      ['Text', 'total 1.234.567', '', []],
    ]), new Vault(), words);
    for (const [i, digits] of [[1, '24'], [2, '2026'], [3, '168'], [4, '45'], [5, '234'], [6, '475'], [7, '34'],
      [8, '45'], [9, '567'], [10, '88'], [11, '234']] as [number, string][]) {
      expect(out.nodes[i].text).not.toContain(digits);
    }
  });

  it('a percentage or an age rating alone on screen stays readable like a lone number: "100%", "23+"', () => {
    const shown = ['100%', '7%', '23+'];
    const out = maskScreen(screen(shown.map((t): [string, string, string, string[]] => ['Text', t, '', []])), new Vault(), words);
    expect(out.nodes.slice(1).map((n) => n.text)).toEqual(shown);
  });

  it('a percentage over 100, a decimal one, or one typed into a field stays masked', () => {
    const out = maskScreen(screen([['Text', '250%', '', []], ['Text', '0.8%', '', []], ['TextInput', '30%', '', ['editable']],
      ['Text', '123+', '', []]]), new Vault(), words);
    for (const [i, digits] of [[1, '250'], [2, '8'], [3, '30'], [4, '123']] as [number, string][]) {
      expect(out.nodes[i].text).not.toContain(digits);
    }
  });

  it('one of a thing stays readable like several: "After 1 minute", "1 contact"', () => {
    const out = maskScreen(screen([['Text', 'After 1 minute', '', []], ['Text', '1 contact', '', []]]), new Vault(), words);
    expect(out.nodes.slice(1).map((n) => n.text)).toEqual(['After 1 minute', '1 contact']);
  });

  it('a lone 1 before a word that is no count stays masked: a flat number, an age in years, months or weeks', () => {
    const out = maskScreen(screen([['Text', 'I live in flat 1 now', '', []], ['Text', 'she is 1 year old', '', []],
      ['Text', 'he is 1 month old', '', []], ['Text', 'only 1 week old', '', []]]), new Vault(), words);
    expect(out.nodes[1].text).toMatch(/^I live in flat <NUM_\d+> now$/);
    expect(out.nodes[2].text).toMatch(/^she is <NUM_\d+> year old$/);
    expect(out.nodes[3].text).toMatch(/^he is <NUM_\d+> month old$/);
    expect(out.nodes[4].text).toMatch(/^only <NUM_\d+> week old$/);
  });
});

describe("the platform's own names", () => {
  it('the names of the phone platform stay readable, so a system or store screen still says what it is about', () => {
    for (const t of ['Your phone runs HarmonyOS', 'Built on OpenHarmony', 'Apps built with ArkUI, ArkTS and ArkWeb']) {
      expect(maskText(t, new Vault(), words, origin)).toBe(t);
    }
  });
});

describe('verbs and negations in the task', () => {
  it('a phone verb and a negation stay readable, so the planner dials and does not call', () => {
    expect(task("dial 0151 2345 6789 but don't call yet")).toMatch(/^dial <PHONE_\d+> but don't call yet$/);
    expect(task('mute the ringtone and swipe up')).toBe('mute the ringtone and swipe up');
  });

  it("every English n't negation stays readable, with either apostrophe", () => {
    const t = "it isn't open, I didn’t pay, they wouldn't, we haven't, she doesn't, you aren't, he wasn't";
    expect(task(t)).toBe(t);
  });

  it("a name stays masked on its own and before 's: the negation rule needs the 't", () => {
    expect(task('ask Don about the keys')).not.toContain('Don');
    expect(task("give Don's keys back")).not.toContain('Don');
  });
});

describe('a calculator screen', () => {
  const calculator = (): RawScreen => loadDump(calculatorDump as unknown as Dump).screen;
  const texts = (s: RawScreen) => maskScreen(s, new Vault(), words).nodes.map((n) => n.text);

  it('the expression and its result stay readable, so the agent can read what it computed', () => {
    const out = texts(calculator());
    expect(out).toContain('12×13');
    expect(out.filter((t) => t === '156').length).toBe(2);
  });

  it('every format the calculator writes stays readable: thousands, decimals, a negative result, all operators', () => {
    for (const [expression, result] of [['9,999×999', '9,989,001'], ['1÷3', '0.333333333333333'],
      ['7-12×2', '-17'], ['6+89+39÷39×39-3', '131']]) {
      const raw = calculator();
      const shown = raw.nodes.filter((n) => n.text === '156');
      raw.nodes.filter((n) => n.text === '12×13').forEach((n) => (n.text = expression));
      shown.forEach((n) => (n.text = result));
      const out = texts(raw);
      expect(out).toContain(expression);
      expect(out).toContain(result);
    }
  });

  it('a calculation with its = stays readable, so the agent can read what the field holds and what it equals', () => {
    for (const shown of ['12*7=84', '12*7=', '12*7=12*7', '12×7*3=252', '12*7\n=84']) {
      const raw = calculator();
      raw.nodes.filter((n) => n.text === '12×13').forEach((n) => (n.text = shown));
      expect(texts(raw)).toContain(shown);
    }
  });

  it('a calculation with a value the vault holds stays masked, = or not', () => {
    const vault = new Vault();
    maskText('Please transfer 850.00 EUR to the landlord', vault, words, origin);
    const raw = calculator();
    raw.nodes.filter((n) => n.text === '12×13').forEach((n) => (n.text = '850.00÷2=425'));
    expect(maskScreen(raw, vault, words).nodes.map((n) => n.text).join(' ')).not.toContain('850');
  });

  it('numbers joined only by = stay masked: that is no calculation', () => {
    const out = maskScreen(screen([['Text', '1234=5678', '', []]]), new Vault(), words);
    expect(out.nodes[1].text).not.toContain('1234');
  });

  it('numbers joined only by - or / stay masked: dates, phone numbers, sort codes, postcodes', () => {
    const out = maskScreen(screen([
      ['Text', '28/11/2026', '', []],
      ['Text', '0151-2345-6789', '', []],
      ['Text', '12-34-56', '', []],
      ['Text', '00-950', '', []],
      ['Text', '156', '', []],
    ]), new Vault(), words);
    for (const [i, digits] of [[1, '2026'], [2, '6789'], [3, '34'], [4, '950'], [5, '156']] as [number, string][]) {
      expect(out.nodes[i].text).not.toContain(digits);
    }
  });

  it('a value the vault holds stays masked inside an expression, and so does the result next to it', () => {
    const vault = new Vault();
    maskText('Please transfer 850.00 EUR to the landlord', vault, words, origin);
    const raw = calculator();
    raw.nodes.filter((n) => n.text === '12×13').forEach((n) => (n.text = '850.00÷2'));
    raw.nodes.filter((n) => n.text === '156').forEach((n) => (n.text = '425'));
    const out = maskScreen(raw, vault, words).nodes.map((n) => n.text);
    expect(out.join(' ')).not.toContain('850');
    expect(out.join(' ')).not.toContain('425');
  });
});

describe('stock app chrome', () => {
  const texts = (d: unknown) => maskScreen(loadDump(d as Dump).screen, new Vault(), words).nodes.map((n) => n.text);

  it('the rows of a stock Settings page stay readable, so the planner can find the one to tap', () => {
    const out = texts(connectivityDump);
    for (const row of ['Airplane mode', 'SIM management', 'Personal hotspot', 'Manage data usage']) {
      expect(out).toContain(row);
    }
  });

  it('a stock permission dialog stays readable, so the planner knows what it is allowing', () => {
    expect(texts(filesDialogDump)).toContain('These may include lock screen notifications, banners, badges, sounds, ' +
      'and vibrations. You can change this in Settings.');
  });

  it('stock screen words outside the frequency lists stay readable: a calculator key, a web view, camera help, About', () => {
    for (const t of ['MC', 'resource:/RAWFILE/editor.html', 'Allow location access so Camera can geotag your photos',
      'Model number: ohos', 'Eclipse', 'HW', 'Simplified']) {
      expect(maskText(t, new Vault(), words, origin)).toBe(t);
    }
  });

  it('a request to lend or borrow money keeps its verb, and the amount stays masked', () => {
    const out = maskText('Can you lend me 640.00 EUR? I could borrow it elsewhere, but lending is easier', new Vault(), words, origin);
    expect(out).toMatch(/^Can you lend me <AMOUNT_\d+>\? I could borrow it elsewhere, but lending is easier$/);
  });

  it('the Chinese labels a stock app shows untranslated stay readable, so a new note can be told from the others', () => {
    const out = texts(newNoteDump);
    expect(out).toContain('标题');
    expect(out.some((t) => /^今天 [0-2]?[0-9]:[0-5][0-9]$/.test(t))).toBe(true); // "today" and a clock time
    for (const label of ['样式', '相册', '未分类']) {
      expect(maskText(label, new Vault(), words, origin)).toBe(label);
    }
  });

  it('Chinese names, places and note text stay masked like any other private words', () => {
    for (const t of ['张伟', '北京', '柏林', '数学公式', '好好学习，天天向上']) {
      expect(maskText(t, new Vault(), words, origin)).not.toContain(t.slice(0, 2));
    }
  });

  it('a version number next to its name stays readable, so the agent can report what the phone runs', () => {
    expect(texts(aboutDump)).toContain('7.0.0.39');
    expect(texts(aboutDump)).toContain('7.0.0.39(26)');
    for (const t of ['A web browser for OpenHarmony 6.1 (API 23)', 'Version 7.0.0.39', 'Build 7.0.0.39(26)']) {
      expect(maskText(t, new Vault(), words, origin)).toBe(t);
    }
  });

  it('a number that is no version stays masked, with or without a version word before it: IP, date, phone, code', () => {
    for (const [t, digits] of [['Server 192.168.4.20', '168'], ['my code is 7.0.0.39', '39'], ['version: owes me 45.50', '45'],
      ['call 49.151.234(56)', '151'], ['room 12.5(3)', '12'], ['ios 49.151.234.56.78', '151'], ['Version 28.11.2026', '2026'],
      ['version 12345678', '5678'], ['my PIN, version 1234', '1234'], ['Version 192.168.4.20', '168'], ['android 12.34.56', '34']]) {
      expect(maskText(t, new Vault(), words, origin)).not.toContain(digits);
    }
  });

  it("an installed app's name stays readable wherever it shows, so the planner can tap the app it was told to use", () => {
    const apps = words.withLabels(['Files Service', 'Oniro App Store', 'FlorisBoard']);
    const out = maskScreen(loadDump(filesDialogDump as Dump).screen, new Vault(), apps).nodes.map((n) => n.text);
    expect(out).toContain('Allow Files Service to send you notifications?');
    for (const t of ['Oniro App Store', 'Update FlorisBoard']) {
      expect(maskText(t, new Vault(), apps, origin)).toBe(t);
    }
  });

  it('an app named like a person does not unmask that person: its name stays masked in a message', () => {
    const apps = words.withLabels(['Anna Weber', 'Sky Bishop', 'Penny Lord', 'Charles Schwab', 'Demo Bank']);
    const said: [string, string][] = [['Call Anna Weber tomorrow', 'Weber'], ['see you and Penny Lord at the hearing', 'Lord'],
      ['ask Sky Bishop about the keys', 'Bishop'], ['papers from Charles Schwab', 'Schwab']];
    const out = maskScreen(screen(said.map(([t]): [string, string, string, string[]] => ['Text', t, '', []])), new Vault(), apps);
    said.forEach(([, name], i) => expect(out.nodes[i + 1].text).not.toContain(name));
    expect(maskText('Open Demo Bank', new Vault(), apps, origin)).toBe('Open Demo Bank');
  });

  it('an app name unmasks only itself: not its words elsewhere, and not a person an app happens to be named after', () => {
    const apps = words.withLabels(['Oniro App Store', 'Mark']);
    expect(maskText('Device name: Oniro Emulator', new Vault(), apps, origin)).not.toContain('Oniro');
    expect(maskText('ask Mark about the keys', new Vault(), apps, origin)).not.toContain('Mark');
    expect(maskText('Oniro App Stores', new Vault(), apps, origin)).not.toContain('Oniro');
  });

  it('surnames the stock apps also use as words stay masked in a message', () => {
    for (const name of ['Mark', 'Green', 'White', 'Lane']) {
      expect(maskText('ask ' + name + ' about the keys', new Vault(), words, origin)).not.toContain(name);
    }
  });
});
