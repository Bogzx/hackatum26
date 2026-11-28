import { describe, beforeAll, it, expect } from '@ohos/hypium';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { Want } from '@kit.AbilityKit';
import { commonEventManager } from '@kit.BasicServicesKit';
import {
  ActionOutcome, DeviceAction, FinishedMessage, ObserveError, ObserveResult, RawNode, RawScreen, StartCommand, TaskPlannerError
} from 'blindfold_core';
import { EVENT_TO_EXT, EVENT_TO_UI, publish, subscribe, unsubscribe } from '../../../main/ets/bus/Bus';
import { DebugCommand, DebugReply } from '../../../main/ets/bus/Messages';
import { OWN_WINDOW } from '../../../main/ets/agent/A11yScreenReader';

// On-device tests of the accessibility adapters, through the extension's debug commands on the bus (the test HAP
// shares the agent's bundle, so the bus accepts it). Needs the demo installed (scripts/install-demo.sh): the helper
// to turn the extension back on after the test install, and the chat fixture as a real screen.
const HELPER = 'org.blindfold.helper';
const CHAT = 'org.blindfold.fixture.chat';
const CHAT_LABEL = 'Demo Chat';
const BANK = 'org.blindfold.fixture.bank';
const AGENT = 'org.blindfold.agent';
// Nothing listens on this host port, so the gateway is unreachable.
const DEAD_GATEWAY = 'http://10.0.2.2:9';
const TASK_MS = 40000;
// A touch that first waits for the soft keyboard to slide away takes about 4 s.
const REPLY_MS = 10000;

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function debugCommand(cmd: string, app: string, action: DeviceAction | undefined): Promise<string> {
  let sub: commonEventManager.CommonEventSubscriber | undefined = undefined;
  try {
    const reply = new Promise<string>((resolve) => {
      setTimeout(() => resolve(''), REPLY_MS);
      subscribe(EVENT_TO_UI, (data: string) => {
        const r = JSON.parse(data) as DebugReply;
        if (r.kind === 'debug_reply' && r.cmd === cmd) {
          resolve(r.payload);
        }
      }).then((s: commonEventManager.CommonEventSubscriber) => {
        sub = s;
        const c: DebugCommand = { kind: 'debug', cmd: cmd, app: app, gateway: '', delayMs: 0 };
        if (action !== undefined) {
          c.action = action;
        }
        publish(EVENT_TO_EXT, JSON.stringify(c)).then(() => {
          hilog.info(0xB1F0, 'BFTEST', 'sent %{public}s', cmd);
        }).catch((e: Error) => {
          hilog.error(0xB1F0, 'BFTEST', 'publish failed %{public}s', JSON.stringify(e));
        });
      });
    });
    return await reply;
  } finally {
    if (sub !== undefined) {
      unsubscribe(sub);
    }
  }
}

// Starts a task over the bus and waits for its finished event (undefined after TASK_MS).
async function runTaskOverBus(start: StartCommand): Promise<FinishedMessage | undefined> {
  let sub: commonEventManager.CommonEventSubscriber | undefined = undefined;
  try {
    const finished = new Promise<FinishedMessage | undefined>((resolve) => {
      setTimeout(() => resolve(undefined), TASK_MS);
      subscribe(EVENT_TO_UI, (data: string) => {
        const m = JSON.parse(data) as FinishedMessage;
        if (m.kind === 'finished') {
          resolve(m);
        }
      }).then((s: commonEventManager.CommonEventSubscriber) => {
        sub = s;
        publish(EVENT_TO_EXT, JSON.stringify(start));
      });
    });
    return await finished;
  } finally {
    if (sub !== undefined) {
      unsubscribe(sub);
    }
  }
}

async function observe(): Promise<ObserveResult | undefined> {
  const payload = await debugCommand('observe', '', undefined);
  return payload === '' ? undefined : JSON.parse(payload) as ObserveResult;
}

async function perform(action: DeviceAction): Promise<ActionOutcome | undefined> {
  const payload = await debugCommand('perform', '', action);
  return payload === '' ? undefined : JSON.parse(payload) as ActionOutcome;
}

// Stops the app first so it opens on its start screen, whatever an earlier run left on screen.
async function startApp(bundleName: string): Promise<void> {
  await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand('aa force-stop ' + bundleName);
  const want: Want = { bundleName: bundleName, abilityName: 'EntryAbility' };
  try {
    await abilityDelegatorRegistry.getAbilityDelegator().startAbility(want);
    hilog.info(0xB1F0, 'BFTEST', 'started %{public}s', bundleName);
  } catch (e) {
    hilog.error(0xB1F0, 'BFTEST', 'start %{public}s failed %{public}s', bundleName, JSON.stringify(e));
  }
  await sleep(1500);
}

type Ready = (screen: RawScreen) => boolean;

// The reader refuses the agent's own window, so that refusal says the agent's screen is in front.
async function ownWindowInFront(): Promise<boolean> {
  for (let i = 0; i < 12; i++) {
    const r = await observe();
    if (r !== undefined && r.kind === 'error' && (r as ObserveError).code === 'no_window' &&
      (r as ObserveError).message === OWN_WINDOW) {
      return true;
    }
    await sleep(500);
  }
  return false;
}

function byText(screen: RawScreen, text: string): RawNode | undefined {
  return screen.nodes.find((n: RawNode) => n.text === text);
}

function hasEditable(screen: RawScreen): boolean {
  return screen.nodes.some((n: RawNode) => n.flags.indexOf('editable') >= 0);
}

function editableByHint(screen: RawScreen, hint: string): RawNode | undefined {
  return screen.nodes.find((n: RawNode) => n.hint === hint && n.flags.indexOf('editable') >= 0);
}

function shows(text: string): Ready {
  return (screen: RawScreen) => byText(screen, text) !== undefined;
}

function anyScreen(screen: RawScreen): boolean {
  return screen.nodes.length > 0;
}

// The app's screen once `ready` holds: a cold-started app is first read as a bare root before it has drawn, and a
// tapped row needs a moment to open its page.
async function observeApp(bundleName: string, ready: Ready = anyScreen): Promise<RawScreen | undefined> {
  for (let i = 0; i < 5; i++) {
    const r = await observe();
    hilog.info(0xB1F0, 'BFTEST', 'observeApp %{public}s read %{public}s %{public}s', bundleName,
      r === undefined ? 'nothing' : r.kind, r !== undefined && r.kind === 'ok' ? (r as RawScreen).app : '');
    if (r !== undefined && r.kind === 'ok' && (r as RawScreen).app === bundleName && ready(r as RawScreen)) {
      return r as RawScreen;
    }
    await sleep(500);
  }
  return undefined;
}

function nodeById(screen: RawScreen, id: number): RawNode | undefined {
  for (const n of screen.nodes) {
    if (n.id === id) {
      return n;
    }
  }
  return undefined;
}

function clickableAncestor(screen: RawScreen, node: RawNode): RawNode | undefined {
  let cur: RawNode | undefined = node;
  for (let depth = 0; depth < screen.nodes.length && cur !== undefined; depth++) {
    const n: RawNode = cur as RawNode;
    if (n.flags.indexOf('clickable') >= 0) {
      return n;
    }
    cur = nodeById(screen, n.parent);
  }
  return undefined;
}

async function openTransferForm(): Promise<void> {
  await startApp(BANK);
  const home = await observeApp(BANK, shows('New transfer'));
  expect(home !== undefined).assertTrue();
  const transfer: DeviceAction = { type: 'tap', target: (byText(home as RawScreen, 'New transfer') as RawNode).id };
  expect((await perform(transfer))?.kind).assertEqual('ok');
}

// A field is found by its label (the hint); set_text puts the value in.
async function typeField(label: string, value: string): Promise<void> {
  const form = await observeApp(BANK, (screen: RawScreen) => editableByHint(screen, label) !== undefined);
  expect(form !== undefined).assertTrue();
  const target = (editableByHint(form as RawScreen, label) as RawNode).id;
  const typed: DeviceAction = { type: 'set_text', target: target, value: value };
  expect((await perform(typed))?.kind).assertEqual('ok');
}

async function tapReviewOpensIt(): Promise<boolean> {
  const filled = await observeApp(BANK, shows('Review'));
  if (filled === undefined) {
    return false;
  }
  const review: DeviceAction = { type: 'tap', target: (byText(filled as RawScreen, 'Review') as RawNode).id };
  if ((await perform(review))?.kind !== 'ok') {
    return false;
  }
  return (await observeApp(BANK, shows('Confirm transfer'))) !== undefined;
}

export default function agentTest() {
  describe('AccessibilityAdapters', () => {
    beforeAll(async () => {
      // Installing the test HAPs reinstalled the agent, which turns its extension off: the helper turns it on
      // when it starts (startApp stops it first; a running helper would only come to the front).
      await startApp(HELPER);
      for (let i = 0; i < 12; i++) {
        const r = await observe();
        if (r !== undefined && r.kind === 'ok') {
          break;
        }
        await sleep(500);
      }
    })

    it('reads_another_apps_screen_as_numbered_nodes_with_text_bounds_and_parents', 0, async () => {
      await startApp(CHAT);
      const screen = await observeApp(CHAT, shows('Landlord'));
      expect(screen !== undefined).assertTrue();
      const s = screen as RawScreen;
      expect(s.nodes.length > 5).assertTrue();
      for (let i = 0; i < s.nodes.length; i++) {
        const n = s.nodes[i];
        expect(n.id).assertEqual(i);
        if (i === 0) {
          expect(n.parent).assertEqual(-1);
        } else {
          expect(n.parent >= 0 && n.parent < i).assertTrue();
        }
        expect(n.bounds.length).assertEqual(4);
        expect(n.bounds[2] >= n.bounds[0] && n.bounds[3] >= n.bounds[1]).assertTrue();
      }
      const landlord = byText(s, 'Landlord');
      expect(landlord !== undefined).assertTrue();
      expect(clickableAncestor(s, landlord as RawNode) !== undefined).assertTrue();
    })

    // Some components report clickable but ignore the accessibility click and only react to a touch: the launcher's
    // icons, and the Dark/Light columns in Settings > Display & brightness. A tap must work on them too.
    it('tap_on_a_clickable_launcher_icon_opens_the_app', 0, async () => {
      await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand('aa force-stop ' + CHAT);
      const home: DeviceAction = { type: 'home' };
      expect((await perform(home))?.kind).assertEqual('ok');
      await sleep(1000);
      const launcher = await observe();
      expect(launcher !== undefined && launcher.kind === 'ok').assertTrue();
      const label = byText(launcher as RawScreen, CHAT_LABEL);
      expect(label !== undefined).assertTrue();
      const icon = clickableAncestor(launcher as RawScreen, label as RawNode);
      expect(icon !== undefined).assertTrue();
      const tap: DeviceAction = { type: 'tap', target: (icon as RawNode).id };
      expect((await perform(tap))?.kind).assertEqual('ok');
      expect((await observeApp(CHAT)) !== undefined).assertTrue();
    })

    it('a_node_that_vanished_after_observe_is_not_found_and_nothing_is_touched', 0, async () => {
      await startApp(CHAT);
      const list = await observeApp(CHAT, shows('Priya Nair'));
      expect(list !== undefined).assertTrue();
      const s = list as RawScreen;
      const landlord = clickableAncestor(s, byText(s, 'Landlord') as RawNode) as RawNode;
      const other = clickableAncestor(s, byText(s, 'Priya Nair') as RawNode);
      expect(other !== undefined && (other as RawNode).id !== landlord.id).assertTrue();
      const open: DeviceAction = { type: 'tap', target: landlord.id };
      expect((await perform(open))?.kind).assertEqual('ok');
      await sleep(800);
      // No observe in between: the other row's id still refers to the list, which is gone now.
      const stale: DeviceAction = { type: 'tap', target: (other as RawNode).id };
      expect((await perform(stale))?.kind).assertEqual('not_found');
      const still = await observeApp(CHAT, hasEditable);
      expect(still !== undefined && byText(still as RawScreen, 'Landlord') !== undefined).assertTrue();
    })

    it('the_agents_own_window_is_never_read', 0, async () => {
      const want: Want = { bundleName: AGENT, abilityName: 'EntryAbility' };
      await abilityDelegatorRegistry.getAbilityDelegator().startAbility(want);
      await sleep(1500);
      const r = await observe();
      expect(r !== undefined && r.kind === 'error').assertTrue();
      expect((r as ObserveError).code).assertEqual('no_window');
    })

    it('an_unreachable_gateway_ends_the_task_as_planner_error_unavailable', 0, async () => {
      const start: StartCommand = { kind: 'start', task: 'open the chat', blindfold: 'on', gateway: DEAD_GATEWAY };
      const finished = await runTaskOverBus(start);
      expect(finished !== undefined).assertTrue();
      const result = (finished as FinishedMessage).result;
      expect(result.kind).assertEqual('planner_error');
      expect((result as TaskPlannerError).code).assertEqual('unavailable');
      // The result card is on the agent's screen, which comes to the front once the task has ended.
      expect(await ownWindowInFront()).assertTrue();
    })

    // hilog is readable by anyone with hdc. The agent logs which events it sends, never the screen or a value: a
    // debug observe of the Landlord thread (name and IBAN on screen) leaves only its kind in the log.
    it('the_agent_log_holds_no_screen_text_or_value', 0, async () => {
      const delegator = abilityDelegatorRegistry.getAbilityDelegator();
      await delegator.executeShellCommand('hilog -r');
      await startApp(CHAT);
      const list = await observeApp(CHAT, shows('Landlord'));
      expect(list !== undefined).assertTrue();
      const row = clickableAncestor(list as RawScreen, byText(list as RawScreen, 'Landlord') as RawNode) as RawNode;
      const open: DeviceAction = { type: 'tap', target: row.id };
      expect((await perform(open))?.kind).assertEqual('ok');
      const thread = await observeApp(CHAT, hasEditable);
      expect(thread !== undefined).assertTrue();
      expect((thread as RawScreen).nodes.some((n: RawNode) => n.text.indexOf('3704 0044') >= 0)).assertTrue();
      const log = (await delegator.executeShellCommand('hilog -x -T BFHOST')).stdResult;
      expect(log.indexOf('to ui') >= 0).assertTrue();
      expect(log.indexOf('3704 0044') < 0).assertTrue();
      expect(log.indexOf('Landlord') < 0).assertTrue();
      expect(log.indexOf('to ui debug_reply') >= 0).assertTrue();
    })

    it('tap_opens_the_tapped_conversation_and_back_returns', 0, async () => {
      await startApp(CHAT);
      const list = await observeApp(CHAT, shows('Landlord'));
      expect(list !== undefined).assertTrue();
      const row = clickableAncestor(list as RawScreen, byText(list as RawScreen, 'Landlord') as RawNode) as RawNode;
      const tap: DeviceAction = { type: 'tap', target: row.id };
      const tapped = await perform(tap);
      expect(tapped !== undefined && tapped.kind === 'ok').assertTrue();
      const thread = await observeApp(CHAT, hasEditable);
      expect(thread !== undefined).assertTrue();
      const back: DeviceAction = { type: 'back' };
      const backed = await perform(back);
      expect(backed !== undefined && backed.kind === 'ok').assertTrue();
      const again = await observeApp(CHAT, (screen: RawScreen) => !hasEditable(screen));
      expect(again !== undefined && byText(again as RawScreen, 'Landlord') !== undefined).assertTrue();
    })

    // The bank's Review button sits where the soft keyboard appears. Typing must not bring the keyboard up (the agent
    // types with setText), or the tap on Review lands on the keyboard.
    it('typing_the_transfer_then_tapping_review_opens_the_review', 0, async () => {
      await openTransferForm();
      await typeField('Recipient name', 'Maria Nowak');
      await typeField('IBAN', 'DE89 3704 0044 0532 0130 00');
      await typeField('Amount (EUR)', '850.00');
      expect(await tapReviewOpensIt()).assertTrue();
    })

    // A tap on a text field brings the keyboard up, as for a person. The next tap on a button under it must still
    // reach the button.
    it('a_button_under_the_keyboard_is_tapped_after_a_tap_on_a_field_and_opens_the_review', 0, async () => {
      await openTransferForm();
      await typeField('Recipient name', 'Maria Nowak');
      await typeField('IBAN', 'DE89 3704 0044 0532 0130 00');
      const form = await observeApp(BANK, (screen: RawScreen) => editableByHint(screen, 'Amount (EUR)') !== undefined);
      expect(form !== undefined).assertTrue();
      const amount = editableByHint(form as RawScreen, 'Amount (EUR)') as RawNode;
      const field: DeviceAction = { type: 'tap', target: amount.id };
      expect((await perform(field))?.kind).assertEqual('ok');
      await typeField('Amount (EUR)', '850.00');
      expect(await tapReviewOpensIt()).assertTrue();
    })
  })
}
