import { BusinessError } from '@kit.BasicServicesKit';

// The only bundle this helper turns on. It is fixed so that no other app can use the helper to enable its own
// accessibility service.
export const AGENT_BUNDLE: string = 'org.blindfold.agent';

export class ExtensionInfo {
  id: string;
  bundleName: string;
  capabilities: string[];

  constructor(id: string, bundleName: string, capabilities: string[]) {
    this.id = id;
    this.bundleName = bundleName;
    this.capabilities = capabilities;
  }
}

// What the helper needs from the system; the real one is in a11yConfig.ets, a fake in the tests.
export interface A11yConfig {
  installed(): ExtensionInfo[];
  enabledIds(): string[];
  disable(id: string): Promise<void>;
  enable(id: string, capabilities: string[]): Promise<void>;
  // Resolves when the enabled list changes or after timeoutMs.
  waitForChange(timeoutMs: number): Promise<void>;
}

// The system adds an extension to the enabled list a few hundred ms after enableAbility resolves (measured
// 570 ms on the emulator), so the check waits for the list to change, up to MAX_WAITS * WAIT_MS.
const WAIT_MS: number = 2000;
const MAX_WAITS: number = 3;

export enum ReportKind {
  Running = 'running',
  Enabled = 'enabled',
  NotInstalled = 'not_installed',
  Failed = 'failed'
}

export class EnableReport {
  kind: ReportKind;
  ids: string[];
  code: number;
  message: string;

  constructor(kind: ReportKind, ids: string[], code: number, message: string) {
    this.kind = kind;
    this.ids = ids;
    this.code = code;
    this.message = message;
  }

  static running(): EnableReport {
    return new EnableReport(ReportKind.Running, [], 0, '');
  }
}

// Not in the enabled list after enableAbility resolved.
export const CODE_NOT_CONFIRMED: number = -1;

function errorCode(e: Object): number {
  const code = (e as BusinessError).code;
  return typeof code === 'number' ? code : CODE_NOT_CONFIRMED;
}

function errorMessage(e: Object): string {
  const message = (e as BusinessError).message;
  return typeof message === 'string' ? message : '';
}

function missingIds(config: A11yConfig, ids: string[]): string[] {
  const enabled: string[] = config.enabledIds();
  return ids.filter((id: string) => enabled.indexOf(id) < 0);
}

// Enables every accessibility extension of AGENT_BUNDLE with the capabilities it declares, then checks the
// system's enabled list. An extension that is already on is turned off first: after an agent reinstall the system
// can keep it connected with no capabilities, and enableAbility then only answers "already enabled". Safe to run
// again.
export async function enableAgent(config: A11yConfig): Promise<EnableReport> {
  let installed: ExtensionInfo[] = [];
  try {
    installed = config.installed().filter((info: ExtensionInfo) => info.bundleName === AGENT_BUNDLE);
  } catch (e) {
    return new EnableReport(ReportKind.Failed, [], errorCode(e as Object), errorMessage(e as Object));
  }
  if (installed.length === 0) {
    return new EnableReport(ReportKind.NotInstalled, [], 0, '');
  }
  const ids: string[] = installed.map((info: ExtensionInfo) => info.id);
  for (const info of installed) {
    try {
      if (config.enabledIds().indexOf(info.id) >= 0) {
        await config.disable(info.id);
      }
      await config.enable(info.id, info.capabilities);
    } catch (e) {
      return new EnableReport(ReportKind.Failed, [info.id], errorCode(e as Object), errorMessage(e as Object));
    }
  }
  let missing: string[] = [];
  try {
    missing = missingIds(config, ids);
    for (let waits = 0; missing.length > 0 && waits < MAX_WAITS; waits++) {
      await config.waitForChange(WAIT_MS);
      missing = missingIds(config, ids);
    }
  } catch (e) {
    return new EnableReport(ReportKind.Failed, ids, errorCode(e as Object), errorMessage(e as Object));
  }
  if (missing.length > 0) {
    return new EnableReport(ReportKind.Failed, missing, CODE_NOT_CONFIRMED, 'not in the enabled list');
  }
  return new EnableReport(ReportKind.Enabled, ids, 0, '');
}
