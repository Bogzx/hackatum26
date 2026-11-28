import { outcomeLabel, ResultView, Tone } from '../session/Describe';
import { agentSession, AgentSession, LogEntry } from '../session/AgentSession';
import { StepOutcome } from '../control/Protocol';
import { Strings } from '../strings';
import { Theme } from './Theme';

function toneInk(tone: Tone): Resource {
  if (tone === 'success' || tone === 'protected') {
    return Theme.accent;
  }
  return tone === 'danger' ? Theme.danger : Theme.text;
}

function toneSurface(tone: Tone): Resource {
  if (tone === 'success' || tone === 'protected') {
    return Theme.successSurface;
  }
  return tone === 'danger' ? Theme.dangerSurface : Theme.surface;
}

@ComponentV2
export struct ResultCard {
  @Local session: AgentSession = agentSession;

  build() {
    Column() {
      if (this.session.result !== undefined) {
        Column({ space: 4 }) {
          Text((this.session.result as ResultView).title)
            .id('result_title')
            .fontSize(16)
            .fontWeight(FontWeight.Bold)
            .fontColor(toneInk((this.session.result as ResultView).tone))
          if ((this.session.result as ResultView).detail.length > 0) {
            Text((this.session.result as ResultView).detail)
              .id('result_detail')
              .fontSize(12)
              .fontColor(Theme.muted)
              .maxLines(4)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
          }
          if ((this.session.result as ResultView).hidden.length > 0) {
            Text((this.session.result as ResultView).hidden)
              .id('result_hidden')
              .fontSize(12)
              .fontColor(Theme.text)
          }
        }
        .id('task_result')
        .alignItems(HorizontalAlign.Start)
        .width('100%')
        .padding(12)
        .borderRadius(Theme.radius)
        .backgroundColor(toneSurface((this.session.result as ResultView).tone))
        .border({ width: 1, color: toneInk((this.session.result as ResultView).tone) })
        .margin({ top: 8 })
      }
    }
    .width('100%')
    .padding({ left: 12, right: 12 })
  }
}

@ComponentV2
export struct StepRow {
  @Require @Param entry: LogEntry;

  private context(): string {
    const parts: string[] = [];
    if (this.entry.step >= 0) {
      parts.push(`Step ${this.entry.step}`);
    }
    if (this.entry.action.length > 0) {
      parts.push(this.entry.action);
    }
    if (this.entry.app.length > 0) {
      parts.push(this.entry.app);
    }
    return parts.join(' · ');
  }

  @Builder
  Blocked() {
    Column({ space: 4 }) {
      Text(this.entry.title)
        .id(`blocked_title_${this.entry.step}`)
        .fontSize(15)
        .fontWeight(FontWeight.Bold)
        .fontColor(Theme.accent)
      if (this.entry.detail.length > 0) {
        Text(this.entry.detail).fontSize(13).fontColor(Theme.text)
      }
      Text(this.context()).fontSize(12).fontColor(Theme.muted)
      if (this.entry.cloud.length > 0) {
        Text(this.entry.cloud).id(`step_cloud_${this.entry.step}`).fontSize(12).fontColor(Theme.muted)
      }
    }
    .id('refusal_banner')
    .alignItems(HorizontalAlign.Start)
    .width('100%')
    .padding({ left: 12, right: 12, top: 10, bottom: 10 })
    .backgroundColor(Theme.successSurface)
    .borderRadius(Theme.radius)
    .border({ width: 1, color: Theme.accent })
  }

  @Builder
  Plain() {
    Row({ space: 10 }) {
      Text(`${this.entry.step}`)
        .fontSize(12)
        .fontColor(Theme.muted)
        .width(22)
        .textAlign(TextAlign.End)
      Column({ space: 2 }) {
        Text(this.entry.title)
          .id(`step_title_${this.entry.step}`)
          .fontSize(14)
          .fontColor(Theme.text)
          .maxLines(2)
          .textOverflow({ overflow: TextOverflow.Ellipsis })
        if (this.entry.cloud.length > 0) {
          Text(this.entry.cloud)
            .id(`step_cloud_${this.entry.step}`)
            .fontSize(12)
            .fontColor(Theme.muted)
            .maxLines(1)
            .textOverflow({ overflow: TextOverflow.Ellipsis })
        }
        if (this.entry.detail.length > 0) {
          Text(this.entry.detail).fontSize(12).fontColor(Theme.warning)
        }
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)
      if (this.entry.outcome.length > 0) {
        Text(outcomeLabel(this.entry.outcome as StepOutcome))
          .id(`step_outcome_${this.entry.step}`)
          .fontSize(12)
          .fontColor(this.entry.outcome === 'ok' ? Theme.accent : Theme.warning)
      }
    }
    .id(`step_${this.entry.step}`)
    .width('100%')
    .padding({ left: 8, right: 12, top: 10, bottom: 10 })
    .backgroundColor(Theme.surface)
    .borderRadius(Theme.radius)
  }

  build() {
    Column() {
      if (this.entry.blocked) {
        this.Blocked()
      } else {
        this.Plain()
      }
    }.width('100%')
  }
}

@ComponentV2
export struct StepLog {
  @Local session: AgentSession = agentSession;
  private scroller: Scroller = new Scroller();

  @Monitor('session.revision')
  follow(): void {
    // Wait for the new row to be laid out before scrolling to it.
    setTimeout(() => {
      this.scroller.scrollEdge(Edge.Bottom);
    }, 50);
  }

  build() {
    Column() {
      if (this.session.entries.length === 0) {
        if (this.session.phase === 'idle') {
          Column({ space: 6 }) {
            Text(Strings.emptyTitle).id('empty_title').fontSize(16).fontWeight(FontWeight.Medium).fontColor(Theme.text)
            Text(Strings.emptyBody).fontSize(13).fontColor(Theme.muted).textAlign(TextAlign.Center)
          }
          .width('100%')
          .padding({ top: 40, left: 24, right: 24 })
        }
      } else {
        List({ space: 8, scroller: this.scroller }) {
          ForEach(this.session.entries, (entry: LogEntry) => {
            ListItem() {
              StepRow({ entry: entry })
            }
          }, (entry: LogEntry) => entry.key)
        }
        .id('step_log')
        .width('100%')
        .height('100%')
        .padding({ left: 12, right: 12, top: 8, bottom: 8 })
      }
    }
    .width('100%')
    .height('100%')
  }
}
