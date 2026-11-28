import { describe, it } from '@ohos/hypium';
import { abilityDelegatorRegistry, Driver } from '@kit.TestKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { commonEventManager } from '@kit.BasicServicesKit';
import { FinishedMessage } from 'blindfold_core';
import { AgentHost } from '../../../main/ets/agent/AgentHost';
import { AGENT_BUNDLE, EVENT_TO_EXT, EVENT_TO_UI, subscribe, unsubscribe } from '../../../main/ets/bus/Bus';
import { BusCommand } from '../../../main/ets/bus/Messages';
import { SourceKind, UiTestDevice } from '../runner/UiTestDevice';

// The UiTest runner: hosts the agent loop where the accessibility extension cannot be switched on (the Mate). It is
// not a test: it runs only when started with `-s agent_runner dump|lookup` (scripts/phone-runner.sh), takes the agent app's
// commands from the bus as the extension does, and serves until the run's timeout or a force-stop.
const DOMAIN = 0xB1F0;
const TAG = 'BFRUN';

// The Mate shows no hilog lines of our app: lines also go to the `aa test` output.
function say(line: string): void {
  hilog.info(DOMAIN, TAG, '%{public}s', line);
  abilityDelegatorRegistry.getAbilityDelegator().printSync('blindfold-runner: ' + line);
}

function command(data: string): BusCommand | undefined {
  try {
    const cmd = JSON.parse(data) as BusCommand;
    return cmd !== null && typeof cmd === 'object' && typeof cmd.kind === 'string' ? cmd : undefined;
  } catch (e) {
    return undefined;
  }
}

interface EventKind {
  kind: string;
}

// Held at module level: a subscriber that nothing references is collected, and the bus then stops delivering.
let host: AgentHost | undefined = undefined;
let subscribers: commonEventManager.CommonEventSubscriber[] = [];
let stopRunner: () => void = () => {};

export default function agentRunnerTest(source: SourceKind) {
  describe('AgentRunner', () => {
    it('serves_the_agent_app_until_stopped', 0, async () => {
      const agent = new AgentHost(new UiTestDevice(AGENT_BUNDLE, source));
      host = agent;
      const toExt: commonEventManager.CommonEventSubscriber = await subscribe(EVENT_TO_EXT, (data: string) => {
        const cmd = command(data);
        if (cmd === undefined) {
          say('command without kind');
          return;
        }
        say('command ' + cmd.kind);
        if (cmd.kind !== 'start') {
          agent.onCommand(cmd);
          return;
        }
        // A task starts from the agent's own screen, which the agent never reads: the home screen comes first (the
        // extension's app list leaves it in front the same way).
        Driver.create().pressHome().then(() => agent.onCommand(cmd));
      });
      // The end of a task (the e2e driver waits for task_end); only the kind and counts, never values.
      const toUi: commonEventManager.CommonEventSubscriber = await subscribe(EVENT_TO_UI, (data: string) => {
        const e = JSON.parse(data) as EventKind;
        if (e.kind === 'finished') {
          const f = JSON.parse(data) as FinishedMessage;
          say(`task_end result=${f.result.kind} steps=${f.result.history.length}`);
        }
      });
      subscribers = [toExt, toUi];
      say('ready source=' + source);
      await new Promise<void>((resolve) => {
        stopRunner = resolve;
      });
      subscribers.forEach((s: commonEventManager.CommonEventSubscriber) => unsubscribe(s));
      subscribers = [];
      host = undefined;
    })
  })
}
