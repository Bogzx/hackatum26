import { UIAbility } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';

const DOMAIN = 0xB1F0;
const TAG = 'BFUI';
// The agent's screen, in the House Rules app (a link, because an app may not start another app's ability by name).
const AGENT_LINK = 'blindfold://agent';
// If the agent's screen has not taken over by then, the page says so instead of waiting for ever.
const TAKE_OVER_MS = 6000;

// The "Agent Assistant" launcher icon: shows a plain page, opens the agent's screen from the foreground and ends once
// that screen has taken over. The link is sent only when the page is loaded AND this ability is in the foreground (a
// start from a window that is not shown yet is dropped on the Mate), and this ability ends when it is moved to the
// background by the agent's screen, not when the link was accepted: an accepted link that shows nothing leaves the
// page up, with its text, instead of an icon that opens nothing.
export default class EntryAbility extends UIAbility {
  private loaded: boolean = false;
  private foreground: boolean = false;
  private linking: boolean = false;
  private linked: boolean = false;
  private timer: number = -1;

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index', (err: BusinessError) => {
      if (err.code) {
        hilog.error(DOMAIN, TAG, 'the page did not load %{public}d', err.code);
      }
      this.loaded = true;
      this.openAgent();
    });
  }

  onForeground(): void {
    this.foreground = true;
    this.openAgent();
  }

  onBackground(): void {
    this.foreground = false;
    if (this.linked) {
      clearTimeout(this.timer);
      this.context.terminateSelf();
    }
  }

  private openAgent(): void {
    if (!this.loaded || !this.foreground || this.linking) {
      return;
    }
    this.linking = true;
    this.linked = false;
    AppStorage.setOrCreate('assistantFailed', false);
    this.context.openLink(AGENT_LINK)
      .then(() => {
        this.linked = true;
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.failed(), TAKE_OVER_MS);
      })
      .catch((err: BusinessError) => {
        hilog.error(DOMAIN, TAG, 'the agent screen did not open %{public}d', err.code);
        this.failed();
      });
  }

  // A later tap on the icon, with this ability still alive, tries again.
  private failed(): void {
    this.linking = false;
    this.linked = false;
    AppStorage.setOrCreate('assistantFailed', true);
  }
}
