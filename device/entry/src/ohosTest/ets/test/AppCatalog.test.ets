import { describe, it, expect } from '@ohos/hypium';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { commonEventManager } from '@kit.BasicServicesKit';
import { ActionOutcome, AppListResult, AppListOk } from 'blindfold_core';
import { EVENT_TO_EXT, EVENT_TO_UI, publish, subscribe, unsubscribe } from '../../../main/ets/bus/Bus';
import { DebugCommand, DebugReply } from '../../../main/ets/bus/Messages';
import { enableExtension } from './BusDebug';

// The catalog on the stock emulator home screen: Messaging and Camera are only in the dock at the bottom, Contacts
// is a home page icon and also the dock's Phone. Needs the demo installed (scripts/install-demo.sh).
const MESSAGING = 'com.ohos.mms';
const CAMERA = 'com.ohos.camera';
const CONTACTS = 'com.ohos.contacts';
const REPLY_MS = 20000;

async function debugCommand(cmd: string, app: string): Promise<string> {
  let sub: commonEventManager.CommonEventSubscriber | undefined = undefined;
  try {
    const reply = new Promise<string>((resolve) => {
      setTimeout(() => resolve(''), REPLY_MS);
      subscribe(EVENT_TO_UI, (data: string) => {
        const r = JSON.parse(data) as DebugReply;
        if (r.kind === 'debug_reply' && r.cmd === cmd) {
          resolve(r.payload);
        }
      }).then((s: commonEventManager.CommonEventSubscriber) => {
        sub = s;
        const c: DebugCommand = { kind: 'debug', cmd: cmd, app: app, gateway: '', delayMs: 0 };
        publish(EVENT_TO_EXT, JSON.stringify(c)).catch((e: Error) => {
          hilog.error(0xB1F0, 'BFTEST', 'publish failed %{public}s', JSON.stringify(e));
        });
      });
    });
    return await reply;
  } finally {
    if (sub !== undefined) {
      unsubscribe(sub);
    }
  }
}

async function open(app: string): Promise<ActionOutcome | undefined> {
  const payload = await debugCommand('open', app);
  return payload === '' ? undefined : JSON.parse(payload) as ActionOutcome;
}

async function stop(app: string): Promise<void> {
  await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand('aa force-stop ' + app);
}

export default function appCatalogTest() {
  describe('AppCatalog', () => {
    it('the_agent_lists_apps_that_are_only_in_the_dock', 0, async () => {
      await enableExtension();
      const payload = await debugCommand('apps', '');
      const r = JSON.parse(payload === '' ? '{"kind":"error"}' : payload) as AppListResult;
      expect(r.kind).assertEqual('ok');
      const apps = (r as AppListOk).apps.map(a => a.app);
      expect(apps.indexOf(MESSAGING) >= 0).assertTrue();
      expect(apps.indexOf(CAMERA) >= 0).assertTrue();
      expect(apps.filter(a => a === CONTACTS).length).assertEqual(1);
    })

    it('the_agent_opens_an_app_that_is_only_in_the_dock', 0, async () => {
      await stop(MESSAGING);
      const r = await open(MESSAGING);
      await stop(MESSAGING);
      expect(r?.kind).assertEqual('ok');
    })
  })
}
