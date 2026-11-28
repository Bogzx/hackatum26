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

// Enabled ids appear in enabledIds() after `listDelay` calls of waitForChange (0 = at once).
class FakeConfig implements A11yConfig {
  exts: ExtensionInfo[] = [];
  enabled: string[] = [];
  enableError: number = 0;
  listDelay: number = 0;
  enableCalls: string[] = [];
  private pending: string[] = [];
  private waits: number = 0;

  installed(): ExtensionInfo[] {
    return this.exts;
  }

  enabledIds(): string[] {
    return this.enabled;
  }

  enable(id: string, capabilities: string[]): Promise<void> {
    this.enableCalls.push(id);
    if (this.enableError !== 0) {
      return Promise.reject(new CodedError(this.enableError));
    }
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
      expect(config.enableCalls.length).assertEqual(0);
    });

    it('onlyTheAgentBundleIsEnabled', 0, async () => {
      const config = new FakeConfig();
      config.exts = [ext(OTHER_EXT), ext(AGENT_EXT)];
      const report: EnableReport = await enableAgent(config);
      expect(report.kind).assertEqual(ReportKind.Enabled);
      expect(config.enableCalls.join(',')).assertEqual(AGENT_EXT);
    });

    it('rerunWhenAlreadyEnabledReportsEnabled', 0, async () => {
      const config = new FakeConfig();
      config.exts = [ext(AGENT_EXT)];
      config.enabled = [AGENT_EXT];
      config.enableError = 9300002;
      const report: EnableReport = await enableAgent(config);
      expect(report.kind).assertEqual(ReportKind.Enabled);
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
