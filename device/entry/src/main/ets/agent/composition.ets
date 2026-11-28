import { AccessibilityExtensionContext } from '@kit.AccessibilityKit';
import { AgentDeps, CommonWords, NoImageText, NoPiiDetector } from 'blindfold_core';
import { AGENT_BUNDLE } from '../bus/Bus';
import { A11yActionPerformer } from './A11yActionPerformer';
import { A11yScreenReader } from './A11yScreenReader';
import { BusUserChannel } from './BusUserChannel';
import { HttpPlanner } from './HttpPlanner';
import { LauncherAppCatalog } from './LauncherAppCatalog';
import { ScreenCache } from './ScreenCache';
import { SystemClock } from './SystemClock';
import { AssetOwnerSecrets, OWNER_SPACE } from '../vault/AssetOwnerSecrets';

// The one place that picks the device adapters for core's ports.
export const DEFAULT_GATEWAY = 'http://10.0.2.2:8110';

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
    detector: new NoPiiDetector(),
    imageText: new NoImageText(),
    secrets: new AssetOwnerSecrets(OWNER_SPACE),
  };
  return deps;
}
