import { describe, it, expect } from '@ohos/hypium';
import { LauncherAppCatalog } from '../../../main/ets/agent/LauncherAppCatalog';
import { CHAT_ICON_IMAGE, launcherHome720, recorderContext, TapRecorder } from './LauncherTree';

const AGENT = 'org.blindfold.agent';

export default function launcherTapTest() {
  describe('LauncherTap', () => {
    // At 720x1440 the centre of an icon cell is on the app's label, which does not start the app.
    it('opening_an_app_at_720x1440_touches_its_icon_not_its_label', 0, async () => {
      const recorder = new TapRecorder(launcherHome720());
      const catalog = new LauncherAppCatalog(recorderContext(recorder), AGENT);
      await catalog.launch('org.blindfold.fixture.chat');
      expect(recorder.taps.length).assertEqual(1);
      const x = recorder.taps[0][0];
      const y = recorder.taps[0][1];
      const b = CHAT_ICON_IMAGE;
      expect(x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]).assertTrue();
    })
  })
}
