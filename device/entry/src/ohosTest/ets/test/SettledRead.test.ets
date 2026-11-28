import { describe, beforeAll, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { Want } from '@kit.AbilityKit';
import { DeviceAction, OBSERVE_ATTEMPTS, OBSERVE_RETRY_MS, ObserveResult, RawNode, RawScreen } from 'blindfold_core';
import { byText, enableExtension, observe, observeApp, perform, shows } from './BusDebug';

const SETTINGS = 'com.ohos.settings';

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve: () => void) => setTimeout(resolve, ms));
}

function signature(screen: RawScreen): string[] {
  return screen.nodes.map((n: RawNode) => `${n.role}|${n.text}|${n.bounds.join(',')}`);
}

// The screen once it is at rest: two reads in a row give the same nodes.
async function atRest(): Promise<string[]> {
  let last: string[] = [];
  for (let i = 0; i < 20; i++) {
    const r = await observe();
    const now = r !== undefined && r.kind === 'ok' ? signature(r as RawScreen) : [];
    if (now.length > 0 && now.join('\n') === last.join('\n')) {
      return now;
    }
    last = now;
  }
  return [];
}

// The nodes of `read` that the screen at rest does not have.
function notAtRest(read: RawScreen, rest: string[]): string {
  return signature(read).filter((s: string) => rest.indexOf(s) < 0).slice(0, 5).join(' / ');
}

function clickableAncestor(screen: RawScreen, node: RawNode): RawNode | undefined {
  let cur: RawNode | undefined = node;
  while (cur !== undefined) {
    const n: RawNode = cur as RawNode;
    if (n.flags.indexOf('clickable') >= 0) {
      return n;
    }
    cur = screen.nodes.find((p: RawNode) => p.id === n.parent);
  }
  return undefined;
}

// Taps the row that holds `label`, then reads the screen as the agent does; that read must already be the page at rest.
async function tapThenRead(app: string, label: string): Promise<RawScreen | undefined> {
  const before = await observeApp(app, shows(label));
  expect(before !== undefined).assertTrue();
  const row = clickableAncestor(before as RawScreen, byText(before as RawScreen, label) as RawNode) as RawNode;
  const tap: DeviceAction = { type: 'tap', target: row.id };
  expect((await perform(tap))?.kind).assertEqual('ok');
  // The agent reads again after a read that failed (core's runTask): the first screen it gets is the one checked.
  let r: ObserveResult | undefined = await observe();
  for (let reads = 1; r !== undefined && r.kind === 'error' && reads < OBSERVE_ATTEMPTS; reads++) {
    await sleep(OBSERVE_RETRY_MS);
    r = await observe();
  }
  return r !== undefined && r.kind === 'ok' ? r as RawScreen : undefined;
}

export default function settledReadTest() {
  describe('SettledRead', () => {
    beforeAll(async () => {
      await enableExtension();
    })

    it('the_screen_read_right_after_opening_a_settings_page_holds_only_the_opened_page', 0, async () => {
      const delegator = abilityDelegatorRegistry.getAbilityDelegator();
      await delegator.executeShellCommand('aa force-stop ' + SETTINGS);
      const want: Want = { bundleName: SETTINGS, abilityName: 'com.ohos.settings.MainAbility' };
      await delegator.startAbility(want);
      const page = await tapThenRead(SETTINGS, 'Display & brightness');
      expect(page !== undefined).assertTrue();
      const rest = await atRest();
      expect(rest.length > 0).assertTrue();
      expect(notAtRest(page as RawScreen, rest)).assertEqual('');
    })
  })
}
