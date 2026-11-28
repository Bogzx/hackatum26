import { describe, expect, it } from '@ohos/hypium';
import {
  A11yConfig,
  AGENT_BUNDLE,
  CODE_NOT_CONFIRMED,
  enableAgent,
  EnableReport,
  ExtensionInfo,
  ReportKind
} from '../../../main/ets/enable/enableAgent';

const AGENT_EXT: string = AGENT_BUNDLE + '/AgentA11y';
const OTHER_EXT: string = 'org.example.reader/ReaderA11y';

class CodedError extends Error {
  code: number;

  constructor(code: number) {
    super('error ' + code);
    this.code = code;
  }
}

const ALREADY_ENABLED: number = 9300002;

// Behaves like accessibility.config: enabling a listed extension answers ALREADY_ENABLED and changes nothing.
// Enabled ids appear in enabledIds() after `listDelay` calls of waitForChange (0 = at once).
class FakeConfig implements A11yConfig {
  exts: ExtensionInfo[] = [];
  enabled: string[] = [];
  granted: Map<string, string[]> = new Map<string, string[]>();
  enableError: number = 0;
  disableError: number = 0;
  listDelay: number = 0;
  calls: string[] = [];
  private pending: string[] = [];
  private waits: number = 0;

  installed(): ExtensionInfo[] {
    return this.exts;
  }

  enabledIds(): string[] {
    return this.enabled;
  }

  disable(id: string): Promise<void> {
    this.calls.push('disable ' + id);
    if (this.disableError !== 0) {
      return Promise.reject(new CodedError(this.disableError));
    }
    this.enabled = this.enabled.filter((e: string) => e !== id);
    this.granted.delete(id);
    return Promise.resolve();
  }

  enable(id: string, capabilities: string[]): Promise<void> {
    this.calls.push('enable ' + id);
    if (this.enableError !== 0) {
      return Promise.reject(new CodedError(this.enableError));
    }
    if (this.enabled.indexOf(id) >= 0) {
      return Promise.reject(new CodedError(ALREADY_ENABLED));
    }
    this.granted.set(id, capabilities);
    if (this.listDelay === 0) {
      this.enabled.push(id);
    } else {
      this.pending.push(id);
    }
    return Promise.resolve();
  }

  waitForChange(timeoutMs: number): Promise<void> {
    this.waits++;
    if (this.waits >= this.listDelay) {
      this.pending.forEach((id: string) => this.enabled.push(id));
      this.pending = [];
    }
    return Promise.resolve();
  }

  grantedTo(id: string): string {
    return (this.granted.get(id) ?? []).join(',');
  }
}

function ext(id: string): ExtensionInfo {
  return new ExtensionInfo(id, id.split('/')[0], ['retrieve', 'gesture']);
}

export default function enableAgentTest() {
  describe('EnableAgent', () => {
    it('agentMissingIsReportedNotInstalled', 0, async () => {
      const config = new FakeConfig();
      config.exts = [ext(OTHER_EXT)];
      const report: EnableReport = await enableAgent(config);
      expect(report.kind).assertEqual(ReportKind.NotInstalled);
      expect(config.calls.length).assertEqual(0);
    });

    it('onlyTheAgentBundleIsEnabled', 0, async () => {
      const config = new FakeConfig();
      config.exts = [ext(OTHER_EXT), ext(AGENT_EXT)];
      const report: EnableReport = await enableAgent(config);
      expect(report.kind).assertEqual(ReportKind.Enabled);
      expect(config.calls.join(',')).assertEqual('enable ' + AGENT_EXT);
    });

    it('rerunWhenAlreadyEnabledReportsEnabled', 0, async () => {
      const config = new FakeConfig();
      config.exts = [ext(AGENT_EXT)];
      config.enabled = [AGENT_EXT];
      config.granted.set(AGENT_EXT, ['retrieve', 'gesture']);
      const report: EnableReport = await enableAgent(config);
      expect(report.kind).assertEqual(ReportKind.Enabled);
      expect(config.grantedTo(AGENT_EXT)).assertEqual('retrieve,gesture');
    });

    it('agentLeftOnWithoutCapabilitiesAfterReinstallGetsThemBack', 0, async () => {
      const config = new FakeConfig();
      config.exts = [ext(AGENT_EXT)];
      config.enabled = [AGENT_EXT];
      config.granted.set(AGENT_EXT, []);
      const report: EnableReport = await enableAgent(config);
      expect(report.kind).assertEqual(ReportKind.Enabled);
      expect(config.grantedTo(AGENT_EXT)).assertEqual('retrieve,gesture');
    });

    it('disableRefusalIsReportedWithItsCode', 0, async () => {
      const config = new FakeConfig();
      config.exts = [ext(AGENT_EXT)];
      config.enabled = [AGENT_EXT];
      config.disableError = 201;
      const report: EnableReport = await enableAgent(config);
      expect(report.kind).assertEqual(ReportKind.Failed);
      expect(report.code).assertEqual(201);
    });

    it('systemRefusalIsReportedWithItsCode', 0, async () => {
      const config = new FakeConfig();
      config.exts = [ext(AGENT_EXT)];
      config.enableError = 202;
      const report: EnableReport = await enableAgent(config);
      expect(report.kind).assertEqual(ReportKind.Failed);
      expect(report.code).assertEqual(202);
    });

    it('enabledListThatUpdatesLateCountsAsEnabled', 0, async () => {
      const config = new FakeConfig();
      config.exts = [ext(AGENT_EXT)];
      config.listDelay = 2;
      const report: EnableReport = await enableAgent(config);
      expect(report.kind).assertEqual(ReportKind.Enabled);
    });

    it('extensionNeverListedIsReportedNotConfirmed', 0, async () => {
      const config = new FakeConfig();
      config.exts = [ext(AGENT_EXT)];
      config.listDelay = 99;
      const report: EnableReport = await enableAgent(config);
      expect(report.kind).assertEqual(ReportKind.Failed);
      expect(report.code).assertEqual(CODE_NOT_CONFIRMED);
    });
  });
}
