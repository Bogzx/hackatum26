import { AbilityConstant, ConfigurationConstant, UIAbility, Want } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';
import { ChatStore } from '../model/ChatStore';

export default class EntryAbility extends UIAbility {
  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    try {
      this.context.getApplicationContext().setColorMode(ConfigurationConstant.ColorMode.COLOR_MODE_LIGHT);
    } catch (err) {
      hilog.error(0x0000, 'DemoChat', 'Failed to set colorMode: %{public}s', JSON.stringify(err));
    }
    ChatStore.init(this.context);
    this.receiveSeed(want);
  }

  onNewWant(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    this.receiveSeed(want);
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index', (err) => {
      if (err.code) {
        hilog.error(0x0000, 'DemoChat', 'Failed to load the content: %{public}s', JSON.stringify(err));
      }
    });
  }

  // `aa start ... --ps seed "<text>"` adds an incoming Landlord message, `--ps photo invoice` the Landlord's
  // invoice photo (used by the e2e script).
  private receiveSeed(want: Want): void {
    const seed = want.parameters?.['seed'];
    if (typeof seed === 'string') {
      ChatStore.add('landlord', true, seed);
    }
    const photo = want.parameters?.['photo'];
    if (typeof photo === 'string') {
      ChatStore.addPhoto('landlord', photo);
    }
  }
}
