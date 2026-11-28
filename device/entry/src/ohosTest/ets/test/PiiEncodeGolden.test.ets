import { describe, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { util } from '@kit.ArkTS';
import { defaultWords, PiiCandidate, VOCAB } from 'blindfold_core';
import { CorePiiEncoder } from '../../../main/ets/ml/CorePiiEncoder';

// ml/model/golden/pii-encode-v3.json, copied into the test HAP by scripts/sync-core.sh. The trainer got its ids from
// the same encoder run in Node; this checks the phone's runtime (string, regex and number handling) gives the same.
interface GoldenCase {
  candidate: PiiCandidate;
  ids: number[];
}

interface GoldenNoWord {
  nodeText: string;
  start: number;
  kind: string;
}

interface GoldenFile {
  encoder: string;
  seqLen: number;
  vocab: number;
  noWord: GoldenNoWord;
  cases: GoldenCase[];
}

async function golden(): Promise<GoldenFile> {
  const ctx = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry_test');
  const u8 = await ctx.resourceManager.getRawFileContent('golden/pii-encode-v3.json');
  return JSON.parse(new util.TextDecoder('utf-8').decodeToString(u8)) as GoldenFile;
}

export default function piiEncodeGoldenTest() {
  describe('PiiEncodeGolden', () => {
    it('the_phone_encodes_every_golden_candidate_to_the_ids_the_model_was_trained_on', 0, async () => {
      const g = await golden();
      const enc = new CorePiiEncoder(defaultWords());
      expect(g.encoder).assertEqual(enc.name);
      expect(g.seqLen).assertEqual(enc.seqLen);
      expect(g.vocab).assertEqual(VOCAB);
      expect(g.cases.length > 0).assertTrue();
      let mismatched = 0;
      for (const c of g.cases) {
        const r = enc.encode(c.candidate, g.vocab);
        if (r.kind !== 'ok' || r.ids.join(',') !== c.ids.join(',')) {
          mismatched++;
        }
      }
      expect(mismatched).assertEqual(0);
    })

    it('a_golden_candidate_whose_start_is_not_a_word_is_a_typed_error_on_the_phone_too', 0, async () => {
      const g = await golden();
      const base = g.cases[0].candidate;
      const c: PiiCandidate = {
        id: base.id, text: base.text, nodeText: g.noWord.nodeText, start: g.noWord.start, role: base.role,
        label: base.label, neighbours: base.neighbours, flags: base.flags, parentRole: base.parentRole,
        parentFlags: base.parentFlags, fieldKind: base.fieldKind, gist: base.gist,
      };
      expect(new CorePiiEncoder(defaultWords()).encode(c, g.vocab).kind).assertEqual(g.noWord.kind);
    })
  })
}
