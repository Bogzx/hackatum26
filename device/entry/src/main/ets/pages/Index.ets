import { detailsModel } from '../ui/details/DetailsModel';
import { pictureText } from '../ui/pictures/PictureText';
import { agentSession } from '../ui/session/AgentSession';
import { AgentScreen } from '../ui/view/AgentScreen';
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

  // Back on a pending approval means Block; it never leaves the approval unanswered behind the screen.
  onBackPress(): boolean {
    if (agentSession.approval !== undefined) {
      agentSession.decide(false);
      return true;
    }
    if (agentSession.question !== undefined) {
      return true;
    }
    if (detailsModel.open) {
      detailsModel.close();
      return true;
    }
    return false;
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
