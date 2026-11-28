import agentTest from './Agent.test';
import busAgentControlTest from './BusAgentControl.test';
import emptyFieldTest from './EmptyField.test';
import httpPlannerTest from './HttpPlanner.test';

export default function testsuite() {
  agentTest();
  httpPlannerTest();
  busAgentControlTest();
  emptyFieldTest();
}
