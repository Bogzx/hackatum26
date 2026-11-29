import { common } from '@kit.AbilityKit';
import { photoImport } from '../../vault/PhotoImportModel';
import { PickedPhotoSource } from '../../vault/PhotoSource';
import { agentSession, AgentSession } from '../session/AgentSession';
import { Strings } from '../strings';
import { Theme } from './Theme';

const MAX_TASK_LENGTH = 500;

@ComponentV2
export struct TaskPanel {
  @Local session: AgentSession = agentSession;

  private blocker(): string {
    if (this.session.gateway === 'unreachable') {
      return Strings.needGateway;
    }
    return this.session.task.trim().length === 0 ? Strings.needTask : '';
  }

  @Builder
  Editor() {
    Row({ space: 8 }) {
      TextArea({ text: this.session.task, placeholder: Strings.taskPlaceholder })
        .id('task_input')
        .accessibilityText(Strings.taskPlaceholder)
        .fontSize(15)
        .fontColor(Theme.text)
        .placeholderColor(Theme.muted)
        .backgroundColor(Theme.background)
        .borderRadius(Theme.radius)
        .height(64)
        .layoutWeight(1)
        .maxLength(MAX_TASK_LENGTH)
        .onChange((value: string) => {
          this.session.task = value;
        })

      Button('+')
        .id('add_photo_button')
        .accessibilityText(Strings.addPhoto)
        .fontSize(24)
        .fontColor(Theme.accent)
        .backgroundColor(Theme.background)
        .borderRadius(Theme.radius)
        .width(44)
        .height(64)
        .onClick(() => {
          photoImport.start(new PickedPhotoSource(this.getUIContext().getHostContext() as common.Context));
        })
    }.width('100%')

    if (this.session.photoNote.length > 0) {
      Text(this.session.photoNote)
        .id('photo_note')
        .fontSize(12)
        .fontColor(Theme.muted)
        .width('100%')
    }

    Row({ space: 12 }) {
      Column({ space: 2 }) {
        Text(Strings.blindfold).fontSize(15).fontWeight(FontWeight.Medium).fontColor(Theme.text)
        Text(this.session.blindfold ? Strings.blindfoldOnHint : Strings.blindfoldOffHint)
          .id('blindfold_hint')
          .fontSize(12)
          .fontColor(this.session.activeBlindfold() ? Theme.muted : Theme.danger)
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)

      Toggle({ type: ToggleType.Switch, isOn: this.session.blindfold })
        .id('blindfold_switch')
        .accessibilityText(Strings.blindfold)
        .selectedColor(Theme.accent)
        .onChange((on: boolean) => {
          this.session.setBlindfold(on);
        })
    }.width('100%')

    Button(Strings.start)
      .id('start_button')
      .fontSize(16)
      .height(44)
      .width('100%')
      .fontColor(this.session.canStart() ? Theme.onAccent : Theme.muted)
      .backgroundColor(this.session.canStart() ? Theme.accent : Theme.disabled)
      .enabled(this.session.canStart())
      .onClick(() => this.session.start())

    if (this.blocker().length > 0) {
      Text(this.blocker())
        .id('start_blocker')
        .fontSize(12)
        .fontColor(Theme.muted)
    }
  }

  @Builder
  Running() {
    Text(this.session.task)
      .id('running_task')
      .fontSize(15)
      .fontColor(Theme.text)
      .maxLines(2)
      .textOverflow({ overflow: TextOverflow.Ellipsis })
      .width('100%')

    Row({ space: 10 }) {
      LoadingProgress().width(24).height(24).color(Theme.accent)
      Column({ space: 2 }) {
        Text(this.session.activity).id('activity').fontSize(14).fontColor(Theme.text)
        Text(this.session.activeBlindfold() ? Strings.runningOn : Strings.runningOff)
          .id('running_blindfold')
          .fontSize(12)
          .fontColor(this.session.activeBlindfold() ? Theme.muted : Theme.danger)
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)

      Button(Strings.cancel)
        .id('cancel_button')
        .fontSize(14)
        .height(40)
        .fontColor(Theme.danger)
        .backgroundColor(Theme.dangerSurface)
        .enabled(this.session.phase !== 'cancelling')
        .opacity(this.session.phase !== 'cancelling' ? 1 : 0.4)
        .onClick(() => this.session.cancel())
    }.width('100%')
  }

  build() {
    Column({ space: 8 }) {
      if (this.session.busy()) {
        this.Running()
      } else {
        this.Editor()
      }
    }
    .width('100%')
    .padding({ left: 16, right: 16, top: 12, bottom: 12 })
    .backgroundColor(Theme.surface)
    .border({ width: { bottom: 1 }, color: Theme.border })
  }
}
