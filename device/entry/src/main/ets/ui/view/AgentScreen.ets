import { DetailsModel, detailsModel } from '../details/DetailsModel';
import { DetailsScreen } from '../details/DetailsScreen';
import { agentSession, AgentSession } from '../session/AgentSession';
import { photoImport, PhotoImportModel } from '../../vault/PhotoImportModel';
import { PhotoImportScreen } from '../../vault/PhotoImportScreen';
import { Header } from './Header';
import { Prompts } from './Prompts';
import { ResultCard, StepLog } from './StepLog';
import { TaskPanel } from './TaskPanel';
import { Strings } from '../strings';
import { Theme } from './Theme';

const PROBE_EVERY_MS = 5000;

@ComponentV2
export struct AgentScreen {
  @Local session: AgentSession = agentSession;
  @Local details: DetailsModel = detailsModel;
  @Local photo: PhotoImportModel = photoImport;
  private timer: number = -1;

  // A photo saved from the task screen's "+": one line says so, without values.
  @Monitor('photo.phase')
  photoChanged(): void {
    if (this.photo.phase === 'saved' && !this.details.open) {
      this.session.photoNote = Strings.photoSaved(this.photo.saved);
    }
  }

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
      } else if (this.photo.isOpen()) {
        PhotoImportScreen()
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
        Prompts()
      }
    }
    .width('100%')
    .height('100%')
  }
}
