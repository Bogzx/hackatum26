import { describe, it, expect } from '@ohos/hypium';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { commonEventManager } from '@kit.BasicServicesKit';
import { ActionOutcome } from 'blindfold_core';
import { EVENT_TO_EXT, EVENT_TO_UI, publish, subscribe, unsubscribe } from '../../../main/ets/bus/Bus';
import { DebugCommand, DebugReply } from '../../../main/ets/bus/Messages';
import { enableExtension } from './BusDebug';

// Contacts asks for the contacts permission on its first start, in a dialog window of the permission manager that
// opens in front of it. Needs the demo installed (scripts/install-demo.sh).
const CONTACTS = 'com.ohos.contacts';
const PERMISSIONS = 'com.ohos.permissionmanager';
const REPLY_MS = 20000;

async function open(app: string): Promise<ActionOutcome | undefined> {
  let sub: commonEventManager.CommonEventSubscriber | undefined = undefined;
  try {
    const reply = new Promise<string>((resolve) => {
      setTimeout(() => resolve(''), REPLY_MS);
      subscribe(EVENT_TO_UI, (data: string) => {
        const r = JSON.parse(data) as DebugReply;
        if (r.kind === 'debug_reply' && r.cmd === 'open') {
          resolve(r.payload);
        }
      }).then((s: commonEventManager.CommonEventSubscriber) => {
        sub = s;
        const c: DebugCommand = { kind: 'debug', cmd: 'open', app: app, gateway: '', delayMs: 0 };
        publish(EVENT_TO_EXT, JSON.stringify(c)).catch((e: Error) => {
          hilog.error(0xB1F0, 'BFTEST', 'publish failed %{public}s', JSON.stringify(e));
        });
      });
    });
    const payload = await reply;
    return payload === '' ? undefined : JSON.parse(payload) as ActionOutcome;
  } finally {
    if (sub !== undefined) {
      unsubscribe(sub);
    }
  }
}

async function shell(cmd: string): Promise<string> {
  const r = await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand(cmd);
  return r.stdResult;
}

export default function launchDialogTest() {
  describe('LaunchDialog', () => {
    it('an_app_that_opens_behind_a_permission_dialog_counts_as_opened', 0, async () => {
      await enableExtension();
      await shell('aa force-stop ' + CONTACTS);
      await shell('aa force-stop ' + PERMISSIONS);
      await shell('atm perm -r -b ' + CONTACTS);
      const r = await open(CONTACTS);
      const processes = await shell('ps -ef');
      await shell('aa force-stop ' + CONTACTS);
      await shell('aa force-stop ' + PERMISSIONS);
      // The dialog must really have been in front, or the test proves nothing.
      expect(processes.indexOf(PERMISSIONS) >= 0).assertTrue();
      expect(r?.kind).assertEqual('ok');
    })
  })
}
