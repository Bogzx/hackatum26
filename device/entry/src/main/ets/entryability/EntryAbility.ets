import { AbilityConstant, bundleManager, ConfigurationConstant, UIAbility, Want, wantAgent, WantAgent } from '@kit.AbilityKit';
import { commonEventManager } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';
import { EVENT_TO_EXT, EVENT_TO_UI, publish, subscribe, unsubscribe } from '../bus/Bus';
import { tryNapi } from '../agentext/Dyn';

const DOMAIN = 0xB1F0;
const TAG = 'BFUI';

class ProbeCmd {
  probe: string;
  arg: string;
  arg2: string;
  delay: string;

  constructor(probe: string, arg: string, arg2: string, delay: string) {
    this.probe = probe;
    this.arg = arg;
    this.arg2 = arg2;
    this.delay = delay;
  }
}

function param(want: Want, name: string): string {
  const p = want.parameters;
  if (!p) {
    return '';
  }
  const v = p[name];
  return typeof v === 'string' ? (v as string) : '';
}

export default class EntryAbility extends UIAbility {
  private sub: commonEventManager.CommonEventSubscriber | undefined = undefined;

  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    try {
      this.context.getApplicationContext().setColorMode(ConfigurationConstant.ColorMode.COLOR_MODE_NOT_SET);
    } catch (err) {
      hilog.error(DOMAIN, TAG, 'Failed to set colorMode. Cause: %{public}s', JSON.stringify(err));
    }
    subscribe(EVENT_TO_UI, (data: string) => {
      hilog.info(DOMAIN, TAG, 'from ext %{public}s', data.slice(0, 3000));
    }).then((s: commonEventManager.CommonEventSubscriber) => {
      this.sub = s;
      hilog.info(DOMAIN, TAG, 'subscribed to %{public}s', EVENT_TO_UI);
      this.handle(want);
    });
  }

  onNewWant(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    this.handle(want);
  }

  onDestroy(): void {
    if (this.sub) {
      unsubscribe(this.sub);
    }
  }

  private handle(want: Want): void {
    const probe = param(want, 'probe');
    if (probe === '') {
      return;
    }
    const cmd = new ProbeCmd(probe, param(want, 'arg'), param(want, 'arg2'), param(want, 'delay'));
    if (probe.startsWith('ui_')) {
      const d = Number(cmd.delay);
      setTimeout(() => this.runUiProbe(cmd), d > 0 ? d : 0);
      return;
    }
    publish(EVENT_TO_EXT, JSON.stringify(cmd)).then(() => {
      hilog.info(DOMAIN, TAG, 'sent %{public}s', probe);
    }).catch((e: Error) => {
      hilog.error(DOMAIN, TAG, 'send failed %{public}s', JSON.stringify(e));
    });
  }

  private runUiProbe(cmd: ProbeCmd): void {
    const probe = cmd.probe;
    {
      this.uiProbe(cmd).then((r: string) => {
        hilog.info(DOMAIN, TAG, 'ui probe %{public}s: %{public}s', probe, r.slice(0, 3000));
      }).catch((e: Error) => {
        hilog.info(DOMAIN, TAG, 'ui probe %{public}s: err %{public}s', probe, JSON.stringify(e));
      });
    }
  }

  private async uiProbe(cmd: ProbeCmd): Promise<string> {
    switch (cmd.probe) {
      case 'ui_open': {
        const w: Want = { bundleName: cmd.arg, abilityName: cmd.arg2 };
        await this.context.startAbility(w);
        return 'ok';
      }
      case 'ui_wantagent': {
        const w: Want = { bundleName: cmd.arg, abilityName: cmd.arg2 };
        const info: wantAgent.WantAgentInfo = {
          wants: [w],
          actionType: wantAgent.OperationType.START_ABILITY,
          requestCode: 1,
          actionFlags: [wantAgent.WantAgentFlags.UPDATE_PRESENT_FLAG]
        };
        const agent: WantAgent = await wantAgent.getWantAgent(info);
        const trig: wantAgent.TriggerInfo = { code: 0 };
        return new Promise<string>((resolve) => {
          wantAgent.trigger(agent, trig, (err, data) => {
            resolve(err && err.code ? `err ${JSON.stringify(err)}` : `ok triggered ${JSON.stringify(data)}`);
          });
        });
      }
      case 'ui_bundleinfo': {
        const flags = bundleManager.BundleFlag.GET_BUNDLE_INFO_WITH_APPLICATION |
          bundleManager.BundleFlag.GET_BUNDLE_INFO_WITH_HAP_MODULE |
          bundleManager.BundleFlag.GET_BUNDLE_INFO_WITH_ABILITY;
        const info = await bundleManager.getBundleInfo(cmd.arg, flags);
        return JSON.stringify(info).slice(0, 1500);
      }
      case 'ui_napi':
        return tryNapi(cmd.arg, cmd.arg2, [0x1]);
      default:
        return 'unknown';
    }
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index', (err) => {
      if (err.code) {
        hilog.error(DOMAIN, TAG, 'Failed to load the content. Cause: %{public}s', JSON.stringify(err));
      }
    });
  }
}
