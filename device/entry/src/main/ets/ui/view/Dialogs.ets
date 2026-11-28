import { ApprovalMessage, AskMessage } from '../control/Protocol';
import { approvalTitle, firstAppTitle, intoField } from '../session/Describe';
import { agentSession, AgentSession } from '../session/AgentSession';
import { Strings } from '../strings';
import { Theme } from './Theme';

const MAX_ANSWER_LENGTH = 500;

@ComponentV2
export struct AskDialog {
  @Local session: AgentSession = agentSession;
  @Local draft: string = '';

  build() {
    Column({ space: 12 }) {
      Text(Strings.questionTitle).fontSize(18).fontWeight(FontWeight.Bold).fontColor(Theme.text)
      Text((this.session.question as AskMessage | undefined)?.question ?? '')
        .id('ask_question')
        .fontSize(15)
        .fontColor(Theme.text)
      TextInput({ text: this.draft, placeholder: Strings.answerPlaceholder })
        .id('ask_input')
        .accessibilityText(Strings.answerPlaceholder)
        .fontSize(15)
        .fontColor(Theme.text)
        .placeholderColor(Theme.muted)
        .backgroundColor(Theme.background)
        .height(44)
        .maxLength(MAX_ANSWER_LENGTH)
        .onChange((value: string) => {
          this.draft = value;
        })
        .onSubmit(() => this.session.answer(this.draft))
      Button(Strings.send)
        .id('ask_send')
        .fontSize(15)
        .height(44)
        .width('100%')
        .fontColor(this.draft.trim().length > 0 ? Theme.onAccent : Theme.muted)
        .backgroundColor(this.draft.trim().length > 0 ? Theme.accent : Theme.disabled)
        .enabled(this.draft.trim().length > 0)
        .onClick(() => this.session.answer(this.draft))
      Button(Strings.stopTask)
        .id('ask_stop')
        .fontSize(14)
        .height(36)
        .width('100%')
        .fontColor(Theme.danger)
        .backgroundColor(Color.Transparent)
        .onClick(() => this.session.cancel())
    }
    .id('ask_dialog')
    .alignItems(HorizontalAlign.Start)
    .width('100%')
    .padding(16)
    .borderRadius(16)
    .backgroundColor(Theme.surface)
  }
}

// The only place the screen shows a real value.
@ComponentV2
export struct ApprovalDialog {
  @Local session: AgentSession = agentSession;

  private value(): string {
    return this.session.approval === undefined ? '' : (this.session.approval as ApprovalMessage).request.value;
  }

  private field(): string {
    if (this.session.approval === undefined) {
      return '';
    }
    const request = (this.session.approval as ApprovalMessage).request;
    return intoField(request.fieldLabel, request.fieldKind);
  }

  private app(): string {
    return this.session.approval === undefined ? '' :
    this.session.appName((this.session.approval as ApprovalMessage).request.app);
  }

  private title(): string {
    if (this.session.approval === undefined) {
      return '';
    }
    const request = (this.session.approval as ApprovalMessage).request;
    return request.reason === 'first_app' ? firstAppTitle(request.values, this.app()) :
    approvalTitle(request.values, request.fieldKind);
  }

  // The request's reason as the id of the buttons' row, so a test driver tells the questions apart without reading
  // text (a zero-size element does not show in the layout dump).
  private reasonKey(): string {
    return this.session.approval === undefined ? 'approval_reason' :
      'approval_reason_' + (this.session.approval as ApprovalMessage).request.reason;
  }

  // The owner details a yes lets into the app, by their labels ('' when none).
  private details(): string {
    return this.session.approval === undefined ? '' :
    (this.session.approval as ApprovalMessage).request.labels.join(', ');
  }

  private handle(): string {
    return this.session.approval === undefined ? '' : (this.session.approval as ApprovalMessage).request.handle;
  }

  @Builder
  Fact(label: string, text: string, key: string) {
    Row({ space: 12 }) {
      Text(label).fontSize(13).fontColor(Theme.muted).width(40)
      Text(text).id(key).fontSize(14).fontColor(Theme.text).layoutWeight(1)
    }.width('100%').alignItems(VerticalAlign.Top)
  }

  build() {
    Column({ space: 12 }) {
      Text(this.title()).id('approval_title').fontSize(18).fontWeight(FontWeight.Bold).fontColor(Theme.text)
      Column({ space: 4 }) {
        Text(this.value())
          .id('approval_value')
          .fontSize(16)
          .fontFamily('monospace')
          .fontWeight(FontWeight.Medium)
          .fontColor(Theme.text)
        Text(`${Strings.shownOnPhone} · cloud sees ${this.handle()}`)
          .id('approval_note')
          .fontSize(12)
          .fontColor(Theme.muted)
      }
      .alignItems(HorizontalAlign.Start)
      .width('100%')
      .padding(12)
      .borderRadius(Theme.radius)
      .backgroundColor(Theme.warningSurface)
      this.Fact('Into', this.field(), 'approval_field')
      this.Fact('App', this.app(), 'approval_app')
      if (this.details().length > 0) {
        this.Fact('Details', this.details(), 'approval_details')
      }
      Row({ space: 12 }) {
        Button(Strings.block)
          .id('approval_block')
          .fontSize(15)
          .height(44)
          .layoutWeight(1)
          .fontColor(Theme.onAccent)
          .backgroundColor(Theme.accent)
          .onClick(() => this.session.decide(false))
        Button(Strings.allowOnce)
          .id('approval_allow')
          .fontSize(15)
          .height(44)
          .layoutWeight(1)
          .fontColor(Theme.text)
          .backgroundColor(Theme.surface)
          .border({ width: 1, color: Theme.border })
          .onClick(() => this.session.decide(true))
      }.id(this.reasonKey()).width('100%')
    }
    .id('approval_dialog')
    .alignItems(HorizontalAlign.Start)
    .width('100%')
    .padding(16)
    .borderRadius(16)
    .backgroundColor(Theme.surface)
  }
}
