import { describe, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { DetectorUnavailable, EncodeResult, PiiCandidate, PiiDetected, PiiResult } from 'blindfold_core';
import { MsLitePiiDetector } from '../../../main/ets/ml/MsLitePiiDetector';
import { CandidateEncoder, parsePiiManifest } from '../../../main/ets/ml/PiiModel';
import { RawFileModelFiles } from '../../../main/ets/ml/RawFileModelFiles';

// Test models in ohosTest/resources/rawfile/mltest, made by the repo's ML scripts (see the device-a11y report):
// probe/pii.ms scores "personal" (p[1] ~ 1) only when token id 5 is in the input, else p[1] ~ 0.
// wrongshape/pii.ms takes float32 [1,64], not token ids.
const SECRET_ID = 5;
const OTHER_ID = 9;

// Id 1 (CLS), then per space-separated word: SECRET_ID for "secret", OTHER_ID otherwise. A candidate whose
// start is past its node text is not a word (core's encoder answers no_word for that).
class TestEncoder implements CandidateEncoder {
  readonly name: string = 'test-v1';
  readonly seqLen: number = 64;

  encode(c: PiiCandidate, vocab: number): EncodeResult {
    if (c.start > c.nodeText.length) {
      return { kind: 'no_word', message: 'start is not a word' };
    }
    const ids: number[] = new Array<number>(this.seqLen).fill(0);
    ids[0] = 1;
    const words = c.text.split(' ');
    for (let i = 0; i < words.length && i + 1 < ids.length; i++) {
      ids[i + 1] = words[i] === 'secret' ? SECRET_ID : OTHER_ID;
    }
    return { kind: 'ok', ids: ids };
  }
}

function candidate(id: number, text: string): PiiCandidate {
  return {
    id: id, text: text, nodeText: text, start: 0, role: 'Text', label: '', neighbours: [], flags: [], parentRole: '',
    parentFlags: [], fieldKind: '', gist: { title: '', types: [] },
  };
}

function detector(dir: string, max?: number): MsLitePiiDetector {
  const ctx = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry_test');
  return new MsLitePiiDetector(new RawFileModelFiles(ctx.resourceManager, dir), new TestEncoder(), max);
}

function verdicts(r: PiiResult): PiiDetected {
  expect(r.kind).assertEqual('ok');
  return r as PiiDetected;
}

export default function piiDetectorTest() {
  describe('MsLitePiiDetector', () => {
    it('a_span_the_model_calls_personal_is_marked_and_harmless_ones_are_not', 0, async () => {
      const d = detector('mltest/probe');
      const r = verdicts(await d.detect([candidate(7, 'my secret here'), candidate(9, 'open settings')]));
      expect(r.verdicts.length).assertEqual(2);
      expect(r.verdicts[0].id).assertEqual(7);
      expect(r.verdicts[0].personal).assertTrue();
      expect(r.verdicts[0].score > 0.99).assertTrue();
      expect(r.verdicts[1].id).assertEqual(9);
      expect(r.verdicts[1].personal).assertFalse();
      expect(r.verdicts[1].score < 0.01).assertTrue();
      // The input buffer is reused: a later harmless span must not keep the earlier secret's ids.
      const again = verdicts(await d.detect([candidate(1, 'pay to secret'), candidate(2, 'open')]));
      expect(again.verdicts[0].personal).assertTrue();
      expect(again.verdicts[1].personal).assertFalse();
    })

    it('no_model_in_the_hap_leaves_the_rules_alone_to_decide', 0, async () => {
      const r = await detector('mltest/none').detect([candidate(1, 'secret')]);
      expect(r.kind).assertEqual('unavailable');
    })

    it('a_model_made_for_another_encoder_is_refused_instead_of_scoring_garbage', 0, async () => {
      const r = await detector('mltest/otherencoder').detect([candidate(1, 'secret')]);
      expect(r.kind).assertEqual('unavailable');
      expect((r as DetectorUnavailable).message.indexOf('pii-encode-v0') >= 0).assertTrue();
    })

    it('a_model_whose_input_is_not_token_ids_is_refused', 0, async () => {
      const r = await detector('mltest/wrongshape').detect([candidate(1, 'secret')]);
      expect(r.kind).assertEqual('unavailable');
    })

    it('a_candidate_the_encoder_cannot_place_keeps_the_rules_decision_and_the_rest_are_scored', 0, async () => {
      const broken: PiiCandidate = {
        id: 3, text: 'secret', nodeText: 'secret', start: 99, role: 'Text', label: '', neighbours: [], flags: [],
        parentRole: '', parentFlags: [], fieldKind: '', gist: { title: '', types: [] },
      };
      const r = verdicts(await detector('mltest/probe').detect([broken, candidate(4, 'secret')]));
      expect(r.verdicts[0].id).assertEqual(3);
      expect(r.verdicts[0].personal).assertFalse();
      expect(r.verdicts[1].personal).assertTrue();
    })

    it('candidates_past_the_per_screen_cap_keep_the_rules_decision', 0, async () => {
      const r = verdicts(await detector('mltest/probe', 1).detect([candidate(1, 'secret'), candidate(2, 'secret')]));
      expect(r.verdicts[0].personal).assertTrue();
      expect(r.verdicts[1].id).assertEqual(2);
      expect(r.verdicts[1].personal).assertFalse();
    })
  })

  describe('PiiManifest', () => {
    it('a_broken_pii_json_is_refused_so_the_model_is_not_used', 0, () => {
      const bad = [
        '',
        '[]',
        '{"seqLen":64,"vocab":8192,"threshold":0.5,"version":"x"}',
        '{"encoder":"pii-encode-v2","seqLen":0,"vocab":8192,"threshold":0.5,"version":"x"}',
        '{"encoder":"pii-encode-v2","seqLen":64,"threshold":0.5,"version":"x"}',
        '{"encoder":"pii-encode-v2","seqLen":64,"vocab":4,"threshold":0.5,"version":"x"}',
        '{"encoder":"pii-encode-v2","seqLen":64,"vocab":8192,"threshold":1.5,"version":"x"}',
        '{"encoder":"pii-encode-v2","seqLen":64,"vocab":8192,"threshold":"0.5","version":"x"}',
      ];
      for (const text of bad) {
        expect(parsePiiManifest(text).kind).assertEqual('invalid');
      }
      const ok = parsePiiManifest('{"encoder":"pii-encode-v3","seqLen":64,"vocab":8192,"threshold":0.5,"version":"p1"}');
      expect(ok.kind).assertEqual('ok');
    })
  })
}
