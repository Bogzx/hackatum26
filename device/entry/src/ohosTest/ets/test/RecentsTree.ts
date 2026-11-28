import { AccessibilityExtensionContext } from '@kit.AccessibilityKit';
import { FakeElement } from './FakeA11y';

// A phone with the agent in front and Contacts running behind it on its Phone tab. The home screen and the recent
// tasks view are the launcher's windows at 360x720 (Oniro emulator, `oniro-app dump layout --raw`, 2026-11-28),
// trimmed to the window, the pager or scroll, and the Contacts icon, task row and card; keys and bounds unchanged.
// Contacts' home screen icon is a shortcut that opens its Contacts tab; its task in the recent tasks view comes back
// on the tab it was on. With dialogOnOpen, the icon opens Contacts behind the permission manager's dialog, as on its
// first start (its Allow button centred where the emulator shows it, 2026-11-28).

class DeviceElement extends FakeElement {
  onAction: (name: string) => void = () => {};

  performAction(name: string, args?: Record<string, string>): Promise<void> {
    this.onAction(name);
    return super.performAction(name, args);
  }
}

function node(type: string, key: string, text: string, b: number[], children: FakeElement[]): DeviceElement {
  return new DeviceElement({
    'componentType': type, 'inspectorKey': key, 'text': text, 'isVisible': true,
    'rect': { left: b[0], top: b[1], width: b[2] - b[0], height: b[3] - b[1] },
  }, children);
}

function window(bundle: string, children: FakeElement[]): DeviceElement {
  const root = node('WindowScene', '', '', [0, 0, 360, 720], children);
  root.attrs['bundleName'] = bundle;
  return root;
}

function inside(p: number[], b: number[]): boolean {
  return p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3];
}

const CONTACTS = 'com.ohos.contacts';
const LAUNCHER = 'com.ohos.sceneboard';
const ICON_CELL: number[] = [94, 236, 180, 332];
const TASK_ROW: number[] = [75, 74, 285, 98];
const TASK_CARD: number[] = [63, 108, 297, 576];

class GesturePointLike {
  positionX: number = 0;
  positionY: number = 0;
}

class GesturePathLike {
  points: GesturePointLike[] = [];
}

export class RecentsDevice {
  readonly phoneTab: DeviceElement = window(CONTACTS, [node('Text', '', 'Phone tab', [0, 39, 360, 80], [])]);
  readonly contactsTab: DeviceElement = window(CONTACTS, [node('Text', '', 'Contacts tab', [0, 39, 360, 80], [])]);
  readonly agent: DeviceElement = window('org.blindfold.agent', []);
  readonly home: DeviceElement = window(LAUNCHER, [
    node('Swiper', 'GridSwiper_Stack_Swiper', '', [0, 39, 360, 612], [
      node('GridItem', 'SwiperPage_GridItem_[com.ohos.contacts___100664314__shortcut_id_01_0,0]', '', ICON_CELL, [
        node('RelativeContainer', 'AppIconCommonView_com.ohos.contacts.com.ohos.contacts.MainAbility', '', ICON_CELL, [
          node('Image', 'AppIcon_Image_com.ohos.contactscom.ohos.contacts.MainAbilityentry0shortcut_id_01_undefined_0',
            '', [110, 244, 164, 298], []),
          node('Text', 'AppName_text_com.ohos.contacts_Contacts_mx0cq6lhasxt05ihnv9', 'Contacts', [108, 301, 166, 315], []),
        ]),
      ]),
    ]),
  ]);
  readonly recents: DeviceElement = window(LAUNCHER, [
    node('Scroll', 'SCBScroll', '', [0, 0, 360, 720], [
      node('Row', 'RecentTitleView_Row_com.ohos.contacts', '', TASK_ROW, [
        node('Image', 'RecentTitleViewModel_Image_com.ohos.contacts', '', [75, 74, 99, 98], []),
        node('Text', 'RecentTitleView_Text_com.ohos.contacts', '', [105, 77, 152, 96], []),
      ]),
      node('Stack', 'RecentEventView_Text_75', '', TASK_CARD, []),
      node('Row', 'RecentTitleView_Row_org.blindfold.agent', '', [325, 74, 360, 98], []),
      node('Stack', 'RecentEventView_Text_77', '', [313, 108, 360, 576], []),
    ]),
  ]);
  // A first start asks for a permission: the permission manager's dialog opens in front of the app.
  readonly dialog: DeviceElement = window('com.ohos.permissionmanager', [node('Button', '', 'Allow', [196, 413, 320, 445], [])]);
  dialogOnOpen: boolean = false;
  private behind: DeviceElement | undefined = undefined;
  front: DeviceElement = this.agent;
  // A slow guest: a window switch from the recent tasks (opening that view, or a task in it) shows only after this
  // many more reads of the front window.
  recentsLag: number = 0;
  private coming: DeviceElement | undefined = undefined;
  private readsLeft: number = 0;

  constructor() {
    for (const w of [this.phoneTab, this.contactsTab, this.agent, this.home, this.recents]) {
      w.onAction = (name: string) => {
        if (name === 'home') {
          this.front = this.home;
        } else if (name === 'recentTask') {
          this.switchLate(this.recents);
        }
      };
    }
  }

  private switchLate(to: DeviceElement): void {
    this.coming = to;
    this.readsLeft = this.recentsLag;
    this.arrive();
  }

  private arrive(): void {
    if (this.coming !== undefined && this.readsLeft <= 0) {
      this.front = this.coming;
      this.coming = undefined;
    }
  }

  getWindowRootElement(): Promise<FakeElement> {
    this.arrive();
    this.readsLeft--;
    return Promise.resolve(this.front);
  }

  getWindows(): Promise<FakeElement[]> {
    const shown = this.behind === undefined ? [this.front] : [this.front, this.behind];
    return Promise.resolve(shown.map((w: DeviceElement) => new FakeElement({ 'rootElement': w }, [])));
  }

  injectGestureSync(path: GesturePathLike): void {
    const p = [path.points[0].positionX, path.points[0].positionY];
    if (this.front === this.home && inside(p, ICON_CELL) && this.dialogOnOpen) {
      this.front = this.dialog;
      this.behind = this.contactsTab;
    } else if (this.front === this.home && inside(p, ICON_CELL)) {
      this.front = this.contactsTab;
    } else if (this.front === this.recents && (inside(p, TASK_ROW) || inside(p, TASK_CARD))) {
      this.switchLate(this.phoneTab);
    }
  }
}

export function recentsContext(d: RecentsDevice): AccessibilityExtensionContext {
  return d as unknown as AccessibilityExtensionContext;
}
