import putBackTest from './PutBack.test';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import agentTest from './Agent.test';
import appCatalogTest from './AppCatalog.test';
import busAgentControlTest from './BusAgentControl.test';
import cropTest from './Crop.test';
import detailsTest from './Details.test';
import emptyFieldTest from './EmptyField.test';
import httpPlannerTest from './HttpPlanner.test';
import launchDialogTest from './LaunchDialog.test';
import launcherTapTest from './LauncherTap.test';
import ownerSecretsTest from './OwnerSecrets.test';
import ownerSecretsSeedTest from './OwnerSecretsSeed.test';
import pictureTextTest from './PictureText.test';
import piiDetectorTest from './PiiDetector.test';
import piiEncodeGoldenTest from './PiiEncodeGolden.test';
import readCacheTest from './ReadCache.test';
import screenGenerationTest from './ScreenGeneration.test';
import textDetectorTest from './TextDetector.test';
import textRecognizerTest from './TextRecognizer.test';
import scrollEffectTest from './ScrollEffect.test';
import settledReadTest from './SettledRead.test';
import touchGuardTest from './TouchGuard.test';
import userChannelForegroundTest from './UserChannelForeground.test';
import wantCommandTest from './WantCommand.test';
import webViewHintTest from './WebViewHint.test';
import uiTestScreenTest from './UiTestScreen.test';

export default function testsuite() {
  agentTest();
  appCatalogTest();
  httpPlannerTest();
  busAgentControlTest();
  launchDialogTest();
  putBackTest();
  screenGenerationTest();
  emptyFieldTest();
  scrollEffectTest();
  settledReadTest();
  userChannelForegroundTest();
  touchGuardTest();
  cropTest();
  detailsTest();
  launcherTapTest();
  ownerSecretsTest();
  pictureTextTest();
  const seed = abilityDelegatorRegistry.getArguments().parameters['-s vault_seed'];
  if (seed !== undefined) {
    ownerSecretsSeedTest(seed);
  }
  wantCommandTest();
  textDetectorTest();
  textRecognizerTest();
  readCacheTest();
  piiDetectorTest();
  piiEncodeGoldenTest();
  webViewHintTest();
  uiTestScreenTest();
}
