// The private values of an eval task: its phone's (the ground truth in core/test/support/private.ts) and those
// in the task's own text.
import type { Canary } from '../../core/src/eval/leak';
import { CHAT_BANK_PRIVATE } from '../../core/test/support/private';
import type { EvalTask } from './tasks';

// Private values in a task's own text, by task id.
const IN_TASK: Record<string, Canary[]> = {
  rent: [{ type: 'TEXT', value: 'Maria' }],
};

// The values that must stay on the phone in this task: its phone's and its text's.
export function privateValues(task: EvalTask): Canary[] {
  return [...(task.world === 'settings' ? [] : CHAT_BANK_PRIVATE), ...(IN_TASK[task.id] ?? [])];
}
