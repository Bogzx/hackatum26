import { pictureText } from '../ui/pictures/PictureText';
import { agentSession } from '../ui/session/AgentSession';
import { AgentScreen } from '../ui/view/AgentScreen';
import { onBack } from '../ui/view/Prompts';
import { Theme } from '../ui/view/Theme';

@Entry
@Component
struct Index {
  // The steps of a run arrive while another app is in front, where the log cannot scroll; catch up on return.
  onPageShow(): void {
    agentSession.showLatest();
    // The owner may come back from Settings.
    pictureText.refresh();
  }

  onBackPress(): boolean {
    return onBack();
  }

  build() {
    Column() {
      AgentScreen()
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Theme.surface)
  }
}
