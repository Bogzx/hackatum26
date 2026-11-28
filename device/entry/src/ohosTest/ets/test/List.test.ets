import agentTest from './Agent.test';
import appCatalogTest from './AppCatalog.test';
import busAgentControlTest from './BusAgentControl.test';
import cropTest from './Crop.test';
import emptyFieldTest from './EmptyField.test';
import httpPlannerTest from './HttpPlanner.test';
import launcherTapTest from './LauncherTap.test';
import ownerSecretsTest from './OwnerSecrets.test';
import piiDetectorTest from './PiiDetector.test';
import screenGenerationTest from './ScreenGeneration.test';
import textDetectorTest from './TextDetector.test';
import textRecognizerTest from './TextRecognizer.test';
import scrollEffectTest from './ScrollEffect.test';
import settledReadTest from './SettledRead.test';
import touchGuardTest from './TouchGuard.test';
import userChannelForegroundTest from './UserChannelForeground.test';
import wantCommandTest from './WantCommand.test';

export default function testsuite() {
  agentTest();
  appCatalogTest();
  httpPlannerTest();
  busAgentControlTest();
  screenGenerationTest();
  emptyFieldTest();
  scrollEffectTest();
  settledReadTest();
  userChannelForegroundTest();
  touchGuardTest();
  cropTest();
  launcherTapTest();
  ownerSecretsTest();
  wantCommandTest();
  textDetectorTest();
  textRecognizerTest();
  piiDetectorTest();
}
