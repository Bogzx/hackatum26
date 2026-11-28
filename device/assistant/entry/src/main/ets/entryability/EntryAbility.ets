import { UIAbility } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';

const DOMAIN = 0xB1F0;
const TAG = 'BFUI';
// The agent's screen, in the House Rules app (a link, because an app may not start another app's ability by name).
const AGENT_LINK = 'blindfold://agent';

// The "Agent Assistant" launcher icon: shows a plain page, opens the agent's screen and ends. The page comes first:
// the Mate drops a start made by an ability that has no window yet.
export default class EntryAbility extends UIAbility {
  private loaded: boolean = false;

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index', (err: BusinessError) => {
      if (err.code) {
        hilog.error(DOMAIN, TAG, 'the page did not load %{public}d', err.code);
      }
      this.loaded = true;
      this.openAgent();
    });
  }

  // A tap on the icon while this ability is still alive (the link failed before): try again.
  onForeground(): void {
    if (this.loaded) {
      this.openAgent();
    }
  }

  // Ends only after the link was accepted; if it was not, the page says why and stays.
  private openAgent(): void {
    AppStorage.setOrCreate('assistantFailed', false);
    this.context.openLink(AGENT_LINK)
      .then(() => this.context.terminateSelf())
      .catch((err: BusinessError) => {
        hilog.error(DOMAIN, TAG, 'the agent screen did not open %{public}d', err.code);
        AppStorage.setOrCreate('assistantFailed', true);
      });
  }
}
