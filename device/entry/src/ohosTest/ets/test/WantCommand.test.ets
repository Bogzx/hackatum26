import { describe, it, expect } from '@ohos/hypium';
import { Want } from '@kit.AbilityKit';
import { StartCommand } from 'blindfold_core';
import { DebugCommand } from '../../../main/ets/bus/Messages';
import { commandFromWant, WantOk, WantRefused } from '../../../main/ets/entryability/WantCommand';

// Want parameters EntryAbility received on the emulator (OpenHarmony 7.0, 2026-11-28), logged unchanged:
// FROM_APP from a second app (org.blindfold.callerprobe) that called startAbility with task, blindfold off, its own
// gateway and spoofed caller keys (callerUid 0, callerBundleName '', isShellCall true), which the system replaced;
// FROM_SHELL from `aa start ... --ps cmd apps` in `hdc shell`, also passing spoofed caller keys.
const FROM_APP: string =
  '{"blindfold":"off","component.startup.newRules":true,"gateway":"http://10.0.2.2:9999","isCallBySCB":false,"isShellCall":false,"moduleName":"entry","ohos.aafwk.param.app.requestId":3,"ohos.aafwk.param.callerAbilityName":"EntryAbility","ohos.aafwk.param.callerAppId":"org.blindfold.callerprobe_BFfPAuu5prLiQXG+FcmSKJqtRjeDDZgfAeitKsSM3tzhHk2oN/UD0vHGbgIrVD8fv8igUZEJFsOTNM4DbovGGJo=","ohos.aafwk.param.callerAppIdentifier":"","ohos.aafwk.param.callerBundleName":"org.blindfold.callerprobe","ohos.aafwk.param.callerPid":2155,"ohos.aafwk.param.callerToken":537134355,"ohos.aafwk.param.callerUid":20010054,"ohos.aafwk.param.displayId":0,"ohos.dlp.params.sandbox":false,"ohos.param.callerAppCloneIndex":0,"ohos.params.gamePrelaunch":false,"task":"probe task from a foreign app"}';
const FROM_SHELL: string =
  '{"cmd":"apps","component.startup.newRules":true,"isCallBySCB":false,"isShellCall":true,"moduleName":"entry","ohos.aafwk.param.app.requestId":1,"ohos.aafwk.param.callerAbilityName":"","ohos.aafwk.param.callerBundleName":"","ohos.aafwk.param.callerNativeName":"_hdcd","ohos.aafwk.param.callerPid":2062,"ohos.aafwk.param.callerToken":805531644,"ohos.aafwk.param.callerUid":0,"ohos.aafwk.param.displayId":0,"ohos.dlp.params.sandbox":false,"ohos.param.callerAppCloneIndex":0,"ohos.params.gamePrelaunch":false}';

function want(parameters: string): Want {
  const w: Want = {
    bundleName: 'org.blindfold.agent', abilityName: 'EntryAbility', parameters: JSON.parse(parameters) as Record<string, Object>
  };
  return w;
}

export default function wantCommandTest() {
  describe('WantCommand', () => {
    it('another_app_cannot_start_a_task_with_blindfold_off_against_its_own_gateway', 0, () => {
      const r = commandFromWant(want(FROM_APP));
      expect(r.kind).assertEqual('refused');
      expect((r as WantRefused).callerUid).assertEqual(20010054);
      expect((r as WantRefused).callerBundle).assertEqual('org.blindfold.callerprobe');
    })

    it('another_app_cannot_send_debug_commands', 0, () => {
      const p = JSON.parse(FROM_APP) as Record<string, Object>;
      p['cmd'] = 'observe';
      p['task'] = '';
      const w: Want = { bundleName: 'org.blindfold.agent', abilityName: 'EntryAbility', parameters: p };
      expect(commandFromWant(w).kind).assertEqual('refused');
    })

    it('the_shell_still_sends_debug_commands_for_the_e2e_tests', 0, () => {
      const r = commandFromWant(want(FROM_SHELL));
      expect(r.kind).assertEqual('ok');
      const debug = (r as WantOk).command as DebugCommand;
      expect(debug.kind).assertEqual('debug');
      expect(debug.cmd).assertEqual('apps');
    })

    it('the_shell_still_starts_a_task_with_blindfold_off_for_golden_path_2', 0, () => {
      const p = JSON.parse(FROM_SHELL) as Record<string, Object>;
      p['cmd'] = '';
      p['task'] = 'pay the landlord';
      p['blindfold'] = 'off';
      p['gateway'] = 'http://10.0.2.2:8111';
      const w: Want = { bundleName: 'org.blindfold.agent', abilityName: 'EntryAbility', parameters: p };
      const r = commandFromWant(w);
      expect(r.kind).assertEqual('ok');
      const start = (r as WantOk).command as StartCommand;
      expect(start.blindfold).assertEqual('off');
      expect(start.gateway).assertEqual('http://10.0.2.2:8111');
    })

    it('the_launcher_opening_the_app_starts_nothing', 0, () => {
      const p = JSON.parse(FROM_APP) as Record<string, Object>;
      p['task'] = '';
      const w: Want = { bundleName: 'org.blindfold.agent', abilityName: 'EntryAbility', parameters: p };
      expect(commandFromWant(w).kind).assertEqual('nothing');
    })
  })
}
