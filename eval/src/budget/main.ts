// From eval/: PLANNER=script npx tsx src/budget/main.ts --budget-usd 0 --port 8121
import { parseOptions, runSweep, summary } from './run';

try {
  const options = parseOptions(process.argv.slice(2), process.env);
  console.log(`Planner=${options.planner}; hard budget=$${(options.budgetMicroUsd / 1e6).toFixed(2)}; port=${options.port}`);
  const records = await runSweep(options);
  console.log(summary(records));
  console.log(`Written to ${options.dataDir}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
