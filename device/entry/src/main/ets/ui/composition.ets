import { common } from '@kit.AbilityKit';
import { commonEventManager } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { subscribe } from '../bus/Bus';
import { NotificationBanners } from '../bus/Banners';
import { AssetOwnerSecrets, OWNER_SPACE } from '../vault/AssetOwnerSecrets';
import { photoImport, StoreDetailSaver } from '../vault/PhotoImportModel';
import { PickedPhotoSource } from '../vault/PhotoSource';
import { BusAgentControl } from './control/BusAgentControl';
import { HttpGatewayProbe } from './control/HttpGatewayProbe';
import { detailsModel } from './details/DetailsModel';
import { ApprovalBanner } from './house/ApprovalBanner';
import { houseIcon } from './house/HouseIcon';
import { houseModel } from './house/HouseModel';
import { EVENT_SWITCH_OFF, EVENT_SWITCH_ON, ShadeNotifier } from './house/StatusNotifier';
import { pictureText } from './pictures/PictureText';
import { SystemCaptureAccess } from './pictures/SystemCaptureAccess';
import { agentSession } from './session/AgentSession';

let connected = false;
// Held for the life of the process: a subscriber nothing refers to is collected and stops receiving.
const switchSubscribers: commonEventManager.CommonEventSubscriber[] = [];
const approvalBanner: ApprovalBanner = new ApprovalBanner(agentSession, new NotificationBanners());

// The notification's switch button.
function listen(event: string, on: boolean): void {
  subscribe(event, () => agentSession.setBlindfold(on))
    .then((s: commonEventManager.CommonEventSubscriber) => {
      switchSubscribers.push(s);
    }).catch((e: Error) => {
      hilog.error(0xB1F0, 'BFUI', 'switch subscribe failed %{public}s', e.message);
    });
}

// The one place that picks the adapters of the app's two screens (Agent Assistant and House Rules). Both abilities
// run in one process and share these models; the first one to start connects them.
export function connectUi(context: common.UIAbilityContext): void {
  pictureText.connect(new SystemCaptureAccess(context));
  houseIcon.connect(context);
  // Like screen capture, with the context of the screen that starts now: the picker is opened from it.
  photoImport.connect(new PickedPhotoSource(context), new StoreDetailSaver(new AssetOwnerSecrets(OWNER_SPACE)));
  if (connected) {
    return;
  }
  connected = true;
  const secrets = new AssetOwnerSecrets(OWNER_SPACE);
  agentSession.connect(new BusAgentControl(), new HttpGatewayProbe());
  detailsModel.connect(secrets);
  houseModel.connect(agentSession, secrets, new ShadeNotifier());
  listen(EVENT_SWITCH_ON, true);
  listen(EVENT_SWITCH_OFF, false);
  approvalBanner.connect().catch((e: Error) => {
    hilog.error(0xB1F0, 'BFUI', 'approval banner subscribe failed %{public}s', e.message);
  });
}
