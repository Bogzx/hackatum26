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
import { centreOf, errorText, hasArea, readBounds, readChildren, readString, sleep, swipeGesture, tapGesture } from './A11yRead';

// A normal app has no public API to list or start other apps (EMULATOR-FINDINGS 3.5: 202/201), so the catalog
// reads the home screen through the accessibility tree and opens an app by tapping its icon, as a person would.
// The OpenHarmony launcher keys each icon cell `SwiperPage_GridItem_[<bundle>___...]` with the label in a Text.
const GRID_PREFIX = 'SwiperPage_GridItem_[';
const HOME_SETTLE_MS = 900;
const PAGE_SETTLE_MS = 700;
const OPEN_SETTLE_MS = 1200;
const MAX_PAGES = 3;
const TAP_MS = 80;

class Icon {
  app: string;
  label: string;
  bounds: number[];

  constructor(app: string, label: string, bounds: number[]) {
    this.app = app;
    this.label = label;
    this.bounds = bounds;
  }
}

class HomePage {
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
          if (icon.app !== this.ownBundle && !apps.some((a: AppEntry) => a.app === icon.app)) {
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
    try {
      await this.goHome();
      for (let page = 0; page < MAX_PAGES; page++) {
        const home = await this.readHome();
        const icon = home.icons.find((i: Icon) => i.app === app);
        if (icon && hasArea(icon.bounds)) {
          const c = centreOf(icon.bounds);
          tapGesture(this.ctx, c[0], c[1], TAP_MS);
          await sleep(OPEN_SETTLE_MS);
          const front = await readString((await this.ctx.getWindowRootElement()).attributeValue('bundleName'));
          if (front === app) {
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

  private async goHome(): Promise<void> {
    const root = await this.ctx.getWindowRootElement();
    await root.performAction('home');
    await sleep(HOME_SETTLE_MS);
  }

  private async nextPage(home: HomePage): Promise<boolean> {
    if (!hasArea(home.pager)) {
      return false;
    }
    const b = home.pager;
    const y = Math.round((b[1] + b[3]) / 2);
    swipeGesture(this.ctx, [Math.round(b[0] + (b[2] - b[0]) * 0.85), y], [Math.round(b[0] + (b[2] - b[0]) * 0.15), y], 300);
    await sleep(PAGE_SETTLE_MS);
    return true;
  }

  private async readHome(): Promise<HomePage> {
    const page = new HomePage();
    const root = await this.ctx.getWindowRootElement();
    const stack: AccessibilityElement[] = [root];
    while (stack.length > 0) {
      const el = stack.pop() as AccessibilityElement;
      const key = await readString(el.attributeValue('inspectorKey'));
      const app = bundleFromGridKey(key);
      if (app !== '') {
        page.icons.push(new Icon(app, await firstText(el), await readBounds(el)));
        continue;
      }
      if (page.pager.length === 0 && (await readString(el.attributeValue('componentType'))) === 'Swiper') {
        page.pager = await readBounds(el);
      }
      for (const c of await readChildren(el)) {
        stack.push(c);
      }
    }
    return page;
  }
}
