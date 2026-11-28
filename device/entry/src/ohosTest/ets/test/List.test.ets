import agentTest from './Agent.test';
import busAgentControlTest from './BusAgentControl.test';
import httpPlannerTest from './HttpPlanner.test';

export default function testsuite() {
  agentTest();
  httpPlannerTest();
  busAgentControlTest();
}
