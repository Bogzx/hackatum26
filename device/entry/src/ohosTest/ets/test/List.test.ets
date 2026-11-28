import { abilityDelegatorRegistry } from '@kit.TestKit';
import agentTest from './Agent.test';
import busAgentControlTest from './BusAgentControl.test';
import cropTest from './Crop.test';
import emptyFieldTest from './EmptyField.test';
import httpPlannerTest from './HttpPlanner.test';
import launcherTapTest from './LauncherTap.test';
import ownerSecretsTest from './OwnerSecrets.test';
import ownerSecretsSeedTest from './OwnerSecretsSeed.test';
import piiDetectorTest from './PiiDetector.test';
import screenGenerationTest from './ScreenGeneration.test';
import settledReadTest from './SettledRead.test';
import touchGuardTest from './TouchGuard.test';
import userChannelForegroundTest from './UserChannelForeground.test';
import wantCommandTest from './WantCommand.test';

export default function testsuite() {
  agentTest();
  httpPlannerTest();
  busAgentControlTest();
  screenGenerationTest();
  emptyFieldTest();
  settledReadTest();
  userChannelForegroundTest();
  touchGuardTest();
  cropTest();
  launcherTapTest();
  ownerSecretsTest();
  const seed = abilityDelegatorRegistry.getArguments().parameters['-s vault_seed'];
  if (seed !== undefined) {
    ownerSecretsSeedTest(seed);
  }
  wantCommandTest();
  piiDetectorTest();
}
