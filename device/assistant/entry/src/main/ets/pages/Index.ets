// Shown only when the agent's screen could not be opened.
@Entry
@Component
struct Index {
  build() {
    Column() {
      Text($r('app.string.needs_house_rules'))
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
