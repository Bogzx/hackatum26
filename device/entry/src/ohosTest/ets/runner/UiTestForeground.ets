import { ActionOutcome, OutcomeNotFound, OutcomeOk } from 'blindfold_core';
import { ForegroundSwitch } from '../../../main/ets/agent/BusUserChannel';
import { SHADE_POLL_MS, SHADE_POLLS, SYSTEM_UI } from '../../../main/ets/agent/Foreground';
import { FrontApp, UiTestAppCatalog, Wait } from './UiTestAppCatalog';

export type PressBack = () => Promise<void>;

// The runner's way to show the agent's screen for a question or an approval and to bring the task's app back
// after: `aa start` of either (an app that is already running comes back as it was).
export class UiTestForeground implements ForegroundSwitch {
  private apps: UiTestAppCatalog;
  private frontApp: FrontApp;
  private ownBundle: string;
  private back: PressBack;
  private wait: Wait;

  constructor(apps: UiTestAppCatalog, front: FrontApp, ownBundle: string, back: PressBack, wait: Wait) {
    this.apps = apps;
    this.frontApp = front;
    this.ownBundle = ownBundle;
    this.back = back;
    this.wait = wait;
  }

  front(): Promise<string> {
    return this.frontApp();
  }

  async bringOwn(): Promise<string> {
    const front = await this.frontApp();
    if (front !== this.ownBundle) {
      await this.apps.launch(this.ownBundle);
    }
    return front;
  }

  async restore(app: string): Promise<ActionOutcome> {
    if (app === this.ownBundle) {
      const ok: OutcomeOk = { kind: 'ok' };
      return ok;
    }
    if (app === '') {
      const unknown: OutcomeNotFound = { kind: 'not_found', message: 'the app that was in front is unknown' };
      return unknown;
    }
    return this.apps.launch(app);
  }

  // As the extension's Foreground.uncover: Back closes the shade left over `app`, else `app` is started again.
  async uncover(app: string): Promise<ActionOutcome> {
    const ok: OutcomeOk = { kind: 'ok' };
    let front = await this.frontApp();
    if (app === '' || front === app) {
      return ok;
    }
    if (front === SYSTEM_UI) {
      await this.back();
      for (let i = 0; i < SHADE_POLLS && front !== app; i++) {
        await this.wait(i === 0 ? 0 : SHADE_POLL_MS);
        front = await this.frontApp();
      }
      if (front === app) {
        return ok;
      }
    }
    return this.restore(app);
  }
}
