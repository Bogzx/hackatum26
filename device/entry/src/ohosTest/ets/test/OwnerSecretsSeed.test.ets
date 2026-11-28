import { describe, it, expect } from '@ohos/hypium';
import { AssetOwnerSecrets, OWNER_SPACE } from '../../../main/ets/vault/AssetOwnerSecrets';

// Saves or removes a synthetic owner name in the owner's real space, for scripts/vault-masked.mjs, which then
// checks that the agent masks it on every screen. Registered only when the runner gets `-s vault_seed save` or
// `-s vault_seed remove` (List.test.ets), so a normal test run never touches the owner's values.
// Both words are on core's common-word list, so only the saved owner name can get it masked.
export const SEED_NAME = 'Hope Field';

export default function ownerSecretsSeedTest(action: string) {
  describe('OwnerSecretsSeed', () => {
    it('the_synthetic_owner_name_is_saved_or_removed_as_the_driver_asked', 0, async () => {
      const store = new AssetOwnerSecrets(OWNER_SPACE);
      if (action === 'save') {
        expect((await store.save('name', SEED_NAME)).kind).assertEqual('ok');
      } else if (action === 'remove') {
        expect((await store.remove('name', SEED_NAME)).kind === 'failed').assertFalse();
      } else {
        expect(action).assertEqual('save or remove');
      }
    })
  })
}
