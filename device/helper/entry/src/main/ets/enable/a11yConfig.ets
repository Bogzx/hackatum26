import { accessibility } from '@kit.AccessibilityKit';
import { A11yConfig, ExtensionInfo } from './enableAgent';
import { disableAbility, enableAbility, waitForEnabledListChange } from './sysConfig';

export class SystemA11yConfig implements A11yConfig {
  installed(): ExtensionInfo[] {
    return accessibility.getAccessibilityExtensionListSync('all', 'install').map(
      (info: accessibility.AccessibilityAbilityInfo) =>
        new ExtensionInfo(info.id, info.bundleName, info.capabilities.map((c: accessibility.Capability) => c as string))
    );
  }

  enabledIds(): string[] {
    return accessibility.getAccessibilityExtensionListSync('all', 'enable').map(
      (info: accessibility.AccessibilityAbilityInfo) => info.id
    );
  }

  disable(id: string): Promise<void> {
    return disableAbility(id);
  }

  enable(id: string, capabilities: string[]): Promise<void> {
    return enableAbility(id, capabilities);
  }

  waitForChange(timeoutMs: number): Promise<void> {
    return waitForEnabledListChange(timeoutMs);
  }
}
