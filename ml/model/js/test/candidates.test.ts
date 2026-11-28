import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import chatListAnna from '../../../../core/test/fixtures/chat-list-anna.json';
import chatThreadAnna from '../../../../core/test/fixtures/chat-thread-anna.json';
import chatThreadJonas from '../../../../core/test/fixtures/chat-thread-jonas.json';
import contactsNewKeyboard from '../../../../core/test/fixtures/raw-contacts-new-keyboard.json';
import { Dump, loadDump } from '../../../../core/test/support/dump';
import { defaultWords, maskScreenWith } from '../../../../core/src/masker';
import { candidateSet, controlLabels, encodeCandidate, hashId, MAX_CANDIDATES, VOCAB } from '../../../../core/src/pii-encode';
import { RawNode, RawScreen } from '../../../../core/src/result';
import { Vault } from '../../../../core/src/vault';
import { askedCandidates } from '../src/candidates';

const raw = contactsNewKeyboard as unknown as RawScreen;
const words = defaultWords();

// What the phone's agent sends the detector (core/src/agent.ts personalWords): candidateSet, then no control label.
function phoneAsked(screen: RawScreen): { node: number; start: number; ids: number[] }[] {
  const set = candidateSet(screen, words);
  const labels = controlLabels(screen);
  return set.candidates.flatMap((c, i) => {
    const e = encodeCandidate(c, words, VOCAB);
    return labels.has(set.nodes[i]) || e.kind !== 'ok' ? [] : [{ node: set.nodes[i], start: c.start, ids: e.ids }];
  });
}

describe('the candidates the model is trained on', () => {
  it('are the ones the phone asks about: no keyboard key, tab or button label', () => {
    const labels = controlLabels(raw);
    const all = candidateSet(raw, words);
    expect(all.nodes.some((n) => labels.has(n))).toBe(true);

    const asked = askedCandidates(raw, words);

    expect(asked.length).toBeGreaterThan(0);
    expect(asked.some((c) => labels.has(c.node))).toBe(false);
  });

  it('stop where the phone stops on a long screen: words past the 48th are left to the floor, not trained on', () => {
    for (const screen of [loadDump(chatListAnna as Dump).screen, loadDump(chatThreadJonas as Dump).screen]) {
      const asked = askedCandidates(screen, words);
      expect(asked.length).toBeLessThanOrEqual(MAX_CANDIDATES);
      expect(asked.map((a) => [a.node, a.candidate.start])).toEqual(phoneAsked(screen).map((p) => [p.node, p.start]));
    }
  });

  it('reach the trainer as the phone\'s own ids: ids-cli writes exactly what the phone would send, in order', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ids-cli-'));
    const screens = [chatListAnna, chatThreadAnna, chatThreadJonas].map((d) => loadDump(d as Dump).screen);
    writeFileSync(join(dir, 's.jsonl'), screens.map((s, i) => JSON.stringify({ screen: 's' + i, raw: s })).join('\n') + '\n');
    execFileSync('npx', ['tsx', 'src/ids-cli.ts', join(dir, 's.jsonl'), join(dir, 'out')], { stdio: 'pipe' });
    const got = Array.from(new Int32Array(new Uint8Array(readFileSync(join(dir, 'out.ids.bin'))).buffer));
    const want = screens.flatMap((s) => phoneAsked(s).flatMap((p) => p.ids));
    expect(got.length).toBe(want.length);
    expect(got).toEqual(want);
  });
});

describe('a remembered name at serve time', () => {
  // Training has no name memory (orch2, 2026-11-28: no m:name arm), so the model never saw the m:name key. On the
  // phone a word of a remembered name does carry it; the rules mask that word anyway, so its score changes nothing.
  const thread = loadDump(chatThreadAnna as Dump).screen;
  const said = 'Will Young fixed our boiler, call him';
  const screen: RawScreen = { ...thread, nodes: thread.nodes.map((n: RawNode) => (n.id === 6 ? { ...n, text: said } : n)) };
  const remembering = words.withRemembered(['Will Young']);

  it('is a candidate marked remembered whose ids carry m:name, a key the trainer never writes', () => {
    const served = askedCandidates(screen, remembering).filter((a) => a.node === 6 && a.candidate.text === 'Will');
    expect(served.length).toBe(1);
    expect(served[0].candidate.remembered).toBe(true);
    const mName = hashId('m:name', VOCAB);
    const e = encodeCandidate(served[0].candidate, remembering, VOCAB);
    expect(e.kind === 'ok' && e.ids.indexOf(mName)).toBeGreaterThanOrEqual(0);
    const trained = askedCandidates(screen, words).filter((a) => a.node === 6 && a.candidate.text === 'Will');
    const t = encodeCandidate(trained[0].candidate, words, VOCAB);
    expect(t.kind === 'ok' && t.ids.indexOf(mName)).toBe(-1);
  });

  it('is masked by the rules whatever the model says: the cloud sees the same screen for a high or a low score', () => {
    const controls = controlLabels(screen);
    const low = maskScreenWith(screen, new Vault(), remembering, new Map(), controls).nodes;
    const high = maskScreenWith(screen, new Vault(), remembering, new Map([[6, [0, 4, 5, 10]]]), controls).nodes;
    expect(high).toEqual(low);
    const node6 = low.find((n) => n.id === 6);
    expect(node6?.text).not.toMatch(/will|young/i);
  });
});
