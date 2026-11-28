import agentTest from './Agent.test';
import httpPlannerTest from './HttpPlanner.test';

export default function testsuite() {
  agentTest();
  httpPlannerTest();
}
