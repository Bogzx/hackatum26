// accessibility.config is a system API: the public SDK has no declarations for it, so it is reached with
// requireNapi from a .ts file. It works only for a system_basic app: enableAbility and disableAbility need
// WRITE_ACCESSIBILITY_CONFIG, on/off need READ_ACCESSIBILITY_CONFIG (201 without it).
declare function requireNapi(name: string): any;

const LIST_CHANGE = 'enabledAccessibilityExtensionListChange';

export function enableAbility(id: string, capabilities: string[]): Promise<void> {
  const config = requireNapi('accessibility.config');
  return config.enableAbility(id, capabilities);
}

export function disableAbility(id: string): Promise<void> {
  const config = requireNapi('accessibility.config');
  return config.disableAbility(id);
}

// Resolves at the next change of the system's enabled-extension list, or after timeoutMs, whichever is first.
// The caller re-reads the list either way, so a change that happened before the subscription is not lost.
export function waitForEnabledListChange(timeoutMs: number): Promise<void> {
  const config = requireNapi('accessibility.config');
  return new Promise<void>((resolve, reject) => {
    let done = false;
    let timer = -1;
    const finish = (): void => {
      if (done) {
        return;
      }
      done = true;
      clearTimeout(timer);
      config.off(LIST_CHANGE, finish);
      resolve();
    };
    try {
      config.on(LIST_CHANGE, finish);
    } catch (e) {
      reject(e);
      return;
    }
    timer = setTimeout(finish, timeoutMs);
  });
}
