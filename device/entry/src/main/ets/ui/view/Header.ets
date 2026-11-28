import { common } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { detailsModel } from '../details/DetailsModel';
import { HOUSE_ABILITY } from '../house/StatusNotifier';
import { agentSession, AgentSession, DEFAULT_GATEWAY } from '../session/AgentSession';
import { Strings } from '../strings';
import { Theme } from './Theme';

@ComponentV2
export struct Header {
  @Local session: AgentSession = agentSession;

  private gatewayText(): string {
    if (this.session.gateway === 'checking') {
      return Strings.gatewayChecking;
    }
    return this.session.gateway === 'reachable' ? Strings.gatewayReachable : Strings.gatewayUnreachable;
  }

  private ink(): Resource {
    return this.session.blindfold ? Theme.text : Theme.onDanger;
  }

  // The default address says nothing to the user; another one, or one that does not answer, is worth showing.
  private showUrl(): boolean {
    return this.session.gateway === 'unreachable' || this.session.gatewayUrl !== DEFAULT_GATEWAY;
  }

  private dot(): Resource {
    if (this.session.gateway === 'checking') {
      return Theme.border;
    }
    return this.session.gateway === 'reachable' ? Theme.online : Theme.offline;
  }

  // The launcher shows one icon per bundle (this screen's), so House Rules is opened from here.
  private openHouse(): void {
    const context = this.getUIContext().getHostContext() as common.UIAbilityContext;
    context.startAbility({ bundleName: context.abilityInfo.bundleName, abilityName: HOUSE_ABILITY })
      .catch((err: BusinessError) => hilog.error(0xB1F0, 'BFUI', 'House Rules did not open %{public}d', err.code));
  }

  @Builder
  Open(id: string, label: string, open: () => void) {
    Button(label)
      .id(id)
      .fontSize(13)
      .height(32)
      .layoutWeight(1)
      .fontColor(Theme.accent)
      .backgroundColor(Theme.surface)
      .border({ width: 1, color: Theme.border })
      .onClick(open)
  }

  build() {
    Column({ space: 6 }) {
      Row({ space: 8 }) {
        Text(Strings.title)
          .id('header_title')
          .fontSize(20)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.ink())
          .layoutWeight(1)
        Text(Strings.demoBuild)
          .id('demo_build_tag')
          .fontSize(12)
          .fontColor(Theme.warning)
          .backgroundColor(Theme.warningSurface)
          .borderRadius(6)
          .padding({ left: 8, right: 8, top: 3, bottom: 3 })
      }.width('100%')

      Row({ space: 8 }) {
        Circle({ width: 8, height: 8 }).fill(this.dot())
        Column({ space: 1 }) {
          Text(this.gatewayText())
            .id('gateway_status')
            .fontSize(13)
            .fontColor(this.ink())
          if (this.showUrl()) {
            Text(this.session.gatewayUrl)
              .id('gateway_url')
              .fontSize(11)
              .fontColor(this.session.blindfold ? Theme.muted : Theme.onDanger)
              .maxLines(1)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
          }
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)

        if (this.session.gateway === 'unreachable') {
          Button(Strings.retry)
            .id('gateway_retry')
            .fontSize(13)
            .height(32)
            .fontColor(Theme.text)
            .backgroundColor(Theme.surface)
            .border({ width: 1, color: Theme.border })
            .onClick(() => {
              this.session.gateway = 'checking';
              this.session.checkGateway();
            })
        }
      }.width('100%')

      // Not during a task: the agent works on other apps, and both screens hold the owner's values.
      if (!this.session.busy()) {
        Row({ space: 8 }) {
          this.Open('house_open', Strings.houseTitle, () => {
            this.openHouse();
          })
          this.Open('details_open', Strings.myDetails, () => {
            detailsModel.show();
          })
        }.width('100%')
      }

      if (!this.session.blindfold) {
        Text(Strings.blindfoldOffBanner)
          .id('blindfold_off_banner')
          .fontSize(14)
          .fontWeight(FontWeight.Bold)
          .fontColor(Theme.onDanger)
          .width('100%')
      }
    }
    .width('100%')
    .padding({ left: 16, right: 16, top: 10, bottom: 10 })
    .backgroundColor(this.session.blindfold ? Theme.surface : Theme.danger)
  }
}
