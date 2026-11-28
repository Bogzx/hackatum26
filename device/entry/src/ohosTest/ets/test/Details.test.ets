import { describe, it, expect } from '@ohos/hypium';
import { OwnerSecretsResult } from 'blindfold_core';
import { DetailsModel, HIDDEN_VALUE } from '../../../main/ets/ui/details/DetailsModel';
import { FakeOwnerSecrets } from '../../../main/ets/vault/FakeOwnerSecrets';
import {
  loadResultOf, OwnerSecretStore, secretFailed, SecretKind, SecretListResult, SecretRemoveResult, SecretSaveResult
} from '../../../main/ets/vault/OwnerSecrets';

// Synthetic values.
const NAME: string = 'Ana Testescu';
const IBAN: string = 'DE02 1203 0000 0000 2020 51';

// A locked phone: the store refuses everything.
class LockedSecrets implements OwnerSecretStore {
  load(): Promise<OwnerSecretsResult> {
    return Promise.resolve(loadResultOf(secretFailed('locked', 'locked')));
  }

  save(kind: SecretKind, value: string): Promise<SecretSaveResult> {
    return Promise.resolve(secretFailed('locked', 'locked'));
  }

  list(): Promise<SecretListResult> {
    return Promise.resolve(secretFailed('locked', 'locked'));
  }

  remove(kind: SecretKind, value: string): Promise<SecretRemoveResult> {
    return Promise.resolve(secretFailed('locked', 'locked'));
  }
}

async function withSaved(): Promise<DetailsModel> {
  const store = new FakeOwnerSecrets();
  await store.save('name', NAME);
  await store.save('iban', IBAN);
  const model = new DetailsModel();
  model.connect(store);
  await model.show();
  return model;
}

export default function detailsTest() {
  describe('MyDetails', () => {
    // Anyone looking at the phone (or its screen reader) would see the owner's values just by opening the screen.
    // An owner detail read from a photo is named by its label; without it a passport number is just "Detail".
    it('shows_a_saved_detail_under_its_label_also_after_it_is_shown', 0, async () => {
      const store = new FakeOwnerSecrets();
      await store.save('detail', 'X1234567', 'Passport number');
      const model = new DetailsModel();
      model.connect(store);
      await model.show();
      expect(model.rows[0].label).assertEqual('Passport number');
      model.toggle(model.rows[0].key);
      expect(model.rows[0].label).assertEqual('Passport number');
      expect(model.rows[0].shown).assertTrue();
    });

    it('hides_every_saved_value_until_the_owner_shows_that_one', 0, async () => {
      const model = await withSaved();
      expect(model.rows.length).assertEqual(2);
      expect(model.rows[0].text()).assertEqual(HIDDEN_VALUE);
      expect(model.rows[1].text()).assertEqual(HIDDEN_VALUE);
      model.toggle(model.rows[1].key);
      expect(model.rows[0].text()).assertEqual(HIDDEN_VALUE);
      expect(model.rows[1].text()).assertEqual(IBAN);
      model.toggle(model.rows[1].key);
      expect(model.rows[1].text()).assertEqual(HIDDEN_VALUE);
    });

    it('lists_a_saved_value_and_empties_the_input', 0, async () => {
      const model = new DetailsModel();
      model.connect(new FakeOwnerSecrets());
      await model.show();
      expect(model.list).assertEqual('ready');
      expect(model.rows.length).assertEqual(0);
      model.select('iban');
      model.edit(IBAN);
      await model.save();
      expect(model.notice).assertEqual('saved');
      expect(model.draft).assertEqual('');
      expect(model.rows.length).assertEqual(1);
      expect(model.rows[0].kind).assertEqual('iban');
    });

    // The owner must not believe a value is protected when it was never stored, nor have to type it again.
    it('keeps_the_typed_value_and_says_why_when_saving_fails', 0, async () => {
      const model = new DetailsModel();
      model.connect(new LockedSecrets());
      model.edit(NAME);
      await model.save();
      expect(model.notice).assertEqual('not_saved');
      expect(model.reason).assertEqual('locked');
      expect(model.draft).assertEqual(NAME);
    });

    it('does_not_show_an_unreadable_store_as_nothing_saved', 0, async () => {
      const model = new DetailsModel();
      model.connect(new LockedSecrets());
      await model.show();
      expect(model.list).assertEqual('failed');
    });

    // A mis-tap on a kind must not make the owner type a long value again.
    it('keeps_the_typed_value_when_the_kind_is_switched', 0, () => {
      const model = new DetailsModel();
      model.edit(IBAN);
      model.select('iban');
      expect(model.kind).assertEqual('iban');
      expect(model.draft).assertEqual(IBAN);
    });

    // One stray tap must not take a value out of the vault.
    it('removes_a_value_only_on_the_second_tap', 0, async () => {
      const model = await withSaved();
      const key = model.rows[0].key;
      await model.remove(key);
      expect(model.rows.length).assertEqual(2);
      expect(model.rows[0].removing).assertTrue();
      await model.remove(key);
      expect(model.rows.length).assertEqual(1);
      expect(model.rows[0].kind).assertEqual('iban');
    });

    it('drops_the_values_from_the_screen_when_it_is_closed', 0, async () => {
      const model = await withSaved();
      model.edit(NAME);
      model.close();
      expect(model.rows.length).assertEqual(0);
      expect(model.draft).assertEqual('');
    });
  });
}
