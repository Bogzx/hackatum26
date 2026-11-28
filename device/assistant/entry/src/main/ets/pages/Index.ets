// Shown while the agent's screen opens, and kept if it could not be opened.
@Entry
@Component
struct Index {
  @StorageLink('assistantFailed') failed: boolean = false;

  build() {
    Column() {
      Text(this.failed ? $r('app.string.needs_house_rules') : $r('app.string.opening_assistant'))
        .fontSize(16)
        .fontColor($r('app.color.text'))
        .textAlign(TextAlign.Center)
    }
    .width('100%')
    .height('100%')
    .justifyContent(FlexAlign.Center)
    .padding(24)
  }
}
