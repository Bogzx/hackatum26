import { AccessibilityExtensionContext } from '@kit.AccessibilityKit';
import { FakeElement } from './FakeA11y';

// The launcher's home screen at 720x1440 (Oniro emulator, `oniro-app dump layout --raw`, 2026-11-28), trimmed to the
// window, the pager and the Demo Chat and Demo Bank icon cells; types, keys, texts and bounds unchanged.
function node(type: string, key: string, text: string, b: number[], children: FakeElement[]): FakeElement {
  return new FakeElement({
    'componentType': type, 'inspectorKey': key, 'text': text, 'isVisible': true,
    'rect': { left: b[0], top: b[1], width: b[2] - b[0], height: b[3] - b[1] },
  }, children);
}

export const CHAT_ICON_IMAGE: number[] = [410, 501, 468, 559];

export function launcherHome720(): FakeElement {
  const chat = node('GridItem', 'SwiperPage_GridItem_[org.blindfold.fixture.chat___16777219___0,0]', '', [360, 493, 519, 652], [
    node('RelativeContainer', 'AppIconCommonView_org.blindfold.fixture.chat.EntryAbility', '', [360, 493, 519, 652], [
      node('Image', 'AppIcon_Image_org.blindfold.fixture.chatEntryAbilityentry0_undefined_0', '', CHAT_ICON_IMAGE, []),
      node('Text', 'AppName_text_org.blindfold.fixture.chat_Demo Chat_mx0clzlt7sl453v3m55', 'Demo Chat',
        [404, 562, 474, 576], []),
    ]),
  ]);
  const bank = node('GridItem', 'SwiperPage_GridItem_[org.blindfold.fixture.bank___16777219___0,0]', '', [518, 493, 677, 652], [
    node('RelativeContainer', 'AppIconCommonView_org.blindfold.fixture.bank.EntryAbility', '', [518, 493, 677, 652], [
      node('Image', 'AppIcon_Image_org.blindfold.fixture.bankEntryAbilityentry0_undefined_0', '', [568, 501, 626, 559], []),
      node('Text', 'AppName_text_org.blindfold.fixture.bank_Demo Bank_mx0clzlpmdnpm0gdjl', 'Demo Bank',
        [561, 562, 633, 576], []),
    ]),
  ]);
  const swiper = node('Swiper', 'GridSwiper_Stack_Swiper', '', [0, 39, 720, 1332], [bank, chat]);
  const root = node('WindowScene', 'session11', '', [0, 39, 720, 1440], [swiper]);
  root.attrs['bundleName'] = 'com.ohos.sceneboard';
  return root;
}

class GesturePointLike {
  positionX: number = 0;
  positionY: number = 0;
}

class GesturePathLike {
  points: GesturePointLike[] = [];
}

// The launcher window stays in front; every injected touch is recorded as [x, y] of its first point.
export class TapRecorder {
  root: FakeElement;
  taps: number[][] = [];

  constructor(root: FakeElement) {
    this.root = root;
  }

  getWindowRootElement(): Promise<FakeElement> {
    return Promise.resolve(this.root);
  }

  injectGestureSync(path: GesturePathLike): void {
    this.taps.push([path.points[0].positionX, path.points[0].positionY]);
  }
}

export function recorderContext(r: TapRecorder): AccessibilityExtensionContext {
  return r as unknown as AccessibilityExtensionContext;
}
