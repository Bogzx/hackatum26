import { AbilityConstant, ConfigurationConstant, UIAbility, Want } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';
import { connectUi } from '../ui/composition';
import { houseModel } from '../ui/house/HouseModel';
import { askToNotify } from '../ui/house/StatusNotifier';

const DOMAIN = 0xB1F0;
const TAG = 'BFUI';

// The "House Rules" launcher icon (the bundle's one icon), and where its notification leads. It takes no parameters.
export default class HouseAbility extends UIAbility {
  private loaded: boolean = false; // the consent dialog needs the screen's content

  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    try {
      this.context.getApplicationContext().setColorMode(ConfigurationConstant.ColorMode.COLOR_MODE_NOT_SET);
    } catch (err) {
      hilog.error(DOMAIN, TAG, 'Failed to set colorMode. Cause: %{public}s', JSON.stringify(err));
    }
    connectUi(this.context);
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/House', (err) => {
      if (err.code) {
        hilog.error(DOMAIN, TAG, 'Failed to load the content. Cause: %{public}s', JSON.stringify(err));
        return;
      }
      this.loaded = true;
      this.start();
    });
  }

  // The owner may have swiped the notification away, or allowed notifications in Settings. A screen first opened
  // for an approval has not asked yet: it asks when it comes back between tasks.
  onForeground(): void {
    if (this.loaded) {
      this.start();
    } else {
      houseModel.refresh(true);
    }
  }

  // The consent dialog is asked for here only: on the agent's screen it would sit over a task. The system shows it
  // once.
  private start(): void {
    if (!houseModel.mayAskConsent()) {
      houseModel.refresh(true);
      return;
    }
    askToNotify(this.context).then(() => houseModel.refresh(true));
  }
}
