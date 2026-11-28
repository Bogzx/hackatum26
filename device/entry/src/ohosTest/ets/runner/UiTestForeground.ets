import { ActionOutcome, OutcomeNotFound, OutcomeOk } from 'blindfold_core';
import { ForegroundSwitch } from '../../../main/ets/agent/BusUserChannel';
import { FrontApp, UiTestAppCatalog } from './UiTestAppCatalog';

// The runner's way to show the agent's screen for a question or an approval and to bring the task's app back
// after: `aa start` of either (an app that is already running comes back as it was).
export class UiTestForeground implements ForegroundSwitch {
  private apps: UiTestAppCatalog;
  private front: FrontApp;
  private ownBundle: string;

  constructor(apps: UiTestAppCatalog, front: FrontApp, ownBundle: string) {
    this.apps = apps;
    this.front = front;
    this.ownBundle = ownBundle;
  }

  async bringOwn(): Promise<string> {
    const front = await this.front();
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
}
