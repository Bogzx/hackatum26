// Text in pictures: runTask reads the large images of a screen through the ImageText port (on the phone: capture,
// crop, OCR) and puts each line read on the screen as a Text node under its image, masked like any other text.
// The chat thread is the emulator dump with Demo Chat's invoice photo; the lines are the synthetic invoice as the
// phone's reader returns them.
import { describe, expect, it } from 'vitest';
import { FakeImageText } from '../src/fakes/detectors';
import { ImageTextLine, TaskDone } from '../src/result';
import { PlanRequest } from '../src/wire';
import chatThreadPhoto from './fixtures/chat-thread-photo.json';
import { Dump, loadDump } from './support/dump';
import { act, byHint, byText, clickableAncestor, settingsWorld, world } from './support/world';

const RECIPIENT = 'Lukas Brandt';
const IBAN = 'DE14 3704 0044 7110 6658 03';
const AMOUNT = '920.00';
// The same IBAN with its last digit misread: an IBAN shape with a failing checksum.
const MISREAD_IBAN = 'DE14 3704 0044 7110 6658 08';

function invoiceLines(iban: string): ImageTextLine[] {
  const texts = ['DEMO - synthetic invoice', 'INVOICE', 'Rent December 2026', `Recipient: ${RECIPIENT}`, 'IBAN', iban,
    `Amount due: ${AMOUNT} EUR`, 'Reference: Rent Dec', 'Not a real invoice. Demo data only.'];
  return texts.map((text, i) => ({ text, bounds: [34, 224 + i * 40, 300, 254 + i * 40] }));
}

const PHOTO = loadDump(chatThreadPhoto as Dump).ids.get('photo_2')!;

function reads(lines: ImageTextLine[]): FakeImageText {
  return new FakeImageText(new Map<number, ImageTextLine[]>([[PHOTO, lines]]));
}

// The planner's view of the invoice: handles captured from the masked photo lines, as device-b's golden-6 plan does.
function photoHandles(req: PlanRequest): { name: string; iban: string; amount: string } {
  const texts = req.screen.nodes.map((n) => n.text).join('\n');
  return {
    name: /Recipient: (<TEXT_\d+>(?: <TEXT_\d+>)*)/.exec(texts)![1],
    iban: /(?:^|\n)(<IBAN_\d+>)(?:\n|$)/.exec(texts)![1],
    amount: /Amount due: (<AMOUNT_\d+>)/.exec(texts)![1],
  };
}

function payFromPhoto(h: { name: string; iban: string; amount: string }) {
  return [
    (req: PlanRequest) => act({ type: 'open_app', app: req.apps.find((a) => a.label === 'Chat')!.app }),
    (req: PlanRequest) => act({ type: 'tap', target: clickableAncestor(req, byText(req, 'Landlord')).id }),
    (req: PlanRequest) => {
      Object.assign(h, photoHandles(req));
      return act({ type: 'open_app', app: req.apps.find((a) => a.label === 'Bank')!.app });
    },
    (req: PlanRequest) => act({ type: 'tap', target: byText(req, 'New transfer').id }),
    (req: PlanRequest) => act({ type: 'type', target: byHint(req, 'Recipient name').id, text: h.name }),
    (req: PlanRequest) => act({ type: 'type', target: byHint(req, 'IBAN').id, text: h.iban }),
    (req: PlanRequest) => act({ type: 'type', target: byHint(req, 'Amount (EUR)').id, text: h.amount }),
    (req: PlanRequest) => act({ type: 'tap', target: byText(req, 'Review').id }),
    () => act({ type: 'done', summary: 'transfer ready for review' }),
  ];
}

function photoWorld(lines: ImageTextLine[], h: { name: string; iban: string; amount: string }, approve = false) {
  const reader = reads(lines);
  const w = world(payFromPhoto(h), { photo: true, imageText: reader, approve });
  return { w, reader };
}

const TASK = 'pay the invoice in the photo';

describe('golden path 6: pay the invoice in the photo, blindfolded', () => {
  it('fills recipient, IBAN and amount from the photo with the real values and stops at the review screen', async () => {
    const h = { name: '', iban: '', amount: '' };
    const { w } = photoWorld(invoiceLines(IBAN), h, true);
    const r = await w.run(TASK);
    expect(r.kind).toBe('done');
    expect(w.reader.current()).toBe('bank-review');
    const form = w.screens.get('bank-form')!;
    expect(w.reader.typedValue('bank-form', form.ids.get('field_name')!)).toBe(RECIPIENT);
    expect(w.reader.typedValue('bank-form', form.ids.get('field_iban')!)).toBe(IBAN);
    expect(w.reader.typedValue('bank-form', form.ids.get('field_amount')!)).toBe(`${AMOUNT} EUR`);
    expect(w.user.approvals.map((a) => a.reason)).toEqual(['first_app']);
  });

  it("the cloud gets the photo's lines with handles in place of the recipient, IBAN and amount", async () => {
    const h = { name: '', iban: '', amount: '' };
    const { w } = photoWorld(invoiceLines(IBAN), h);
    await w.run(TASK);
    const sent = w.planner.sent.join('\n');
    expect([RECIPIENT, 'Lukas', 'Brandt', IBAN, '7110 6658', AMOUNT].filter((v) => sent.includes(v))).toEqual([]);
    const thread = JSON.parse(w.planner.sent[2]) as PlanRequest;
    const lines = thread.screen.nodes.filter((n) => n.parent === PHOTO);
    expect(lines.map((n) => n.text)).toEqual(expect.arrayContaining([h.iban, `Amount due: ${h.amount}`, `Recipient: ${h.name}`]));
    expect(lines.every((n) => n.role === 'Text' && n.flags.length === 0)).toBe(true);
  });
});

describe('golden path 6 with Blindfold off (the comparison run)', () => {
  it('the photo is read the same way and its values reach the cloud as read', async () => {
    const w = world([
      (req: PlanRequest) => act({ type: 'open_app', app: req.apps.find((a) => a.label === 'Chat')!.app }),
      (req: PlanRequest) => act({ type: 'tap', target: clickableAncestor(req, byText(req, 'Landlord')).id }),
      () => act({ type: 'done', summary: 'read the photo' }),
    ], { photo: true, imageText: reads(invoiceLines(IBAN)) });
    const r = await w.run(TASK, 30, 'off');
    expect(r.kind).toBe('done');
    const sent = w.planner.sent.join('\n');
    expect([`Recipient: ${RECIPIENT}`, IBAN, `Amount due: ${AMOUNT} EUR`].filter((v) => sent.includes(v)).length).toBe(3);
  });
});

describe('a value read from a picture is typed only under the field policy', () => {
  // OCR can misread a digit with high confidence; a misread IBAN fails its checksum, so the owner decides.
  it('an IBAN from the photo that fails its checksum is not typed without the owner', async () => {
    const h = { name: '', iban: '', amount: '' };
    const { w } = photoWorld(invoiceLines(MISREAD_IBAN), h);
    await w.run(TASK);
    expect(w.user.approvals.map((a) => [a.valueType, a.value, a.fieldKind])).toEqual([['IBAN', MISREAD_IBAN, 'iban']]);
    const form = w.screens.get('bank-form')!;
    expect(w.reader.typedValue('bank-form', form.ids.get('field_iban')!)).not.toBe(MISREAD_IBAN);
    expect(w.user.refusals.map((x) => x.valueType)).toEqual(['IBAN']);
  });

  it('the owner can approve the misread-looking IBAN, and then it is typed', async () => {
    const h = { name: '', iban: '', amount: '' };
    const { w } = photoWorld(invoiceLines(MISREAD_IBAN), h, true);
    await w.run(TASK);
    const form = w.screens.get('bank-form')!;
    expect(w.reader.typedValue('bank-form', form.ids.get('field_iban')!)).toBe(MISREAD_IBAN);
  });
});

describe('a picture that cannot be read leaves the screen as the tree shows it', () => {
  async function threadRequest(reader: FakeImageText): Promise<PlanRequest> {
    const w = world([
      (req: PlanRequest) => act({ type: 'open_app', app: req.apps.find((a) => a.label === 'Chat')!.app }),
      (req: PlanRequest) => act({ type: 'tap', target: clickableAncestor(req, byText(req, 'Landlord')).id }),
      () => act({ type: 'done', summary: 'looked' }),
    ], { photo: true, imageText: reader });
    const r = await w.run(TASK);
    expect((r as TaskDone).kind).toBe('done');
    return JSON.parse(w.planner.sent[2]) as PlanRequest;
  }

  it('denied capture, a failed reader, no model and lines located but not read all add nothing', async () => {
    const failing = (kind: 'denied' | 'failed'): FakeImageText => {
      const r = reads(invoiceLines(IBAN));
      r.fail(kind);
      return r;
    };
    const plain = await threadRequest(new FakeImageText(new Map<number, ImageTextLine[]>())); // 'unavailable'
    const denied = await threadRequest(failing('denied'));
    const failed = await threadRequest(failing('failed'));
    const unread = await threadRequest(reads(invoiceLines(IBAN).map((l) => ({ ...l, text: '' }))));
    for (const req of [denied, failed, unread]) {
      expect(req.screen).toEqual(plain.screen);
    }
  });
});

describe('only photos are read, not icons', () => {
  it("Settings' icons are not sent to the reader", async () => {
    const reader = reads(invoiceLines(IBAN));
    const w = settingsWorld([
      (req: PlanRequest) => act({ type: 'open_app', app: req.apps.find((a) => a.label === 'Settings')!.app }),
      () => act({ type: 'done', summary: 'looked' }),
    ], { imageText: reader });
    await w.run('open settings');
    expect(reader.asked).toEqual([]);
  });

  it('the photo is sent to the reader once per screen read', async () => {
    const h = { name: '', iban: '', amount: '' };
    const { w, reader } = photoWorld(invoiceLines(IBAN), h);
    await w.run(TASK);
    expect(reader.asked.map((n) => n.id)).toEqual([PHOTO]);
  });
});
