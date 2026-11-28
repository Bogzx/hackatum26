import { AccessibilityElement, AccessibilityExtensionContext } from '@kit.AccessibilityKit';
import {
  ActionOutcome,
  AppCatalog,
  AppEntry,
  AppListError,
  AppListOk,
  AppListResult,
  OutcomeFailed,
  OutcomeNotFound,
  OutcomeOk,
} from 'blindfold_core';
import {
  activeRoot, centreOf, errorText, globalAction, hasArea, readBounds, readChildren, readString, sleep, swipeGesture,
  tapGesture
} from './A11yRead';
import { isOwnApp } from './OwnApps';

// A normal app has no public API to list or start other apps (EMULATOR-FINDINGS 3.5: 202/201), so the catalog
// reads the home screen through the accessibility tree and opens an app by tapping its icon, as a person would.
// The OpenHarmony launcher keys each icon cell `SwiperPage_GridItem_[<bundle>___...]` with the label in a Text.
// The dock at the bottom has no grid cells: each icon is a `AppIconCommonView_...` view whose label Text is keyed
// `AppName_text_<bundle>_<label>_<id>`.
const GRID_PREFIX = 'SwiperPage_GridItem_[';
const ICON_VIEW_PREFIX = 'AppIconCommonView_';
const NAME_PREFIX = 'AppName_text_';
// The system launcher. Only its window is read as the home screen: any app can name its views like icon cells.
const LAUNCHER_BUNDLE = 'com.ohos.sceneboard';
// The launcher's recent tasks view keys each task's title row `RecentTitleView_Row_<bundle>`.
const RECENT_ROW_PREFIX = 'RecentTitleView_Row_';
const RECENTS_SETTLE_MS = 900;
const RECENTS_FIND_LIMIT = 200;
// A loaded phone can take longer than a settle time to switch windows: how long to keep looking, and how often.
const SWITCH_WAIT_MS = 5000;
const SWITCH_POLL_MS = 200;
const HOME_SETTLE_MS = 900;
const PAGE_SETTLE_MS = 700;
const OPEN_SETTLE_MS = 1200;
const MAX_PAGES = 3;
const TAP_MS = 80;

class Icon {
  app: string;
  label: string;
  bounds: number[];
  paged: boolean; // on a home page; dock icons stay put when the pages swipe

  constructor(app: string, label: string, bounds: number[], paged: boolean) {
    this.app = app;
    this.label = label;
    this.bounds = bounds;
    this.paged = paged;
  }
}

class HomePage {
  app: string = ''; // the window the icons were read from
  icons: Icon[] = [];
  pager: number[] = [];
}

export function bundleFromGridKey(key: string): string {
  if (!key.startsWith(GRID_PREFIX)) {
    return '';
  }
  const rest = key.substring(GRID_PREFIX.length);
  const end = rest.indexOf('___');
  return end > 0 ? rest.substring(0, end) : '';
}

// The bundle in a label key, found by the label itself: bundles and labels can both contain '_'.
export function bundleFromNameKey(key: string, label: string): string {
  if (label === '' || !key.startsWith(NAME_PREFIX)) {
    return '';
  }
  const rest = key.substring(NAME_PREFIX.length);
  const end = rest.lastIndexOf('_' + label);
  return end > 0 ? rest.substring(0, end) : '';
}

// A dock icon: the icon view and the bundle and label of its label Text.
async function dockIcon(view: AccessibilityElement): Promise<Icon | undefined> {
  for (const c of await readChildren(view)) {
    const label = await readString(c.attributeValue('text'));
    const app = bundleFromNameKey(await readString(c.attributeValue('inspectorKey')), label);
    if (app !== '') {
      const img = await firstImage(view);
      return new Icon(app, label, img !== undefined ? await readBounds(img) : await readBounds(view), false);
    }
  }
  return undefined;
}

// Icons of other launcher pages can be in the tree with off-screen bounds.
function visibleOn(home: HomePage, point: number[]): boolean {
  if (!hasArea(home.pager)) {
    return true;
  }
  const b = home.pager;
  return point[0] >= b[0] && point[0] <= b[2] && point[1] >= b[1] && point[1] <= b[3];
}

async function firstText(el: AccessibilityElement): Promise<string> {
  const t = await readString(el.attributeValue('text'));
  if (t !== '') {
    return t;
  }
  for (const c of await readChildren(el)) {
    const ct = await firstText(c);
    if (ct !== '') {
      return ct;
    }
  }
  return '';
}

async function firstImage(el: AccessibilityElement): Promise<AccessibilityElement | undefined> {
  for (const c of await readChildren(el)) {
    if ((await readString(c.attributeValue('componentType'))) === 'Image') {
      return c;
    }
    const d = await firstImage(c);
    if (d !== undefined) {
      return d;
    }
  }
  return undefined;
}

async function findByKey(root: AccessibilityElement, key: string): Promise<AccessibilityElement | undefined> {
  const stack: AccessibilityElement[] = [root];
  let seen = 0;
  while (stack.length > 0 && seen < RECENTS_FIND_LIMIT) {
    const el = stack.pop() as AccessibilityElement;
    seen++;
    if ((await readString(el.attributeValue('inspectorKey'))) === key) {
      return el;
    }
    for (const c of await readChildren(el)) {
      stack.push(c);
    }
  }
  return undefined;
}

export class LauncherAppCatalog implements AppCatalog {
  private ctx: AccessibilityExtensionContext;
  private ownBundle: string;

  constructor(ctx: AccessibilityExtensionContext, ownBundle: string) {
    this.ctx = ctx;
    this.ownBundle = ownBundle;
  }

  async list(): Promise<AppListResult> {
    try {
      await this.goHome();
      const apps: AppEntry[] = [];
      for (let page = 0; page < MAX_PAGES; page++) {
        const home = await this.readHome();
        let added = 0;
        for (const icon of home.icons) {
          if (!isOwnApp(icon.app, this.ownBundle) && !apps.some((a: AppEntry) => a.app === icon.app)) {
            const entry: AppEntry = { app: icon.app, label: icon.label };
            apps.push(entry);
            added++;
          }
        }
        if (added === 0 || !(await this.nextPage(home))) {
          break;
        }
      }
      await this.goHome();
      if (apps.length === 0) {
        const err: AppListError = { kind: 'error', message: 'no app icons found on the home screen' };
        return err;
      }
      const res: AppListOk = { kind: 'ok', apps: apps };
      return res;
    } catch (e) {
      const err: AppListError = { kind: 'error', message: errorText(e as Object) };
      return err;
    }
  }

  async open(app: string): Promise<ActionOutcome> {
    if (isOwnApp(app, this.ownBundle)) {
      const own: OutcomeNotFound = { kind: 'not_found', message: 'the agent does not open itself' };
      return own;
    }
    return this.launch(app);
  }

  // Opens any app on the home screen, the agent's own screen included (Foreground uses it). The model's open_app
  // goes through open, which refuses the agent.
  async launch(app: string): Promise<ActionOutcome> {
    try {
      await this.goHome();
      for (let page = 0; page < MAX_PAGES; page++) {
        const home = await this.readHome();
        const icon = home.icons.find((i: Icon) => i.app === app);
        const c = icon ? centreOf(icon.bounds) : [];
        if (icon && hasArea(icon.bounds) && (!icon.paged || visibleOn(home, c))) {
          if (!(await this.stillInFront(home))) {
            const moved: OutcomeFailed = { kind: 'failed', message: 'another window came to the front first' };
            return moved;
          }
          tapGesture(this.ctx, c[0], c[1], TAP_MS);
          await sleep(OPEN_SETTLE_MS);
          const front = await readString((await activeRoot(this.ctx)).attributeValue('bundleName'));
          // An app can open behind a dialog of another bundle (a permission prompt on its first start): it is open,
          // and the next read of the screen shows the dialog.
          if (front === app || (await this.hasWindow(app))) {
            const ok: OutcomeOk = { kind: 'ok' };
            return ok;
          }
          const f: OutcomeFailed = { kind: 'failed', message: `tapped ${app} but ${front} is in front` };
          return f;
        }
        if (!(await this.nextPage(home))) {
          break;
        }
      }
      const nf: OutcomeNotFound = { kind: 'not_found', message: `${app} is not on the home screen` };
      return nf;
    } catch (e) {
      const f: OutcomeFailed = { kind: 'failed', message: errorText(e as Object) };
      return f;
    }
  }

  // Brings a running app back as it was, from the recent tasks view. Its launcher icon can open another screen
  // instead: an icon can be a shortcut into one page of the app (Contacts' icon opens its Contacts tab, while the
  // same app was on its Phone tab). not_found when the app is not among the recent tasks.
  async resume(app: string): Promise<ActionOutcome> {
    try {
      await globalAction(this.ctx, 'recentTask');
      await sleep(RECENTS_SETTLE_MS);
      if ((await this.frontOnceShown(LAUNCHER_BUNDLE)) > 0) {
        await sleep(RECENTS_SETTLE_MS); // it opened late, so its cards may still be moving
      }
      const root = await activeRoot(this.ctx);
      if ((await readString(root.attributeValue('bundleName'))) !== LAUNCHER_BUNDLE) {
        const f: OutcomeFailed = { kind: 'failed', message: 'the recent tasks view did not open' };
        return f;
      }
      const row = await findByKey(root, RECENT_ROW_PREFIX + app);
      const b = row !== undefined ? await readBounds(row) : [];
      if (!hasArea(b)) {
        await this.goHome();
        const nf: OutcomeNotFound = { kind: 'not_found', message: `${app} is not among the recent tasks` };
        return nf;
      }
      const front = await readString((await activeRoot(this.ctx)).attributeValue('bundleName'));
      if (front !== LAUNCHER_BUNDLE) {
        const moved: OutcomeFailed = { kind: 'failed', message: 'another window came to the front first' };
        return moved;
      }
      const c = centreOf(b);
      tapGesture(this.ctx, c[0], c[1], TAP_MS);
      await sleep(OPEN_SETTLE_MS);
      await this.frontOnceShown(app);
      const now = await readString((await activeRoot(this.ctx)).attributeValue('bundleName'));
      if (now === app) {
        const ok: OutcomeOk = { kind: 'ok' };
        return ok;
      }
      const f: OutcomeFailed = { kind: 'failed', message: `tapped the ${app} task but ${now} is in front` };
      return f;
    } catch (e) {
      const f: OutcomeFailed = { kind: 'failed', message: errorText(e as Object) };
      return f;
    }
  }

  // Waits until `app`'s window is in front, for SWITCH_WAIT_MS at most; returns how long it waited.
  private async frontOnceShown(app: string): Promise<number> {
    let waited = 0;
    while (waited < SWITCH_WAIT_MS &&
      (await readString((await activeRoot(this.ctx)).attributeValue('bundleName'))) !== app) {
      await sleep(SWITCH_POLL_MS);
      waited += SWITCH_POLL_MS;
    }
    return waited;
  }

  private async hasWindow(app: string): Promise<boolean> {
    for (const w of await this.ctx.getWindows()) {
      try {
        const root: AccessibilityElement = await w.attributeValue('rootElement');
        if ((await readString(root.attributeValue('bundleName'))) === app) {
          return true;
        }
      } catch (e) {
        // A window that refuses the connection (9300000) is skipped.
      }
    }
    return false;
  }

  private async goHome(): Promise<void> {
    await globalAction(this.ctx, 'home');
    await sleep(HOME_SETTLE_MS);
  }

  private async nextPage(home: HomePage): Promise<boolean> {
    if (!hasArea(home.pager) || !(await this.stillInFront(home))) {
      return false;
    }
    const b = home.pager;
    const y = Math.round((b[1] + b[3]) / 2);
    swipeGesture(this.ctx, [Math.round(b[0] + (b[2] - b[0]) * 0.85), y], [Math.round(b[0] + (b[2] - b[0]) * 0.15), y], 300);
    await sleep(PAGE_SETTLE_MS);
    return true;
  }

  // A touch lands on whatever is in front at that moment. Another app can come to the front between reading the
  // home screen and the touch (an e2e driver starting the bank did, and the tap meant for an icon pressed the
  // bank's Confirm transfer), so the window is checked again just before touching.
  private async stillInFront(home: HomePage): Promise<boolean> {
    const front = await readString((await activeRoot(this.ctx)).attributeValue('bundleName'));
    return front !== '' && front === home.app;
  }

  private async readHome(): Promise<HomePage> {
    const page = new HomePage();
    const root = await activeRoot(this.ctx);
    page.app = await readString(root.attributeValue('bundleName'));
    if (page.app !== LAUNCHER_BUNDLE) {
      return page;
    }
    const dock: Icon[] = [];
    const stack: AccessibilityElement[] = [root];
    while (stack.length > 0) {
      const el = stack.pop() as AccessibilityElement;
      const key = await readString(el.attributeValue('inspectorKey'));
      const app = bundleFromGridKey(key);
      if (app !== '') {
        // The icon image, not the cell: at 720x1440 the cell's centre is on the label, which does not open the app.
        const img = await firstImage(el);
        const bounds = img !== undefined ? await readBounds(img) : await readBounds(el);
        page.icons.push(new Icon(app, await firstText(el), bounds, true));
        continue;
      }
      if (key.startsWith(ICON_VIEW_PREFIX)) {
        const icon = await dockIcon(el);
        if (icon !== undefined) {
          dock.push(icon);
          continue;
        }
      }
      if (page.pager.length === 0 && (await readString(el.attributeValue('componentType'))) === 'Swiper') {
        page.pager = await readBounds(el);
      }
      for (const c of await readChildren(el)) {
        stack.push(c);
      }
    }
    // A bundle with a home page icon opens from there: the dock's Phone is the Contacts bundle.
    for (const icon of dock) {
      if (!page.icons.some((i: Icon) => i.app === icon.app)) {
        page.icons.push(icon);
      }
    }
    return page;
  }
}
