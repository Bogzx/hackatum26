import agentTest from './Agent.test';
import busAgentControlTest from './BusAgentControl.test';
import emptyFieldTest from './EmptyField.test';
import httpPlannerTest from './HttpPlanner.test';
import screenGenerationTest from './ScreenGeneration.test';

export default function testsuite() {
  agentTest();
  httpPlannerTest();
  busAgentControlTest();
  screenGenerationTest();
  emptyFieldTest();
}
