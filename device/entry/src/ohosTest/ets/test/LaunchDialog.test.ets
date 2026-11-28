import { describe, it, expect } from '@ohos/hypium';
import { LauncherAppCatalog } from '../../../main/ets/agent/LauncherAppCatalog';
import { RecentsDevice, recentsContext } from './RecentsTree';

const AGENT = 'org.blindfold.agent';

// Whether an app asks for a permission on the emulator depends on what was answered before, and the test runner's
// shell cannot reset it, so the dialog is the recorded one on a fake phone.
export default function launchDialogTest() {
  describe('LaunchDialog', () => {
    // Reported as failed, the model would open the app again instead of answering the dialog.
    it('an_app_that_opens_behind_a_permission_dialog_counts_as_opened', 0, async () => {
      const device = new RecentsDevice();
      device.dialogOnOpen = true;
      const r = await new LauncherAppCatalog(recentsContext(device), AGENT).launch('com.ohos.contacts');
      expect(device.front === device.dialog).assertTrue();
      expect(r.kind).assertEqual('ok');
    })
  })
}
