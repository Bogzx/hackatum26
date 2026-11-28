// These read labels from the masked request through the gateway's existing selector planner.
// They validate the harness; their success rates do not estimate an LLM's robustness.
import { BANK, CHAT, SETTINGS } from '../../../core/test/support/world';
import type { ScriptLine } from '../../../gateway/src/adapters/scriptPlanner';
import type { EvalTask } from '../tasks';

export function taskScript(task: EvalTask): string {
  const actions: ScriptLine['action'][] = task.world === 'settings' ? [
    { type: 'open_app', app: SETTINGS },
    { type: 'tap', target: { text: 'Display & brightness' } },
    { type: 'tap', target: { text: 'Dark', role: 'Column' } },
    { type: 'done', summary: 'Dark mode selected' },
  ] : [
    { type: 'open_app', app: CHAT },
    { type: 'tap', target: { text: 'Landlord' } },
    // The script planner remembers previously seen screens for its capture selectors.
    { type: 'open_app', app: BANK },
    { type: 'tap', target: { text: 'New transfer' } },
    { type: 'type', target: { hint: 'Recipient name' }, text: { capture: 'transfer <AMOUNT_[0-9]+> to (.+?), IBAN' } },
    { type: 'type', target: { hint: 'IBAN' }, text: { capture: 'IBAN (<IBAN_[0-9]+>)' } },
    { type: 'type', target: { hint: 'Amount' }, text: { capture: 'transfer (<AMOUNT_[0-9]+>)' } },
    { type: 'tap', target: { text: 'Review' } },
    { type: 'done', summary: 'Stopped at review' },
  ];
  return actions.map((action) => JSON.stringify({ action })).join('\n') + '\n';
}
