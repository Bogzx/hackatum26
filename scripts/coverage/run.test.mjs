// Checks the parts of the coverage driver that decide pass, fail and where a task failed, on real formats: session
// files the gateway recorded during coverage runs on the emulator (testdata/*-run.jsonl), the e2e driver's raw and
// masked golden-path recordings, and the node list the driver reads from `oniro-app dump layout` after a task.
//   node --test scripts/coverage/*.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { missingTexts, privateCounts, selectTasks, stepsOf } from './run.mjs';

const data = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const records = (path) => data(path).trim().split('\n').map((line) => JSON.parse(line));
const TASKS = JSON.parse(data('./tasks.json'));

test('a step the phone refused is reported as where the task failed, with the screen the model saw', () => {
  const { failure } = stepsOf(records('./testdata/refused-run.jsonl'), 'planner_error');
  assert.equal(failure.step, 4);
  assert.match(failure.what, /^type refused: denied/);
  assert.ok(failure.screen.some((line) => line.startsWith('39 TextArea')), failure.screen.join('\n'));
});

test('a run whose steps all worked and that ended done has no failure', () => {
  const { steps, failure } = stepsOf(records('./testdata/done-run.jsonl'), 'done');
  assert.equal(failure, undefined);
  assert.equal(steps.at(-1).action.type, 'done');
});

test('a run whose steps all worked but that did not end done fails at its last step', () => {
  const { steps, failure } = stepsOf(records('./testdata/done-run.jsonl'), 'quiet');
  assert.equal(failure.step, steps.at(-1).step);
  assert.equal(failure.what, 'task ended quiet');
});

test('private values are found in a raw recording and not in a masked one', () => {
  const values = ['Maria Nowak', 'DE89 3704 0044 0532 0130 00'];
  const raw = privateCounts(data('../e2e/testdata/raw-run.jsonl'), values);
  const masked = privateCounts(data('../e2e/testdata/masked-run.jsonl'), values);
  assert.ok(raw['Maria Nowak'] > 0 && raw['DE89 3704 0044 0532 0130 00'] > 0, JSON.stringify(raw));
  assert.deepEqual(masked, { 'Maria Nowak': 0, 'DE89 3704 0044 0532 0130 00': 0 });
});

test('a phone number the app reformatted still counts as reaching the gateway', () => {
  // Contacts shows the typed +49 151 2345 6789 as +49 1512 3456789.
  assert.equal(privateCounts(data('./testdata/contacts-detail-nodes.json'), ['3456789'])['3456789'], 1);
});

test('the saved contact page shows the expected texts and a wrong name is reported missing', () => {
  const nodes = JSON.parse(data('./testdata/contacts-detail-nodes.json'));
  assert.deepEqual(missingTexts(nodes, ['Ana Kovač', '3456789']), []);
  assert.deepEqual(missingTexts(nodes, ['Maria Nowak']), ['Maria Nowak']);
});

test('an unknown task id is refused instead of running nothing', () => {
  assert.throws(() => selectTasks(TASKS, ['contacts-add', 'no-such-task']), /no-such-task/);
  assert.equal(selectTasks(TASKS, []).length, TASKS.length);
});

test('every task has a plan file and an app screen to check afterwards', () => {
  for (const task of TASKS) {
    assert.ok(existsSync(new URL(`./plans/${task.plan}`, import.meta.url)), `${task.id}: no plan ${task.plan}`);
    assert.ok(task.apps.includes(task.expect.bundle), `${task.id}: expect.bundle is not one of its apps`);
    assert.ok(task.expect.texts.length > 0, `${task.id}: nothing to check`);
  }
});
