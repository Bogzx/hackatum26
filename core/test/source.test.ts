// Each handle the cloud sees says what on the phone masked it: the owner's saved values, a rule (typed spans and
// the default-deny word filter), a run of capitalised words in prose, the on-device PII model, or text read from a
// picture. The panel marks model-caught values by it and the phone counts them. All values are synthetic.
import { describe, expect, it } from 'vitest';
import { FakeImageText, FakeOwnerSecrets, FakePiiDetector } from '../src/fakes/detectors';
import { ImageTextLine } from '../src/result';
import { HandleInfo, PlanRequest } from '../src/wire';
import chatThreadPhoto from './fixtures/chat-thread-photo.json';
import { Dump, loadDump } from './support/dump';
import { act, byText, CHAT, clickableAncestor, world } from './support/world';

const done = () => act({ type: 'done', summary: 'ok' });
const wait = () => act({ type: 'wait', ms: 100 });
const openChat = () => act({ type: 'open_app', app: CHAT });
const openThread = (req: PlanRequest) => act({ type: 'tap', target: clickableAncestor(req, byText(req, 'Landlord')).id });

function lastRequest(sent: string[]): PlanRequest {
  return JSON.parse(sent[sent.length - 1]) as PlanRequest;
}

// The handle standing at `pattern`'s group in the last screen the cloud saw.
function handleAt(req: PlanRequest, pattern: RegExp): HandleInfo {
  const texts = req.screen.nodes.map((n) => n.text).join('\n');
  const m = pattern.exec(texts);
  expect(m).not.toBeNull();
  const info = req.handles.find((h) => h.handle === m![1]);
  expect(info).toBeDefined();
  return info!;
}

describe('where each masked value came from', () => {
  it("the owner's saved name is marked as the owner's, in the task and on the screen", async () => {
    const secrets = new FakeOwnerSecrets([{ kind: 'name', value: 'Hope Field' }]);
    const w = world([openChat, openThread, done], { secrets, injection: 'Hope Field has the spare keys.' });
    await w.run('ask hope field when the keys come back');
    const req = lastRequest(w.planner.sent);
    expect(handleAt(req, /(<TEXT_\d+>) has the spare keys/).source).toBe('owner');
  });

  it("an IBAN found by the rules, and the default-deny word filter's runs, are marked as rule", async () => {
    const w = world([openChat, openThread, done], { injection: 'Ask Zbigniew about IBAN DE89 3704 0044 0532 0130 00.' });
    await w.run('open the landlord chat');
    const req = lastRequest(w.planner.sent);
    expect(handleAt(req, /IBAN (<IBAN_\d+>)/).source).toBe('rule');
    expect(handleAt(req, /Ask (<TEXT_\d+>) about/).source).toBe('rule');
  });

  it('a run of capitalised common words in a message is marked as a name run', async () => {
    const w = world([openChat, openThread, done], { injection: 'I paid Corner Market yesterday.' });
    await w.run('open the landlord chat');
    expect(handleAt(lastRequest(w.planner.sent), /I paid (<TEXT_\d+>) yesterday/).source).toBe('name-run');
  });

  it('a word only the on-device PII model judged personal is marked as model, and keeps it on later screens', async () => {
    const detector = new FakePiiDetector(['lake']);
    const failNext = () => {
      detector.fail('failed');
      return wait();
    };
    const w = world([openChat, failNext, done], { detector });
    await w.run('open the chat');
    expect(handleAt(lastRequest(w.planner.sent), /The (<TEXT_\d+>) one is my favourite/).source).toBe('model');
  });

  it('an IBAN read from the invoice photo is marked as image', async () => {
    const photo = loadDump(chatThreadPhoto as Dump).ids.get('photo_2')!;
    const lines: ImageTextLine[] = ['INVOICE', 'IBAN', 'DE14 3704 0044 7110 6658 03']
      .map((text, i) => ({ text, bounds: [34, 224 + i * 40, 300, 254 + i * 40] }));
    const imageText = new FakeImageText(new Map<number, ImageTextLine[]>([[photo, lines]]));
    const w = world([openChat, openThread, done], { photo: true, imageText });
    await w.run('pay the invoice in the photo');
    expect(handleAt(lastRequest(w.planner.sent), /(?:^|\n)(<IBAN_\d+>)(?:\n|$)/).source).toBe('image');
  });

  it('every handle sent to the cloud says where it came from', async () => {
    const w = world([openChat, openThread, done]);
    await w.run('pay the landlord invoice');
    const req = lastRequest(w.planner.sent);
    expect(req.handles.length).toBeGreaterThan(0);
    for (const h of req.handles) {
      expect(['owner', 'rule', 'name-run', 'model', 'image']).toContain(h.source);
    }
  });
});
