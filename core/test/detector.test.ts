// The PII detector runs before masking on the phone. It may only make masking stricter: what it judges personal is
// masked (and stays masked for the session); what it misses, or a detector that fails, leaves the rules' masking.
import { describe, expect, it } from 'vitest';
import { FakePiiDetector } from '../src/fakes/detectors';
import { controlLabels } from '../src/pii-encode';
import { PiiCandidate, PiiDetector } from '../src/ports';
import { PiiResult, PiiVerdict, RawScreen } from '../src/result';
import { PlanRequest } from '../src/wire';
import contactsList from './fixtures/contacts-list.json';
import appstoreDetail from './fixtures/raw-appstore-detail.json';
import contactsNewKeyboard from './fixtures/raw-contacts-new-keyboard.json';
import notesNote from './fixtures/raw-notes-note.json';
import notesSample from './fixtures/raw-notes-sample.json';
import { Dump, loadDump } from './support/dump';
import { act, CHAT, contactsWorld, node, world } from './support/world';

const done = () => act({ type: 'done', summary: 'ok' });
const openChat = () => act({ type: 'open_app', app: CHAT });
const wait = () => act({ type: 'wait', ms: 100 });

// The chat list holds "Great, thank you! The lake one is my favourite." ("lake" is a common word).
describe('the PII detector before masking', () => {
  it('a common word the detector judges personal does not reach the cloud', async () => {
    const detector = new FakePiiDetector(['lake']);
    const w = world([openChat, wait, done], { detector });
    await w.run('open the chat');
    expect(w.planner.sent[1]).toContain('The <TEXT_');
    expect(w.planner.sent[1]).not.toContain('lake');
    expect(detector.seen.length).toBeGreaterThan(0);
  });

  it('a word judged personal once stays masked on later screens, even when the detector then fails', async () => {
    const detector = new FakePiiDetector(['lake']);
    const failNext = () => {
      detector.fail('failed');
      return wait();
    };
    const w = world([openChat, failNext, done], { detector });
    await w.run('open the chat');
    expect(w.planner.sent[2]).not.toContain('lake');
  });

  it('a detector that finds nothing, or fails, leaves exactly the rules masking: it can never unmask', async () => {
    const plain = world([openChat, wait, done]);
    await plain.run('open the chat');
    const silent = world([openChat, wait, done], { detector: new FakePiiDetector([]) });
    await silent.run('open the chat');
    const broken = new FakePiiDetector(['lake']);
    broken.fail('unavailable');
    const failing = world([openChat, wait, done], { detector: broken });
    await failing.run('open the chat');
    expect(silent.planner.sent).toEqual(plain.planner.sent);
    expect(failing.planner.sent).toEqual(plain.planner.sent);
  });

  it('two adjacent words judged personal become one value, so the planner sees one name', async () => {
    const detector = new FakePiiDetector(['lake', 'one']);
    const w = world([openChat, wait, done], { detector });
    await w.run('open the chat');
    expect(w.planner.sent[1]).toMatch(/The <TEXT_\d+> is my favourite/);
  });

  it('with Blindfold off the detector is never asked: nothing is masked anyway', async () => {
    const detector = new FakePiiDetector(['lake']);
    const w = world([openChat, wait, done], { detector });
    await w.run('open the chat', 30, 'off');
    expect(detector.seen).toEqual([]);
  });
});

// A model that marks every word of a control or under one personal: what R1b did on the emulator to Contacts' tabs
// ("Contacts", "Favorites") and the keyboard keys of the new-contact screen.
class ControlWordsDetector implements PiiDetector {
  readonly seen: PiiCandidate[] = [];

  async detect(candidates: PiiCandidate[]): Promise<PiiResult> {
    this.seen.push(...candidates);
    const verdicts: PiiVerdict[] = candidates.map((c) => {
      const personal = c.flags.includes('clickable') || c.parentFlags.includes('clickable');
      return { id: c.id, personal, score: personal ? 1 : 0 };
    });
    return { kind: 'ok', verdicts };
  }
}

// Real screens from eval/train-real (synthetic values): the new-contact sheet with the keyboard up, two notes, and an
// App Store detail page whose developer's name is the only text of a row in a scrolling list.
const SCREENS: Record<string, RawScreen> = {
  'appstore-detail-2': appstoreDetail as RawScreen,
  'note-sample': notesSample as RawScreen,
  'contact-new-1': contactsNewKeyboard as RawScreen,
  'contacts-list': loadDump(contactsList as Dump).screen,
  'note-1': notesNote as RawScreen,
};

describe('UI controls never go to the PII detector', () => {
  const openContacts = (req: PlanRequest) => act({ type: 'open_app', app: req.apps.find((a) => a.label === 'Contacts')!.app });
  const tapContactsTab = (req: PlanRequest) =>
    act({ type: 'tap', target: node(req, (n) => n.role === 'Column' && n.text === 'Contacts').id });

  it('stock Contacts keeps its tab labels and the "+" key readable for the planner, whatever the model says about them', async () => {
    const detector = new ControlWordsDetector();
    const w = contactsWorld([openContacts, tapContactsTab, done], { detector });
    const r = await w.run('open my contacts');
    expect(r.kind).toBe('done');
    const list = JSON.parse(w.planner.sent[2]) as PlanRequest;
    const texts = list.screen.nodes.map((n) => n.role + ':' + n.text);
    expect(texts).toEqual(expect.arrayContaining(['Column:Contacts', 'Column:Favorites', 'Text:Favorites']));
    expect(list.screen.nodes.map((n) => n.hint)).toContain('contact list contacts title guide');
    expect(w.planner.sent.join('\n')).not.toContain('<TEXT_');
  });

  it('a keyboard key and a tab label are never candidates; the words of a clickable note still are', () => {
    const labels = (screen: string): string[] => {
      const raw = SCREENS[screen];
      return [...controlLabels(raw)].map((id) => raw.nodes.find((n) => n.id === id)!.text);
    };
    const newContact = labels('contact-new-1');
    expect(newContact).toEqual(expect.arrayContaining(['e', 'o', 'x', 'space']));
    expect(newContact).not.toContain('Contacts');
    expect(labels('contacts-list')).toEqual(expect.arrayContaining(['Contacts', 'Favorites', 'Phone']));
    expect(labels('note-1')).not.toContain('Gate code 5182, flat 4B');
  });

  it('a name alone in a row of a scrolling list, and a clickable note title, still go to the detector', () => {
    const raw = (screen: string): string[] => [...controlLabels(SCREENS[screen])].map((id) => SCREENS[screen].nodes.find((n) => n.id === id)!.text);
    expect(raw('appstore-detail-2')).not.toContain('Francesco Pham');
    expect(raw('note-sample')).not.toContain('UX会议纪要');
  });
});
