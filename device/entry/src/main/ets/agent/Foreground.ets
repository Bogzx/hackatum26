import { AccessibilityExtensionContext } from '@kit.AccessibilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { ActionOutcome, OutcomeFailed, OutcomeNotFound, OutcomeOk } from 'blindfold_core';
import { activeRoot, errorText, readString } from './A11yRead';
import { ForegroundSwitch } from './BusUserChannel';
import { LauncherAppCatalog } from './LauncherAppCatalog';

const DOMAIN = 0xB1F0;
const TAG = 'BFHOST';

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

  // Brings the agent's screen to the front; returns the app that was in front ('' if it could not be read).
  async bringOwn(): Promise<string> {
    let front = '';
    try {
      front = await readString((await activeRoot(this.ctx)).attributeValue('bundleName'));
    } catch (e) {
      hilog.warn(DOMAIN, TAG, 'front app unreadable: %{public}s', errorText(e as Object));
    }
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

  private report(what: string, outcome: ActionOutcome): void {
    hilog.info(DOMAIN, TAG, '%{public}s: %{public}s %{public}s', what, outcome.kind,
      outcome.kind === 'ok' ? '' : (outcome as OutcomeFailed).message);
  }
}
