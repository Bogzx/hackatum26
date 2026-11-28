import { pictureText } from '../ui/pictures/PictureText';
import { HouseScreen } from '../ui/house/HouseScreen';
import { onBack } from '../ui/view/Prompts';
import { Theme } from '../ui/view/Theme';

@Entry
@Component
struct House {
  onPageShow(): void {
    pictureText.refresh();
  }

  onBackPress(): boolean {
    return onBack();
  }

  build() {
    Column() {
      HouseScreen()
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Theme.surface)
  }
}
