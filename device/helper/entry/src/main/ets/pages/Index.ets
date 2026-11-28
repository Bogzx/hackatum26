import { hilog } from '@kit.PerformanceAnalysisKit';
import { SystemA11yConfig } from '../enable/a11yConfig';
import { AGENT_BUNDLE, enableAgent, EnableReport, ReportKind } from '../enable/enableAgent';

const DOMAIN = 0x0000;
const TAG = 'BlindfoldHelper';

class StatusView {
  title: string;
  detail: string;
  fg: Resource;
  bg: Resource;

  constructor(title: string, detail: string, fg: Resource, bg: Resource) {
    this.title = title;
    this.detail = detail;
    this.fg = fg;
    this.bg = bg;
  }
}

function viewOf(report: EnableReport): StatusView {
  switch (report.kind) {
    case ReportKind.Enabled:
      return new StatusView('Service on', report.ids.join('\n'), $r('app.color.success'), $r('app.color.success_bg'));
    case ReportKind.NotInstalled:
      return new StatusView('Agent app not installed', 'Install ' + AGENT_BUNDLE + ' first.',
        $r('app.color.danger'), $r('app.color.danger_bg'));
    case ReportKind.Failed:
      return new StatusView('Couldn\'t turn it on', 'Error ' + report.code + (report.message ? ': ' + report.message : ''),
        $r('app.color.danger'), $r('app.color.danger_bg'));
    default:
      return new StatusView('Turning on…', AGENT_BUNDLE, $r('app.color.text_muted'), $r('app.color.neutral_bg'));
  }
}

@Entry
@Component
struct Index {
  @State report: EnableReport = EnableReport.running();

  aboutToAppear(): void {
    this.run();
  }

  private run(): void {
    this.report = EnableReport.running();
    enableAgent(new SystemA11yConfig()).then((r: EnableReport) => {
      this.report = r;
      hilog.info(DOMAIN, TAG, 'result=%{public}s code=%{public}d ids=%{public}s', r.kind, r.code, r.ids.join(','));
    });
  }

  build() {
    Column() {
      Text('Demo build')
        .id('demoLabel')
        .fontSize($r('app.float.text_small'))
        .fontColor($r('app.color.text_muted'))
        .padding({ left: 8, right: 8, top: 2, bottom: 2 })
        .borderRadius(6)
        .border({ width: 1, color: $r('app.color.border') })

      Text('Blindfold setup')
        .id('title')
        .fontSize($r('app.float.text_heading'))
        .fontWeight(FontWeight.Bold)
        .fontColor($r('app.color.text'))
        .margin({ top: 16 })

      Text('Turns on the Blindfold accessibility service.')
        .fontSize($r('app.float.text_body'))
        .fontColor($r('app.color.text_muted'))
        .margin({ top: 4 })

      Column() {
        Row() {
          Circle({ width: 10, height: 10 }).fill(viewOf(this.report).fg)
          Text(viewOf(this.report).title)
            .id('status')
            .fontSize($r('app.float.text_title'))
            .fontWeight(FontWeight.Medium)
            .fontColor(viewOf(this.report).fg)
            .margin({ left: 10 })
        }

        Text(viewOf(this.report).detail)
          .id('statusDetail')
          .fontSize($r('app.float.text_body'))
          .fontColor($r('app.color.text_muted'))
          .margin({ top: 8 })
          .wordBreak(WordBreak.BREAK_ALL)
      }
      .alignItems(HorizontalAlign.Start)
      .width('100%')
      .padding(16)
      .margin({ top: 24 })
      .borderRadius($r('app.float.radius'))
      .backgroundColor(viewOf(this.report).bg)

      if (this.report.kind !== ReportKind.Running) {
        Button(this.report.kind === ReportKind.Enabled ? 'Check again' : 'Try again')
          .id('retry')
          .type(ButtonType.Normal)
          .borderRadius($r('app.float.radius'))
          .height(44)
          .width('100%')
          .margin({ top: 16 })
          .fontColor(this.report.kind === ReportKind.Enabled ? $r('app.color.accent') : $r('app.color.on_accent'))
          .backgroundColor(this.report.kind === ReportKind.Enabled ? $r('app.color.surface') :
          $r('app.color.accent'))
          .border({ width: this.report.kind === ReportKind.Enabled ? 1 : 0, color: $r('app.color.border') })
          .onClick(() => {
            this.run();
          })
      }
    }
    .alignItems(HorizontalAlign.Start)
    .padding({ left: 16, right: 16, top: 48 })
    .width('100%')
    .height('100%')
    .backgroundColor($r('app.color.bg'))
  }
}
