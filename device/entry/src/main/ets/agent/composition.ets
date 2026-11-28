import { AccessibilityExtensionContext } from '@kit.AccessibilityKit';
import { common } from '@kit.AbilityKit';
import {
  ActionPerformer, AgentDeps, AppCatalog, CommonWords, ImageText, PiiDetector, ScreenReader, UserChannel
} from 'blindfold_core';
import { AGENT_BUNDLE } from '../bus/Bus';
import { A11yActionPerformer } from './A11yActionPerformer';
import { A11yScreenReader } from './A11yScreenReader';
import { ForegroundSwitch } from './BusUserChannel';
import { Foreground } from './Foreground';
import { HttpPlanner } from './HttpPlanner';
import { LauncherAppCatalog } from './LauncherAppCatalog';
import { ScreenCache } from './ScreenCache';
import { SystemClock } from './SystemClock';
import { AssetOwnerSecrets, OWNER_SPACE } from '../vault/AssetOwnerSecrets';
import { AssetNameMemory, NAMES_SPACE } from '../vault/AssetNameMemory';
import { CorePiiEncoder } from '../ml/CorePiiEncoder';
import { MsLitePiiDetector } from '../ml/MsLitePiiDetector';
import { RawFileModelFiles } from '../ml/RawFileModelFiles';
import { windowsOf, WindowList } from '../vision/Covered';
import { OcrImageText } from '../vision/OcrImageText';

// The one place that picks the device adapters for core's ports.

// Reads and acts on other apps' screens, and lists and opens apps. One set per task (the reader and the performer
// share the screen that was read).
export interface ScreenAccess {
  screen: ScreenReader;
  performer: ActionPerformer;
  apps: AppCatalog;
}

// What differs between the runtimes that host the agent loop: the accessibility extension, and the UiTest runner
// started from a test HAP on phones where the extension cannot be switched on.
export interface Device {
  // The context the models and the screen capture load from (the entry module's resources).
  context(): common.Context;
  screenAccess(words: CommonWords): ScreenAccess;
  foreground(): ForegroundSwitch;
  // The windows over the app, so the picture reader leaves out what another window covers (the keyboard).
  windows(): WindowList;
}

export class A11yDevice implements Device {
  private ctx: AccessibilityExtensionContext;

  constructor(ctx: AccessibilityExtensionContext) {
    this.ctx = ctx;
  }

  context(): common.Context {
    return this.ctx;
  }

  screenAccess(words: CommonWords): ScreenAccess {
    const cache = new ScreenCache();
    const access: ScreenAccess = {
      screen: new A11yScreenReader(this.ctx, cache, AGENT_BUNDLE, words),
      performer: new A11yActionPerformer(this.ctx, cache),
      apps: new LauncherAppCatalog(this.ctx, AGENT_BUNDLE),
    };
    return access;
  }

  foreground(): ForegroundSwitch {
    return new Foreground(this.ctx, new LauncherAppCatalog(this.ctx, AGENT_BUNDLE), AGENT_BUNDLE);
  }

  windows(): WindowList {
    return windowsOf(this.ctx);
  }
}
export const DEFAULT_GATEWAY = 'http://10.0.2.2:8110';
// The PII model's folder in the HAP's resources/rawfile (filled by scripts/fetch-model.sh).
const MODEL_DIR = 'ml';

// One PII detector (one loaded model) per process, shared by every task: with a second model loaded
// the per-candidate time doubled on the emulator (9 -> 20 ms).
let piiDetector: MsLitePiiDetector | undefined = undefined;

function sharedDetector(ctx: common.Context, words: CommonWords): PiiDetector {
  if (piiDetector === undefined) {
    const files = new RawFileModelFiles(ctx.resourceManager, MODEL_DIR);
    piiDetector = new MsLitePiiDetector(files, new CorePiiEncoder(words));
  }
  return piiDetector;
}

// The image text reader holds the text detector model: also one per process, for the same reason.
let imageText: OcrImageText | undefined = undefined;

function sharedImageText(ctx: common.Context, windows: WindowList): ImageText {
  if (imageText === undefined) {
    imageText = new OcrImageText(ctx, windows);
  }
  return imageText;
}

export function gatewayUrl(gateway: string): string {
  return gateway.trim() !== '' ? gateway.trim() : DEFAULT_GATEWAY;
}

export function compose(device: Device, gateway: string, user: UserChannel, words: CommonWords): AgentDeps {
  const access = device.screenAccess(words);
  const deps: AgentDeps = {
    screen: access.screen,
    performer: access.performer,
    apps: access.apps,
    planner: new HttpPlanner(gatewayUrl(gateway)),
    user: user,
    clock: new SystemClock(),
    words: words,
    detector: sharedDetector(device.context(), words),
    imageText: sharedImageText(device.context(), device.windows()),
    secrets: new AssetOwnerSecrets(OWNER_SPACE),
    names: new AssetNameMemory(NAMES_SPACE),
  };
  return deps;
}
