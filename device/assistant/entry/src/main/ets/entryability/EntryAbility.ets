import { UIAbility } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';

const DOMAIN = 0xB1F0;
const TAG = 'BFUI';
// The agent's screen, in the House Rules app (a link, because an app may not start another app's ability by name).
const AGENT_LINK = 'blindfold://agent';

// The "Agent Assistant" launcher icon: opens the agent's screen and ends.
export default class EntryAbility extends UIAbility {
  private stage: window.WindowStage | undefined = undefined;

  onWindowStageCreate(windowStage: window.WindowStage): void {
    this.stage = windowStage;
  }

  onForeground(): void {
    this.context.openLink(AGENT_LINK)
      .then(() => this.context.terminateSelf())
      .catch((err: BusinessError) => {
        hilog.error(DOMAIN, TAG, 'the agent screen did not open %{public}d', err.code);
        this.stage?.loadContent('pages/Index');
      });
  }
}
