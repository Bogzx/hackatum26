import { OwnerSecretStore, SecretList } from '../../vault/OwnerSecrets';
import { AgentSession, RefusalNote } from '../session/AgentSession';
import { refusalView, statusView, StatusView } from './HouseStatus';
import { PostOutcome, StatusNotifier } from './StatusNotifier';

// The state behind House Rules: the switch and this task's counts live in the agent session (one switch, wherever
// it is flipped); this adds the number of saved values and keeps the notification current.
@ObservedV2
export class HouseModel {
  @Trace saved: number = -1; // -1: not read, or unreadable
  @Trace notice: PostOutcome = 'posted';
  private session: AgentSession | undefined = undefined;
  private store: OwnerSecretStore | undefined = undefined;
  private notifier: StatusNotifier | undefined = undefined;
  private shown: string = '';
  private announcedOf: RefusalNote[] | undefined = undefined; // the task's list `announced` counts in
  private announced: number = 0; // refusals of that list already posted
  private posting: Promise<void> = Promise.resolve();

  // Called once by the composition.
  connect(session: AgentSession, store: OwnerSecretStore, notifier: StatusNotifier): void {
    this.session = session;
    this.store = store;
    this.notifier = notifier;
    session.watch(() => {
      this.post();
    });
  }

  // Not during a task: the phone opens this screen for an approval, and the system's dialog would cover it.
  mayAskConsent(): boolean {
    return this.session !== undefined && !this.session.busy();
  }

  // Reads the saved values again and brings the notification up to date. `again`: post even if nothing changed
  // (the owner may have swiped it away, or just allowed notifications).
  async refresh(again: boolean = false): Promise<void> {
    const store = this.store;
    if (store === undefined) {
      return;
    }
    const result = await store.list();
    this.saved = result.kind === 'ok' ? (result as SecretList).secrets.length : -1;
    if (again) {
      this.shown = '';
    }
    await this.post();
  }

  // Posts in the order asked, so an older state never replaces a newer one.
  post(): Promise<void> {
    this.posting = this.posting.then(() => this.postNow());
    return this.posting;
  }

  private async postNow(): Promise<void> {
    const session = this.session;
    const notifier = this.notifier;
    if (session === undefined || notifier === undefined) {
      return;
    }
    // Each task has its own list (a new array at launch); a count of the old one means nothing for the new one.
    if (session.refusals !== this.announcedOf) {
      this.announcedOf = session.refusals;
      this.announced = 0;
    }
    while (this.announced < session.refusals.length) {
      const refusal = session.refusals[this.announced];
      await notifier.postRefusal(refusalView(refusal.valueKind, refusal.app, refusal.control), this.announced);
      this.announced += 1;
    }
    const view: StatusView = statusView({
      on: session.activeBlindfold(), next: session.blindfold, hidden: session.hiddenCount(), saved: this.saved,
      waiting: session.approval !== undefined || session.question !== undefined
    });
    const key = `${view.title}\n${view.body}`;
    if (key === this.shown) {
      return;
    }
    const outcome = await notifier.post(view);
    this.notice = outcome;
    this.shown = outcome === 'posted' ? key : '';
  }
}

export const houseModel: HouseModel = new HouseModel();
