import { agentSession } from '../ui/session/AgentSession';
import { AgentScreen } from '../ui/view/AgentScreen';
import { Theme } from '../ui/view/Theme';

@Entry
@Component
struct Index {
  // Back on a pending approval means Block; it never leaves the approval unanswered behind the screen.
  onBackPress(): boolean {
    if (agentSession.approval !== undefined) {
      agentSession.decide(false);
      return true;
    }
    return agentSession.question !== undefined;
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
