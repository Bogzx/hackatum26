import { AccessibilityExtensionContext } from '@kit.AccessibilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { ActionOutcome, OutcomeFailed, OutcomeNotFound, OutcomeOk } from 'blindfold_core';
import { activeRoot, errorText, globalAction, readString, sleep } from './A11yRead';
import { ForegroundSwitch } from './BusUserChannel';
import { LauncherAppCatalog } from './LauncherAppCatalog';

const DOMAIN = 0xB1F0;
const TAG = 'BFHOST';
// The notification shade is a SceneBoard window; Back closes it. It slides up for a few hundred ms (emulator).
export const SYSTEM_UI = 'com.ohos.sceneboard';
export const SHADE_POLLS = 10;
export const SHADE_POLL_MS = 200;

// While the agent waits for the user (a question or an approval), its own screen has to be in front so the dialog
// is seen. Afterwards the app the task was working in comes back, so the next observe reads that app, never ours.
// Both go through the launcher, the same path open_app uses (a normal app cannot start another one).
export class Foreground implements ForegroundSwitch {
  private ctx: AccessibilityExtensionContext;
  private launcher: LauncherAppCatalog;
  private ownBundle: string;

  constructor(ctx: AccessibilityExtensionContext, launcher: LauncherAppCatalog, ownBundle: string) {
    this.ctx = ctx;
    this.launcher = launcher;
    this.ownBundle = ownBundle;
  }

  async front(): Promise<string> {
    try {
      return await readString((await activeRoot(this.ctx)).attributeValue('bundleName'));
    } catch (e) {
      hilog.warn(DOMAIN, TAG, 'front app unreadable: %{public}s', errorText(e as Object));
      return '';
    }
  }

  // Brings the agent's screen to the front; returns the app that was in front ('' if it could not be read).
  async bringOwn(): Promise<string> {
    const front = await this.front();
    if (front !== this.ownBundle) {
      this.report('bring forward', await this.launcher.launch(this.ownBundle));
    }
    return front;
  }

  // Brings back the app that was in front before bringOwn, as it was (recent tasks), or opens it from its icon when
  // it is no longer running; ok once it is back (or when the agent itself was in front).
  async restore(app: string): Promise<ActionOutcome> {
    if (app === this.ownBundle) {
      const ok: OutcomeOk = { kind: 'ok' };
      return ok;
    }
    if (app === '') {
      const unknown: OutcomeNotFound = { kind: 'not_found', message: 'the app that was in front is unknown' };
      return unknown;
    }
    const resumed = await this.launcher.resume(app);
    this.report('resume ' + app, resumed);
    if (resumed.kind !== 'not_found') {
      return resumed;
    }
    const outcome = await this.launcher.launch(app);
    this.report('reopen ' + app, outcome);
    return outcome;
  }

  // After the owner answered in House Rules' notification: when SceneBoard (the shade) is in front instead of `app`,
  // Back closes it; any other app that came forward is replaced by `app` as after bringOwn. ok when `app` is in
  // front, or unknown ('').
  async uncover(app: string): Promise<ActionOutcome> {
    const ok: OutcomeOk = { kind: 'ok' };
    let front = await this.front();
    if (app === '' || front === app) {
      return ok;
    }
    if (front === SYSTEM_UI) {
      try {
        await globalAction(this.ctx, 'back');
      } catch (e) {
        hilog.warn(DOMAIN, TAG, 'shade back failed: %{public}s', errorText(e as Object));
      }
      for (let i = 0; i < SHADE_POLLS && front !== app; i++) {
        await sleep(i === 0 ? 0 : SHADE_POLL_MS);
        front = await this.front();
      }
      hilog.info(DOMAIN, TAG, 'close shade over %{public}s: %{public}s in front', app, front);
      if (front === app) {
        return ok;
      }
    }
    return this.restore(app);
  }

  private report(what: string, outcome: ActionOutcome): void {
    hilog.info(DOMAIN, TAG, '%{public}s: %{public}s %{public}s', what, outcome.kind,
      outcome.kind === 'ok' ? '' : (outcome as OutcomeFailed).message);
  }
}
