import { Strings } from '../strings';
import { Theme } from '../view/Theme';
import { PictureState, PictureText, pictureText } from './PictureText';

function hint(state: PictureState): string {
  switch (state) {
    case 'asking':
      return Strings.picturesAsking;
    case 'on':
      return Strings.picturesOn;
    case 'denied':
      return Strings.picturesDenied;
    case 'failed':
      return Strings.picturesFailed;
    default:
      return Strings.picturesOff;
  }
}

@ComponentV2
export struct PictureTextRow {
  @Local pictures: PictureText = pictureText;

  aboutToAppear(): void {
    this.pictures.refresh();
  }

  build() {
    Row({ space: 12 }) {
      Column({ space: 2 }) {
        Text(Strings.pictures).fontSize(15).fontWeight(FontWeight.Medium).fontColor(Theme.text)
        Text(hint(this.pictures.state))
          .id('pictures_hint')
          .fontSize(12)
          .fontColor(this.pictures.state === 'denied' || this.pictures.state === 'failed' ? Theme.warning :
          Theme.muted)
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)

      // The app cannot take the permission back, so a granted switch stays on.
      Toggle({ type: ToggleType.Switch, isOn: this.pictures.state === 'on' || this.pictures.state === 'asking' })
        .id('pictures_switch')
        .accessibilityText(Strings.pictures)
        .selectedColor(Theme.accent)
        .enabled(this.pictures.state !== 'on' && this.pictures.state !== 'asking')
        .onChange((on: boolean) => {
          if (on) {
            this.pictures.turnOn();
          }
        })
    }
    .width('100%')
    .padding({ left: 16, right: 16, top: 10, bottom: 10 })
    .backgroundColor(Theme.surface)
    .border({ width: { top: 1 }, color: Theme.border })
  }
}
