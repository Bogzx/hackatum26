import { AbilityConstant, ConfigurationConstant, UIAbility, Want } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';
import { StartCommand } from 'blindfold_core';
import { EVENT_TO_EXT, publish } from '../bus/Bus';
import { BusAgentControl } from '../ui/control/BusAgentControl';
import { HttpGatewayProbe } from '../ui/control/HttpGatewayProbe';
import { detailsModel } from '../ui/details/DetailsModel';
import { pictureText } from '../ui/pictures/PictureText';
import { SystemCaptureAccess } from '../ui/pictures/SystemCaptureAccess';
import { agentSession, DEFAULT_GATEWAY } from '../ui/session/AgentSession';
import { AssetOwnerSecrets, OWNER_SPACE } from '../vault/AssetOwnerSecrets';
import { commandFromWant, WantOk, WantRefused } from './WantCommand';

const DOMAIN = 0xB1F0;
const TAG = 'BFUI';

export default class EntryAbility extends UIAbility {
  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    try {
      this.context.getApplicationContext().setColorMode(ConfigurationConstant.ColorMode.COLOR_MODE_NOT_SET);
    } catch (err) {
      hilog.error(DOMAIN, TAG, 'Failed to set colorMode. Cause: %{public}s', JSON.stringify(err));
    }
    agentSession.connect(new BusAgentControl(), new HttpGatewayProbe());
    detailsModel.connect(new AssetOwnerSecrets(OWNER_SPACE));
    pictureText.connect(new SystemCaptureAccess(this.context));
    this.forward(want);
  }

  onNewWant(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    this.forward(want);
  }

  private forward(want: Want): void {
    const r = commandFromWant(want);
    if (r.kind === 'refused') {
      const refused = r as WantRefused;
      hilog.warn(DOMAIN, TAG, 'refused a start from uid %{public}d %{public}s', refused.callerUid, refused.callerBundle);
      return;
    }
    if (r.kind !== 'ok') {
      return;
    }
    const cmd = (r as WantOk).command;
    // A task goes through the screen's session, so the screen shows it like one typed in.
    if (cmd.kind === 'start') {
      const start = cmd as StartCommand;
      detailsModel.close();
      agentSession.launch(start.task, start.blindfold, start.gateway === '' ? DEFAULT_GATEWAY : start.gateway);
      return;
    }
    publish(EVENT_TO_EXT, JSON.stringify(cmd)).then(() => {
      hilog.info(DOMAIN, TAG, 'sent %{public}s', cmd.kind);
    }).catch((e: Error) => {
      hilog.error(DOMAIN, TAG, 'send failed %{public}s', JSON.stringify(e));
    });
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index', (err) => {
      if (err.code) {
        hilog.error(DOMAIN, TAG, 'Failed to load the content. Cause: %{public}s', JSON.stringify(err));
      }
    });
  }
}
