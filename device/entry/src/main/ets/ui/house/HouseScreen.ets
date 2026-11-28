import { DetailsModel, detailsModel } from '../details/DetailsModel';
import { DetailsScreen } from '../details/DetailsScreen';
import { hiddenLine, orderedHidden } from '../session/Describe';
import { agentSession, AgentSession, TypedBack } from '../session/AgentSession';
import { HiddenValue } from '../control/Protocol';
import { Strings } from '../strings';
import { Prompts } from '../view/Prompts';
import { Theme } from '../view/Theme';
import { valueCount } from './HouseStatus';
import { HouseModel, houseModel } from './HouseModel';

// House Rules: the switch, what this task hid, and the way into the saved values.
@ComponentV2
export struct HouseScreen {
  @Local session: AgentSession = agentSession;
  @Local house: HouseModel = houseModel;
  @Local details: DetailsModel = detailsModel;

  aboutToAppear(): void {
    this.house.refresh();
  }

  @Monitor('details.open')
  detailsChanged(): void {
    if (!this.details.open) {
      this.house.refresh();
    }
  }

  @Builder
  Switch() {
    Row({ space: 12 }) {
      Column({ space: 4 }) {
        Text(this.session.blindfold ? Strings.houseOn : Strings.houseOff)
          .id('house_state')
          .fontSize(20)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.session.blindfold ? Theme.accent : Theme.danger)
        Text(this.session.blindfold ? Strings.blindfoldOnHint : Strings.blindfoldOffHint)
          .fontSize(13)
          .fontColor(Theme.text)
        if (this.session.busy()) {
          Text(Strings.switchNextTask).fontSize(12).fontColor(Theme.muted)
        }
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)

      Toggle({ type: ToggleType.Switch, isOn: this.session.blindfold })
        .id('house_switch')
        .accessibilityText(Strings.title)
        .selectedColor(Theme.accent)
        .width(56)
        .height(32)
        .onChange((on: boolean) => {
          this.session.setBlindfold(on);
        })
    }
    .width('100%')
    .padding(16)
    .borderRadius(16)
    .backgroundColor(this.session.blindfold ? Theme.successSurface : Theme.dangerSurface)
  }

  private thisTask(): string {
    if (this.session.busy()) {
      return Strings.taskRunning;
    }
    const hidden = this.session.hidden;
    return hidden === undefined ? Strings.noTaskYet : `${valueCount(hidden.total)} hidden from the cloud`;
  }

  @Builder
  Typed(item: TypedBack) {
    Column({ space: 2 }) {
      Text(item.phone).fontSize(15).fontFamily('monospace').fontColor(Theme.text)
      Text(`cloud saw ${item.cloud}`).fontSize(12).fontColor(Theme.muted)
    }
    .alignItems(HorizontalAlign.Start)
    .width('100%')
    .padding({ left: 12, right: 12, top: 10, bottom: 10 })
    .backgroundColor(Theme.surface)
    .borderRadius(Theme.radius)
  }

  @Builder
  Hidden(item: HiddenValue) {
    Column({ space: 2 }) {
      Text(item.value).fontSize(15).fontFamily('monospace').fontColor(Theme.text)
      Text(`cloud saw ${item.handle}`).fontSize(12).fontColor(Theme.muted)
    }
    .alignItems(HorizontalAlign.Start)
    .width('100%')
    .padding({ left: 12, right: 12, top: 10, bottom: 10 })
    .backgroundColor(Theme.surface)
    .borderRadius(Theme.radius)
  }

  @Builder
  Home() {
    Column() {
      Row({ space: 8 }) {
        Text(Strings.houseTitle)
          .id('house_title')
          .fontSize(20)
          .fontWeight(FontWeight.Bold)
          .fontColor(Theme.text)
          .layoutWeight(1)
        Text(Strings.demoBuild)
          .fontSize(12)
          .fontColor(Theme.warning)
          .backgroundColor(Theme.warningSurface)
          .borderRadius(6)
          .padding({ left: 8, right: 8, top: 3, bottom: 3 })
      }
      .width('100%')
      .padding({ left: 16, right: 16, top: 10, bottom: 10 })
      .backgroundColor(Theme.surface)

      Scroll() {
        Column({ space: 8 }) {
          this.Switch()
          if (this.house.notice !== 'posted') {
            Text(this.house.notice === 'disabled' ? Strings.noticeOff : Strings.noticeFailed)
              .id('house_notice')
              .fontSize(13)
              .fontColor(Theme.warning)
              .width('100%')
              .padding(12)
              .borderRadius(Theme.radius)
              .backgroundColor(Theme.warningSurface)
          }

          Row({ space: 8 }) {
            Column({ space: 2 }) {
              Text(Strings.vault).fontSize(15).fontWeight(FontWeight.Medium).fontColor(Theme.text)
              Text(this.house.saved < 0 ? Strings.detailsUnreadable : `${valueCount(this.house.saved)} saved`)
                .id('house_saved')
                .fontSize(13)
                .fontColor(Theme.muted)
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)
            // Not during a task: the agent works on other apps, and this opens the owner's values.
            if (!this.session.busy()) {
              Button(Strings.open)
                .id('house_vault')
                .accessibilityText(`${Strings.open} ${Strings.vault}`)
                .fontSize(14)
                .height(40)
                .fontColor(Theme.accent)
                .backgroundColor(Theme.surface)
                .border({ width: 1, color: Theme.border })
                .onClick(() => {
                  this.details.show();
                })
            }
          }
          .width('100%')
          .padding(12)
          .backgroundColor(Theme.surface)
          .borderRadius(Theme.radius)

          Column({ space: 2 }) {
            Text(Strings.thisTask).fontSize(13).fontColor(Theme.muted)
            Text(this.thisTask()).id('house_hidden').fontSize(18).fontWeight(FontWeight.Medium).fontColor(Theme.text)
            if (hiddenLine(this.session.hidden).length > 0) {
              Text(hiddenLine(this.session.hidden)).fontSize(13).fontColor(Theme.text)
            }
          }
          .alignItems(HorizontalAlign.Start)
          .width('100%')
          .padding({ left: 4, right: 4, top: 12 })

          // The real values wait until the task ends, like the saved ones.
          if (!this.session.busy() && this.session.hiddenValues.length > 0) {
            Text(Strings.hiddenValues)
              .id('house_hidden_list')
              .fontSize(13)
              .fontColor(Theme.muted)
              .width('100%')
              .padding({ left: 4, top: 4 })
            ForEach(orderedHidden(this.session.hiddenValues), (item: HiddenValue) => {
              this.Hidden(item)
            }, (item: HiddenValue) => item.handle)
          }
          if (!this.session.busy() && this.session.typedBack.length > 0) {
            Text(Strings.typedBack)
              .fontSize(13)
              .fontColor(Theme.muted)
              .width('100%')
              .padding({ left: 4, top: 4 })
            ForEach(this.session.typedBack, (item: TypedBack) => {
              this.Typed(item)
            }, (item: TypedBack) => item.key)
          }
        }
        .width('100%')
        .padding(12)
      }
      .id('house_scroll')
      .align(Alignment.Top)
      .width('100%')
      .layoutWeight(1)
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Theme.background)
  }

  build() {
    Stack() {
      if (this.details.open) {
        DetailsScreen()
      } else {
        this.Home()
      }
      if (this.session.question !== undefined || this.session.approval !== undefined) {
        Prompts()
      }
    }
    .width('100%')
    .height('100%')
  }
}
