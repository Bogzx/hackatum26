import { describe, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { DeviceAction, SCREEN_TARGET } from 'blindfold_core';
import { enableExtension, observe, perform } from './BusDebug';

// Settings opens on its main list, scrolled to the top. Needs the demo installed (scripts/install-demo.sh).
const SETTINGS = 'com.ohos.settings';

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

async function openSettings(): Promise<void> {
  const d = abilityDelegatorRegistry.getAbilityDelegator();
  await d.executeShellCommand('aa force-stop ' + SETTINGS);
  await d.executeShellCommand('aa start -b ' + SETTINGS + ' -a com.ohos.settings.MainAbility');
  await sleep(2500);
}

export default function scrollEffectTest() {
  describe('ScrollEffect', () => {
    // The model learns the list is at its end instead of scrolling the same way again and again.
    it('a_scroll_past_the_end_of_a_list_fails_instead_of_reporting_ok', 0, async () => {
      await enableExtension();
      await openSettings();
      expect((await observe())?.kind).assertEqual('ok');
      const up: DeviceAction = { type: 'scroll', target: SCREEN_TARGET, direction: 'up' };
      const r = await perform(up);
      expect(r?.kind).assertEqual('failed');
    })

    it('a_scroll_that_moves_the_list_is_ok', 0, async () => {
      await openSettings();
      expect((await observe())?.kind).assertEqual('ok');
      const down: DeviceAction = { type: 'scroll', target: SCREEN_TARGET, direction: 'down' };
      const r = await perform(down);
      await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand('aa force-stop ' + SETTINGS);
      expect(r?.kind).assertEqual('ok');
    })
  })
}
