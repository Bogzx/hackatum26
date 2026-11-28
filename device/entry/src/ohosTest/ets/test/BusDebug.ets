import { hilog } from '@kit.PerformanceAnalysisKit';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { Want } from '@kit.AbilityKit';
import { commonEventManager } from '@kit.BasicServicesKit';
import { ActionOutcome, DeviceAction, ObserveResult, RawNode, RawScreen } from 'blindfold_core';
import { EVENT_TO_EXT, EVENT_TO_UI, publish, subscribe, unsubscribe } from '../../../main/ets/bus/Bus';
import { DebugCommand, DebugReply } from '../../../main/ets/bus/Messages';

// The extension's observe and perform, reached over the bus with its debug commands (the test HAP shares the
// agent's bundle, so the bus accepts it). Needs the demo installed (scripts/install-demo.sh).
export const HELPER = 'org.blindfold.helper';
export const BANK = 'org.blindfold.fixture.bank';
const REPLY_MS = 10000;
// A busy emulator takes several seconds before a Web view shows its editable node: about 13 s of reads.
const READY_READS = 20;

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function debugCommand(cmd: string, action: DeviceAction | undefined): Promise<string> {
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
        const c: DebugCommand = { kind: 'debug', cmd: cmd, app: '', gateway: '', delayMs: 0 };
        if (action !== undefined) {
          c.action = action;
        }
        publish(EVENT_TO_EXT, JSON.stringify(c)).catch((e: Error) => {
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

export async function observe(): Promise<ObserveResult | undefined> {
  const payload = await debugCommand('observe', undefined);
  return payload === '' ? undefined : JSON.parse(payload) as ObserveResult;
}

export async function perform(action: DeviceAction): Promise<ActionOutcome | undefined> {
  const payload = await debugCommand('perform', action);
  return payload === '' ? undefined : JSON.parse(payload) as ActionOutcome;
}

// Stops the app first so it opens on its start screen.
export async function startApp(bundleName: string): Promise<void> {
  await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand('aa force-stop ' + bundleName);
  const want: Want = { bundleName: bundleName, abilityName: 'EntryAbility' };
  await abilityDelegatorRegistry.getAbilityDelegator().startAbility(want);
  await sleep(1500);
}

// Turns the extension back on after the test install reinstalled the agent, and waits until it reads a screen.
export async function enableExtension(): Promise<void> {
  await startApp(HELPER);
  for (let i = 0; i < 12; i++) {
    const r = await observe();
    if (r !== undefined && r.kind === 'ok') {
      return;
    }
    await sleep(500);
  }
}

export type Ready = (screen: RawScreen) => boolean;

export function byText(screen: RawScreen, text: string): RawNode | undefined {
  return screen.nodes.find((n: RawNode) => n.text === text);
}

export function shows(text: string): Ready {
  return (screen: RawScreen) => byText(screen, text) !== undefined;
}

// The app's screen once `ready` holds (a cold-started app is first read before it has drawn).
export async function observeApp(bundleName: string, ready: Ready): Promise<RawScreen | undefined> {
  for (let i = 0; i < READY_READS; i++) {
    const r = await observe();
    if (r !== undefined && r.kind === 'ok' && (r as RawScreen).app === bundleName && ready(r as RawScreen)) {
      return r as RawScreen;
    }
    await sleep(500);
  }
  return undefined;
}
