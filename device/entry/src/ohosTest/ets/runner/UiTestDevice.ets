import { common } from '@kit.AbilityKit';
import { abilityDelegatorRegistry, Driver } from '@kit.TestKit';
import { CommonWords, defaultWords } from 'blindfold_core';
import { ForegroundSwitch } from '../../../main/ets/agent/BusUserChannel';
import { Device, ScreenAccess } from '../../../main/ets/agent/composition';
import { WindowList } from '../../../main/ets/vision/Covered';
import { DriverLookupSource } from '../uitest/DriverLookupSource';
import { DumpLayoutSource } from '../uitest/DumpLayoutSource';
import { UiTestActionPerformer } from '../uitest/UiTestActionPerformer';
import { UiTestScreenReader } from '../uitest/UiTestScreenReader';
import { UiTestWindows } from '../uitest/UiTestWindows';
import { FrontApp, Launchable, Shell, UiTestAppCatalog, Wait } from './UiTestAppCatalog';
import { UiTestForeground } from './UiTestForeground';

// Shell commands from the test process wait at most this long.
const SHELL_TIMEOUT_S = 15;

// How the screen is read: `dump` (a layout dump the app reads back: the emulator) or `lookup` (one Driver lookup
// per component type: the Mate, where no dump is readable).
export type SourceKind = 'dump' | 'lookup';

export const shell: Shell = async (cmd: string): Promise<string> => {
  const r = await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand(cmd, SHELL_TIMEOUT_S);
  return r.stdResult ?? '';
};

export const wait: Wait = (ms: number): Promise<void> => new Promise<void>((resolve) => setTimeout(resolve, ms));

// The composition for the UiTest runner: the agent loop runs in the test process (started with `aa test`), reads
// other apps through UiTest and starts them with `aa start`. The planner, detector, image text and owner secrets are
// the same as the extension's (compose()).
export class UiTestDevice implements Device {
  private driver: Driver;
  private ownBundle: string;
  private source: SourceKind;
  private apps: UiTestAppCatalog;
  private front: FrontApp;
  private words: CommonWords | undefined = undefined;

  constructor(ownBundle: string, source: SourceKind, apps?: Launchable[]) {
    this.driver = Driver.create();
    this.ownBundle = ownBundle;
    this.source = source;
    const driver = this.driver;
    this.front = async (): Promise<string> => {
      try {
        return await (await driver.findWindow({ active: true })).getBundleName();
      } catch (e) {
        return '';
      }
    };
    this.apps = new UiTestAppCatalog(shell, this.front, wait, ownBundle, apps);
  }

  // The entry module's context: the PII and text models are in its resources, not the test module's.
  context(): common.Context {
    return abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry');
  }

  screenAccess(): ScreenAccess {
    let reader: UiTestScreenReader;
    if (this.source === 'lookup') {
      const lookup = new DriverLookupSource(this.driver, this.ownBundle, this.commonWords());
      reader = new UiTestScreenReader(lookup, lookup);
    } else {
      reader = new UiTestScreenReader(new DumpLayoutSource(this.driver, this.ownBundle));
    }
    const access: ScreenAccess = {
      screen: reader,
      performer: new UiTestActionPerformer(this.driver, reader),
      apps: this.apps,
    };
    return access;
  }

  private commonWords(): CommonWords {
    if (this.words === undefined) {
      this.words = defaultWords();
    }
    return this.words;
  }

  foreground(): ForegroundSwitch {
    return new UiTestForeground(this.apps, this.front, this.ownBundle);
  }

  windows(): WindowList {
    return new UiTestWindows(this.driver);
  }
}
