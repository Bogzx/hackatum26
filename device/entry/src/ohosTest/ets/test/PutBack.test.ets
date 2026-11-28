import { describe, it, expect } from '@ohos/hypium';
import { Foreground } from '../../../main/ets/agent/Foreground';
import { LauncherAppCatalog } from '../../../main/ets/agent/LauncherAppCatalog';
import { RecentsDevice, recentsContext } from './RecentsTree';

const AGENT = 'org.blindfold.agent';

export default function putBackTest() {
  describe('PutBack', () => {
    // After an approval the agent's screen goes away and the app comes back: on the screen the task was on, or the
    // next step's target (the dialer's number field) is gone.
    it('after_an_approval_the_app_comes_back_on_the_screen_it_was_on', 0, async () => {
      const device = new RecentsDevice();
      const ctx = recentsContext(device);
      const foreground = new Foreground(ctx, new LauncherAppCatalog(ctx, AGENT), AGENT);
      const r = await foreground.restore('com.ohos.contacts');
      expect(r.kind).assertEqual('ok');
      expect(device.front === device.phoneTab).assertTrue();
    })
  })
}
