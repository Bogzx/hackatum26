import { DetailsModel, detailsModel } from '../details/DetailsModel';
import { DetailsScreen } from '../details/DetailsScreen';
import { agentSession, AgentSession } from '../session/AgentSession';
import { ApprovalDialog, AskDialog } from './Dialogs';
import { Header } from './Header';
import { ResultCard, StepLog } from './StepLog';
import { TaskPanel } from './TaskPanel';
import { Strings } from '../strings';
import { Theme } from './Theme';

const PROBE_EVERY_MS = 5000;

@ComponentV2
export struct AgentScreen {
  @Local session: AgentSession = agentSession;
  @Local details: DetailsModel = detailsModel;
  private timer: number = -1;

  aboutToAppear(): void {
    this.session.checkGateway();
    this.timer = setInterval(() => {
      this.session.checkGateway();
    }, PROBE_EVERY_MS);
  }

  aboutToDisappear(): void {
    clearInterval(this.timer);
  }

  build() {
    Stack() {
      if (this.details.open) {
        DetailsScreen()
      } else {
        Column() {
          Header()
          TaskPanel()
          if (this.session.detailsMissing) {
            Text(Strings.detailsMissing)
              .id('details_missing')
              .fontSize(13)
              .fontColor(Theme.warning)
              .width('100%')
              .padding({ left: 16, right: 16, top: 8, bottom: 8 })
              .backgroundColor(Theme.warningSurface)
          }
          ResultCard()
          Column() {
            StepLog()
          }
          .width('100%')
          .layoutWeight(1)
        }
        .width('100%')
        .height('100%')
        .backgroundColor(Theme.background)
      }

      if (this.session.question !== undefined || this.session.approval !== undefined) {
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
    .width('100%')
    .height('100%')
  }
}
