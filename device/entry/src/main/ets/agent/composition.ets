import { AccessibilityExtensionContext } from '@kit.AccessibilityKit';
import { AgentDeps, CommonWords, ImageText, PiiDetector } from 'blindfold_core';
import { AGENT_BUNDLE } from '../bus/Bus';
import { A11yActionPerformer } from './A11yActionPerformer';
import { A11yScreenReader } from './A11yScreenReader';
import { BusUserChannel } from './BusUserChannel';
import { HttpPlanner } from './HttpPlanner';
import { LauncherAppCatalog } from './LauncherAppCatalog';
import { ScreenCache } from './ScreenCache';
import { SystemClock } from './SystemClock';
import { AssetOwnerSecrets, OWNER_SPACE } from '../vault/AssetOwnerSecrets';
import { CorePiiEncoder } from '../ml/CorePiiEncoder';
import { MsLitePiiDetector } from '../ml/MsLitePiiDetector';
import { RawFileModelFiles } from '../ml/RawFileModelFiles';
import { OcrImageText } from '../vision/OcrImageText';

// The one place that picks the device adapters for core's ports.
export const DEFAULT_GATEWAY = 'http://10.0.2.2:8110';
// The PII model's folder in the HAP's resources/rawfile (filled by scripts/fetch-model.sh).
const MODEL_DIR = 'ml';

// One PII detector (one loaded model) per extension process, shared by every task: with a second model loaded
// the per-candidate time doubled on the emulator (9 -> 20 ms).
let piiDetector: MsLitePiiDetector | undefined = undefined;

function sharedDetector(ctx: AccessibilityExtensionContext, words: CommonWords): PiiDetector {
  if (piiDetector === undefined) {
    const files = new RawFileModelFiles(ctx.resourceManager, MODEL_DIR);
    piiDetector = new MsLitePiiDetector(files, new CorePiiEncoder(words));
  }
  return piiDetector;
}

// The image text reader holds the text detector model: also one per extension process, for the same reason.
let imageText: OcrImageText | undefined = undefined;

function sharedImageText(ctx: AccessibilityExtensionContext): ImageText {
  if (imageText === undefined) {
    imageText = new OcrImageText(ctx);
  }
  return imageText;
}

export function gatewayUrl(gateway: string): string {
  return gateway.trim() !== '' ? gateway.trim() : DEFAULT_GATEWAY;
}

export function compose(ctx: AccessibilityExtensionContext, gateway: string, user: BusUserChannel,
  words: CommonWords): AgentDeps {
  const cache = new ScreenCache();
  const deps: AgentDeps = {
    screen: new A11yScreenReader(ctx, cache, AGENT_BUNDLE),
    performer: new A11yActionPerformer(ctx, cache),
    apps: new LauncherAppCatalog(ctx, AGENT_BUNDLE),
    planner: new HttpPlanner(gatewayUrl(gateway)),
    user: user,
    clock: new SystemClock(),
    words: words,
    detector: sharedDetector(ctx, words),
    imageText: sharedImageText(ctx),
    secrets: new AssetOwnerSecrets(OWNER_SPACE),
  };
  return deps;
}
