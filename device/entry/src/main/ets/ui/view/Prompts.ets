import { detailsModel } from '../details/DetailsModel';
import { agentSession, AgentSession } from '../session/AgentSession';
import { ApprovalDialog, AskDialog } from './Dialogs';
import { Theme } from './Theme';

// The agent's pending question or approval over whichever of the app's two screens is in front.
@ComponentV2
export struct Prompts {
  @Local session: AgentSession = agentSession;

  build() {
    Column() {
      if (this.session.approval !== undefined) {
        ApprovalDialog()
      } else {
        AskDialog()
      }
    }
    .width('100%')
    .height('100%')
    .padding({ left: 16, right: 16, top: this.session.approval !== undefined ? 16 : 64, bottom: 16 })
    // The question sits high so that the keyboard does not cover its buttons.
    .justifyContent(this.session.approval !== undefined ? FlexAlign.Center : FlexAlign.Start)
    .backgroundColor(Theme.scrim)
  }
}

// Back on either screen: a pending approval is Blocked (never left unanswered behind the screen), a question stays,
// My details closes. False: nothing of ours to close.
export function onBack(): boolean {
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
