// Prints, per fixture screen, how much text the planner can still read after masking (Markdown table).
// Run: cd core && npm run eval:utility
import { maskUtility, UtilityRow } from '../src/eval/utility';
import { defaultWords, maskScreen } from '../src/masker';
import { Vault } from '../src/vault';
import { FIXTURE_SCREENS } from '../test/support/screens';

declare const console: { log(line: string): void };

const vault = new Vault();
const rows: [string, UtilityRow][] = FIXTURE_SCREENS.map(([name, loaded]) => [
  name,
  maskUtility(loaded.screen, maskScreen(loaded.screen, vault, defaultWords())),
]);
const pct = (a: number, b: number) => (b === 0 ? '-' : Math.round((100 * a) / b) + '%');
console.log('| Screen | Text nodes | Readable | Partly masked | Handles only | Actionable named |');
console.log('|---|---|---|---|---|---|');
for (const [name, r] of rows) {
  console.log(
    `| ${name} | ${r.textNodes} | ${r.readable} (${pct(r.readable, r.textNodes)}) | ${r.partial} | ${r.handlesOnly} | ${r.actionableNamed}/${r.actionable} |`,
  );
}
