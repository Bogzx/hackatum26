import { describe, it, expect, afterEach } from '@ohos/hypium';
import { asset } from '@kit.AssetStoreKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { util } from '@kit.ArkTS';
import { MAX_NAMES, NameMemoryResult, NamesRemembered } from 'blindfold_core';
import { AssetNameMemory } from '../../../main/ets/vault/AssetNameMemory';

// Synthetic names (made up for tests). Each test uses its own space, so the names this phone remembers for the
// agent are never read or changed, and the space is removed after the test.
const spaces: string[] = [];

function freshSpace(): string {
  const s = 'test.' + util.generateRandomUUID(false);
  spaces.push(s);
  return s;
}

function namesOf(r: NameMemoryResult): string[] {
  expect(r.kind).assertEqual('ok');
  return r.kind === 'ok' ? (r as NamesRemembered).names : [];
}

// "Testname 0001" ... : 13 characters each, so 200 of them are about 2.8 KB, three secrets.
function many(from: number, count: number): string[] {
  const out: string[] = [];
  for (let i = from; i < from + count; i++) {
    out.push('Testname ' + String(i).padStart(4, '0'));
  }
  return out;
}

async function chunkCount(space: string): Promise<number> {
  const q: asset.AssetMap = new Map();
  q.set(asset.Tag.DATA_LABEL_NORMAL_1, new util.TextEncoder().encodeInto(space));
  q.set(asset.Tag.RETURN_TYPE, asset.ReturnType.ATTRIBUTES);
  try {
    return (await asset.query(q)).length;
  } catch (e) {
    if ((e as BusinessError).code === asset.ErrorCode.NOT_FOUND) {
      return 0;
    }
    throw e as Error;
  }
}

export default function nameMemoryTest() {
  describe('NameMemory', () => {
    afterEach(async () => {
      for (const s of spaces.splice(0)) {
        const q: asset.AssetMap = new Map();
        q.set(asset.Tag.DATA_LABEL_NORMAL_1, new util.TextEncoder().encodeInto(s));
        try {
          await asset.remove(q);
        } catch (e) {
          // nothing stored in this space
        }
      }
    })

    it('names_remembered_once_are_read_back_by_a_new_store_as_after_an_app_restart', 0, async () => {
      const space = freshSpace();
      expect(namesOf(await new AssetNameMemory(space).remembered()).length).assertEqual(0);
      expect((await new AssetNameMemory(space).remember(['Rose Hall', 'Zoë Ångström'])).kind).assertEqual('ok');
      expect((await new AssetNameMemory(space).remember(['rose hall', 'Piet Zielinski'])).kind).assertEqual('ok');
      expect(namesOf(await new AssetNameMemory(space).remembered()).join('|'))
        .assertEqual('Rose Hall|Zoë Ångström|Piet Zielinski');
    })

    it('a_list_longer_than_one_secret_comes_back_whole_and_in_order', 0, async () => {
      const space = freshSpace();
      const store = new AssetNameMemory(space);
      expect((await store.remember(many(0, 150))).kind).assertEqual('ok');
      expect(await chunkCount(space) > 1).assertTrue();
      expect(namesOf(await store.remembered()).join('|')).assertEqual(many(0, 150).join('|'));
    })

    it('past_the_cap_the_oldest_names_go_and_no_old_chunk_is_left_behind', 0, async () => {
      const space = freshSpace();
      const store = new AssetNameMemory(space);
      await store.remember(many(0, MAX_NAMES));
      const before = await chunkCount(space);
      expect((await store.remember(many(MAX_NAMES, 20))).kind).assertEqual('ok');
      expect(namesOf(await store.remembered()).join('|')).assertEqual(many(20, MAX_NAMES).join('|'));
      expect(await chunkCount(space)).assertEqual(before);
    })

    it('two_spaces_keep_their_names_apart', 0, async () => {
      const a = new AssetNameMemory(freshSpace());
      const b = new AssetNameMemory(freshSpace());
      await a.remember(['Rose Hall']);
      await b.remember(['Piet Zielinski']);
      expect(namesOf(await a.remembered()).join('|')).assertEqual('Rose Hall');
      expect(namesOf(await b.remembered()).join('|')).assertEqual('Piet Zielinski');
    })
  })
}
