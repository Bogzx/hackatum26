import putBackTest from './PutBack.test';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import agentTest from './Agent.test';
import agentRunnerTest from './AgentRunner.test';
import appCatalogTest from './AppCatalog.test';
import busAgentControlTest from './BusAgentControl.test';
import cropTest from './Crop.test';
import detailsTest from './Details.test';
import emptyFieldTest from './EmptyField.test';
import houseTest from './House.test';
import httpPlannerTest from './HttpPlanner.test';
import launchDialogTest from './LaunchDialog.test';
import keyHintTest from './KeyHint.test';
import launcherTapTest from './LauncherTap.test';
import nameMemoryTest from './NameMemory.test';
import ownerSecretsTest from './OwnerSecrets.test';
import ownerSecretsSeedTest from './OwnerSecretsSeed.test';
import pictureTextTest from './PictureText.test';
import piiDetectorTest from './PiiDetector.test';
import piiEncodeGoldenTest from './PiiEncodeGolden.test';
import readBackTest from './ReadBack.test';
import readCacheTest from './ReadCache.test';
import runnerGatewayTest from './RunnerGateway.test';
import screenGenerationTest from './ScreenGeneration.test';
import textDetectorTest from './TextDetector.test';
import textRecognizerTest from './TextRecognizer.test';
import ocrCoveredTest from './OcrCovered.test';
import uiTestWindowsTest from './UiTestWindows.test';
import scrollEffectTest from './ScrollEffect.test';
import settledReadTest from './SettledRead.test';
import touchGuardTest from './TouchGuard.test';
import uiTestAppsTest from './UiTestApps.test';
import userChannelForegroundTest from './UserChannelForeground.test';
import wantCommandTest from './WantCommand.test';
import webViewHintTest from './WebViewHint.test';
import uiTestScreenTest from './UiTestScreen.test';
import uiTestPerformTest from './UiTestPerform.test';
import uiTestLookupTest from './UiTestLookup.test';
import uiTestPickersTest from './UiTestPickers.test';

export default function testsuite() {
  agentTest();
  // Not a test: the UiTest runner (scripts/phone-runner.sh), which serves until stopped.
  const runner = abilityDelegatorRegistry.getArguments().parameters['-s agent_runner'];
  if (runner === 'dump' || runner === 'lookup') {
    const gateway = abilityDelegatorRegistry.getArguments().parameters['-s runner_gateway'];
    agentRunnerTest(runner, typeof gateway === 'string' ? gateway : '');
  }
  appCatalogTest();
  httpPlannerTest();
  busAgentControlTest();
  launchDialogTest();
  putBackTest();
  readBackTest();
  screenGenerationTest();
  emptyFieldTest();
  houseTest();
  scrollEffectTest();
  settledReadTest();
  userChannelForegroundTest();
  touchGuardTest();
  uiTestAppsTest();
  cropTest();
  detailsTest();
  launcherTapTest();
  ownerSecretsTest();
  nameMemoryTest();
  pictureTextTest();
  const seed = abilityDelegatorRegistry.getArguments().parameters['-s vault_seed'];
  if (seed !== undefined) {
    ownerSecretsSeedTest(seed);
  }
  wantCommandTest();
  textDetectorTest();
  textRecognizerTest();
  ocrCoveredTest();
  uiTestWindowsTest();
  readCacheTest();
  runnerGatewayTest();
  piiDetectorTest();
  piiEncodeGoldenTest();
  webViewHintTest();
  keyHintTest();
  uiTestScreenTest();
  uiTestPerformTest();
  uiTestLookupTest();
  uiTestPickersTest();
}
