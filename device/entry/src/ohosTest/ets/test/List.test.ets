import agentTest from './Agent.test';
import busAgentControlTest from './BusAgentControl.test';
import httpPlannerTest from './HttpPlanner.test';
import screenGenerationTest from './ScreenGeneration.test';

export default function testsuite() {
  agentTest();
  httpPlannerTest();
  busAgentControlTest();
  screenGenerationTest();
}
