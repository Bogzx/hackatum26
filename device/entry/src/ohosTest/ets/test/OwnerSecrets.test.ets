import { describe, it, expect } from '@ohos/hypium';
import { util } from '@kit.ArkTS';
import { OwnerSecretsLoaded, OwnerSecretsResult } from 'blindfold_core';
import { AssetOwnerSecrets, reasonOf } from '../../../main/ets/vault/AssetOwnerSecrets';
import { FakeOwnerSecrets } from '../../../main/ets/vault/FakeOwnerSecrets';
import {
  loadResultOf, MAX_SECRET_CHARS, OwnerSecret, OwnerSecretStore, secretFailed, SecretFailed, SecretList,
  SecretListResult
} from '../../../main/ets/vault/OwnerSecrets';

// Synthetic values (made up for tests). Each test uses its own space, so the owner's saved values on this
// device are never read or changed.
const NAME = 'Rose Hall';
const IBAN = 'DE89 3704 0044 0532 0130 00';
const ADDRESS = 'Zoë Ångström, Hauptstraße 5\n80331 München';

function freshSpace(): string {
  return 'test.' + util.generateRandomUUID(false);
}

function stores(): OwnerSecretStore[] {
  return [new FakeOwnerSecrets(), new AssetOwnerSecrets(freshSpace())];
}

function secretsOf(r: SecretListResult): OwnerSecret[] {
  expect(r.kind).assertEqual('ok');
  return r.kind === 'ok' ? (r as SecretList).secrets : [];
}

function loaded(r: OwnerSecretsResult): OwnerSecret[] {
  expect(r.kind).assertEqual('ok');
  return r.kind === 'ok' ? (r as OwnerSecretsLoaded).secrets : [];
}

function summary(secrets: OwnerSecret[]): string {
  return secrets.map((s: OwnerSecret) => s.kind + (s.kind === 'detail' ? '(' + (s.label ?? '') + ')' : '') + '=' +
    s.value).join('|');
}

export default function ownerSecretsTest() {
  describe('OwnerSecrets', () => {
    it('values_saved_once_are_listed_again_by_a_new_store_as_after_an_app_restart', 0, async () => {
      const space = freshSpace();
      const first = new AssetOwnerSecrets(space);
      expect((await first.save('iban', IBAN)).kind).assertEqual('ok');
      expect((await first.save('name', '  ' + NAME + ' ')).kind).assertEqual('ok');
      expect((await first.save('address', ADDRESS)).kind).assertEqual('ok');
      const later = new AssetOwnerSecrets(space);
      expect(summary(secretsOf(await later.list())))
        .assertEqual('name=' + NAME + '|iban=' + IBAN + '|address=' + ADDRESS);
      expect((await later.remove('name', NAME)).kind).assertEqual('ok');
      expect((await later.remove('iban', IBAN)).kind).assertEqual('ok');
      expect((await later.remove('address', ADDRESS)).kind).assertEqual('ok');
      expect(secretsOf(await first.list()).length).assertEqual(0);
    })

    it('saving_the_same_value_twice_keeps_one_entry_and_two_values_of_a_kind_both_stay', 0, async () => {
      for (const store of stores()) {
        await store.save('email', 'rose.hall@example.org');
        await store.save('email', 'rose.hall@example.org');
        await store.save('email', 'rh@example.org');
        expect(summary(secretsOf(await store.list())))
          .assertEqual('email=rose.hall@example.org|email=rh@example.org');
        await store.remove('email', 'rose.hall@example.org');
        await store.remove('email', 'rh@example.org');
      }
    })

    it('removing_a_value_deletes_only_that_one_and_an_unknown_value_is_not_found', 0, async () => {
      for (const store of stores()) {
        await store.save('phone', '+49 151 2345 6789');
        await store.save('name', NAME);
        expect((await store.remove('phone', '+49 151 0000 0000')).kind).assertEqual('not_found');
        expect((await store.remove('name', '+49 151 2345 6789')).kind).assertEqual('not_found');
        expect((await store.remove('phone', '+49 151 2345 6789')).kind).assertEqual('ok');
        expect(summary(secretsOf(await store.list()))).assertEqual('name=' + NAME);
        await store.remove('name', NAME);
      }
    })

    it('an_empty_or_overlong_value_is_refused_and_nothing_is_stored', 0, async () => {
      let long = '';
      for (let i = 0; i <= MAX_SECRET_CHARS; i++) {
        long += 'a';
      }
      for (const store of stores()) {
        const empty = await store.save('name', '   ');
        expect(empty.kind).assertEqual('failed');
        expect((empty as SecretFailed).reason).assertEqual('empty');
        const over = await store.save('address', long);
        expect(over.kind).assertEqual('failed');
        expect((over as SecretFailed).reason).assertEqual('too_long');
        expect(secretsOf(await store.list()).length).assertEqual(0);
      }
    })

    it('values_of_one_space_are_not_listed_in_another', 0, async () => {
      const a = new AssetOwnerSecrets(freshSpace());
      const b = new AssetOwnerSecrets(freshSpace());
      await a.save('name', NAME);
      expect(secretsOf(await b.list()).length).assertEqual(0);
      expect((await b.remove('name', NAME)).kind).assertEqual('not_found');
      await a.remove('name', NAME);
    })

    it('the_agent_loads_every_value_the_owner_saved_with_its_kind_from_another_store_instance', 0, async () => {
      const space = freshSpace();
      const ui = new AssetOwnerSecrets(space);
      await ui.save('phone', '+49 151 2345 6789');
      await ui.save('name', NAME);
      const agent = new AssetOwnerSecrets(space);
      expect(summary(loaded(await agent.load()))).assertEqual('name=' + NAME + '|phone=+49 151 2345 6789');
      await ui.remove('phone', '+49 151 2345 6789');
      await ui.remove('name', NAME);
      expect(loaded(await agent.load()).length).assertEqual(0);
      const fake = new FakeOwnerSecrets();
      await fake.save('iban', IBAN);
      expect(summary(loaded(await fake.load()))).assertEqual('iban=' + IBAN);
    })

    // "Add from photo" saves each kept field as a detail named by its label; the agent types it only into a field
    // with that label, so the label must come back exactly, also after an app restart.
    it('a_detail_comes_back_with_its_label_after_a_restart_and_is_removed_by_label', 0, async () => {
      const space = freshSpace();
      const first = new AssetOwnerSecrets(space);
      expect((await first.save('detail', 'L7X4K2P9R', 'Document number')).kind).assertEqual('ok');
      expect((await first.save('name', NAME)).kind).assertEqual('ok');
      expect((await first.save('detail', '12.03.1994', 'Date of birth')).kind).assertEqual('ok');
      const later = new AssetOwnerSecrets(space);
      expect(summary(loaded(await later.load())))
        .assertEqual('name=' + NAME + '|detail(Document number)=L7X4K2P9R|detail(Date of birth)=12.03.1994');
      expect((await later.remove('detail', '12.03.1994', 'Date of expiry')).kind).assertEqual('not_found');
      expect((await later.remove('detail', '12.03.1994', 'Date of birth')).kind).assertEqual('ok');
      expect((await later.remove('detail', 'L7X4K2P9R', 'Document number')).kind).assertEqual('ok');
      expect((await later.remove('name', NAME)).kind).assertEqual('ok');
      expect(secretsOf(await first.list()).length).assertEqual(0);
    })

    it('one_value_under_two_labels_is_two_details_and_the_same_label_and_value_twice_is_one', 0, async () => {
      for (const store of stores()) {
        await store.save('detail', '12.03.1994', 'Date of birth');
        await store.save('detail', '12.03.1994', 'Date of birth');
        await store.save('detail', '12.03.1994', 'Member since');
        expect(summary(secretsOf(await store.list())))
          .assertEqual('detail(Date of birth)=12.03.1994|detail(Member since)=12.03.1994');
        await store.remove('detail', '12.03.1994', 'Date of birth');
        await store.remove('detail', '12.03.1994', 'Member since');
      }
    })

    it('a_detail_without_a_label_is_refused_and_nothing_is_stored', 0, async () => {
      for (const store of stores()) {
        const r = await store.save('detail', 'L7X4K2P9R', '  ');
        expect(r.kind).assertEqual('failed');
        expect((r as SecretFailed).reason).assertEqual('empty');
        expect(secretsOf(await store.list()).length).assertEqual(0);
      }
    })

    it('a_missing_store_gives_the_agent_unavailable_and_any_other_store_error_failed', 0, () => {
      expect(loadResultOf(secretFailed('unavailable', 'asset 24000001: x')).kind).assertEqual('unavailable');
      expect(loadResultOf(secretFailed('locked', 'asset 24000005: x')).kind).assertEqual('failed');
      expect(loadResultOf(secretFailed('denied', 'asset 24000004: x')).kind).assertEqual('failed');
      expect(loadResultOf(secretFailed('failed', 'asset 24000008: x')).kind).assertEqual('failed');
    })

    it('a_locked_device_or_a_missing_store_is_reported_as_such_not_as_a_generic_failure', 0, () => {
      expect(reasonOf(24000005)).assertEqual('locked');
      expect(reasonOf(24000001)).assertEqual('unavailable');
      expect(reasonOf(24000017)).assertEqual('unavailable');
      expect(reasonOf(24000004)).assertEqual('denied');
      expect(reasonOf(24000008)).assertEqual('failed');
    })
  })
}
