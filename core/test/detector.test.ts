// The PII detector runs before masking on the phone. It may only make masking stricter: what it judges personal is
// masked (and stays masked for the session); what it misses, or a detector that fails, leaves the rules' masking.
import { describe, expect, it } from 'vitest';
import { FakePiiDetector } from '../src/fakes/detectors';
import { act, CHAT, world } from './support/world';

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
