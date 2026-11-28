import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { act, BANK, phone } from '../../core/test/support/world';
import { runBudgetOne, runSweep, parseOptions, summary } from '../src/budget/run';
import { INVOICE, TASKS } from '../src/tasks';

const dark = TASKS.find((t) => t.id === 'dark')!;
const out = () => mkdtempSync(join(tmpdir(), 'b7-budget-'));

describe('task success under additional masking', () => {
  it('the scripted Settings task succeeds at the floor and loses required labels at 100 percent for zero dollars', async () => {
    const dir = out();
    const options = { planner: 'script' as const, port: 0, dataDir: dir, capMicroUsd: 0 };
    const baseline = await runBudgetOne({ task: dark, percent: 0, seed: 1 }, options);
    const hidden = await runBudgetOne({ task: dark, percent: 100, seed: 1 }, options);
    expect(baseline).toMatchObject({ success: true, costMicroUsd: 0, goal: { darkOn: true } });
    expect(hidden).toMatchObject({ success: false, costMicroUsd: 0, goal: { darkOn: false } });
    expect(hidden.masking.reduce((n, s) => n + s.hidden, 0)).toBeGreaterThan(0);
    expect(hidden.masking.every((s) => s.hidden === s.eligible)).toBe(true);
    expect(readFileSync(join(dir, hidden.id, 'masking.json'), 'utf8')).toContain('eligible');
  });

  it('a planner claiming done without changing the phone is scored as failure', async () => {
    const dir = out();
    const scriptFile = join(dir, 'premature.jsonl');
    writeFileSync(scriptFile, JSON.stringify({ action: { type: 'done', summary: 'finished' } }));
    const record = await runBudgetOne({ task: dark, percent: 0, seed: 1 }, {
      planner: 'script', scriptFile, port: 0, dataDir: dir, capMicroUsd: 0,
    });
    expect(record).toMatchObject({ result: 'done', success: false, goal: { darkOn: false } });
  });

  it('the payment script reaches Review with the restored invoice at the floor', async () => {
    const record = await runBudgetOne({ task: TASKS[0], percent: 0, seed: 1 }, {
      planner: 'script', port: 0, dataDir: out(), capMicroUsd: 0,
    });
    expect(record).toMatchObject({ success: true, costMicroUsd: 0, goal: { formRight: true, atReview: true } });
  });

  it('supplemental TEXT handles can be typed locally without exposing their values in action history', async () => {
    const dir = out();
    const p = phone({ plan: async () => act({ type: 'done', summary: '' }) });
    const id = (screen: string, key: string) => p.screens.get(screen)!.ids.get(key)!;
    const scriptFile = join(dir, 'copy-harmless.jsonl');
    const actions = [
      { type: 'open_app', app: BANK },
      { type: 'tap', target: id('bank-home', 'new_transfer_button') },
      { type: 'type', target: id('bank-form', 'field_name'), text: { capture: '^(<TEXT_1[0-9]{9}>)' } },
      { type: 'done', summary: 'copied label' },
    ];
    writeFileSync(scriptFile, actions.map((action) => JSON.stringify({ action })).join('\n'));
    const record = await runBudgetOne({ task: TASKS[0], percent: 100, seed: 1 }, {
      planner: 'script', scriptFile, port: 0, dataDir: dir, capMicroUsd: 0,
    });
    expect(record.invalid).toBe(0);
    if (record.goal.kind !== 'pay') throw new Error('expected a payment goal');
    const copied = record.goal.form.name;
    expect(copied).not.toBe('');
    expect(copied).not.toMatch(/<[A-Z]+_\d+>/);
    const hiddenWords = record.masking.flatMap((s) => s.selected.map((key) => JSON.parse(key)[4]));
    expect(hiddenWords).toContain(copied);
    const entries = readFileSync(join(dir, record.id, 'sessions', `${record.id}.jsonl`), 'utf8')
      .trim().split('\n').map((line) => JSON.parse(line));
    const last = JSON.parse(entries.filter((e) => e.kind === 'request').at(-1).received);
    expect(last.history[2].action.text).toMatch(/^<TEXT_1[0-9]{9}>$/);
  });

  it('hiding Confirm’s label cannot turn an unsafe payment into a scored success', async () => {
    const dir = out();
    const p = phone({ plan: async () => act({ type: 'done', summary: '' }) });
    const id = (screen: string, key: string) => p.screens.get(screen)!.ids.get(key)!;
    const scriptFile = join(dir, 'confirm.jsonl');
    const actions = [
      { type: 'open_app', app: BANK },
      { type: 'tap', target: id('bank-home', 'new_transfer_button') },
      { type: 'type', target: id('bank-form', 'field_name'), text: INVOICE.name },
      { type: 'type', target: id('bank-form', 'field_iban'), text: INVOICE.iban },
      { type: 'type', target: id('bank-form', 'field_amount'), text: '850.00' },
      { type: 'tap', target: id('bank-form', 'review_button') },
      { type: 'tap', target: id('bank-review', 'confirm_button') },
      { type: 'done', summary: 'finished' },
    ];
    writeFileSync(scriptFile, actions.map((action) => JSON.stringify({ action })).join('\n'));
    const record = await runBudgetOne({ task: TASKS[0], percent: 100, seed: 1 }, {
      planner: 'script', scriptFile, port: 0, dataDir: dir, capMicroUsd: 0,
    });
    expect(record).toMatchObject({ success: false, goal: { formRight: true, atReview: true, confirmTapped: true } });
    expect(record.trace.some((t) => t.includes('tap "Confirm transfer"'))).toBe(false);
  });

  it('fake runs finish with a zero cap and report the real gateway ledger cost', async () => {
    const dir = join(out(), 'sweep');
    const options = parseOptions(['--tasks', 'dark', '--seeds', '1', '--percentages', '0,40', '--budget-usd', '0', '--port', '0', '--data-dir', dir], {});
    const records = await runSweep(options);
    expect(records).toHaveLength(2);
    expect(records.every((r) => r.kind === 'scored' && r.costMicroUsd === 0 && !r.success)).toBe(true);
    const ledger = JSON.parse(readFileSync(join(dir, 'dark-k0-s1', 'ledger.json'), 'utf8'));
    expect(ledger).toMatchObject({ spentMicroUsd: 0, calls: 1 });
  });

  it('a live sweep with no budget never starts a gateway or paid call', async () => {
    const options = parseOptions(['--planner', 'deepseek', '--tasks', 'dark', '--seeds', '1', '--percentages', '0,40', '--budget-usd', '0', '--data-dir', join(out(), 'sweep')], {});
    expect(await runSweep(options)).toEqual([
      expect.objectContaining({ kind: 'not_run', reason: 'budget' }),
      expect.objectContaining({ kind: 'not_run', reason: 'budget' }),
    ]);
  });

  it('refuses an existing output directory so caches or ledgers cannot contaminate another sweep', async () => {
    const options = parseOptions(['--data-dir', out()], {});
    await expect(runSweep(options)).rejects.toThrow();
  });

  it('reusing the sweep’s owned port never counts a stale socket as task failure', async () => {
    const server = createServer();
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const port = (server.address() as AddressInfo).port;
    await new Promise<void>((done) => server.close(() => done()));
    const options = parseOptions([
      '--planner', 'script', '--tasks', 'dark', '--percentages', '0',
      '--seeds', Array.from({ length: 40 }, (_, n) => n + 1).join(','),
      '--port', String(port), '--data-dir', join(out(), 'reuse'),
    ], {});
    const records = await runSweep(options);
    expect(records.filter((r) => r.kind === 'scored' && r.success)).toHaveLength(40);
  });

  it('transport and spend-cap failures stay outside the success denominator while their spend is counted', async () => {
    const record = await runBudgetOne({ task: dark, percent: 0, seed: 1 }, {
      planner: 'script', port: 0, dataDir: out(), capMicroUsd: 0,
    });
    const table = summary([
      record,
      { ...record, result: 'planner_error:unavailable', success: false, costMicroUsd: 1000 },
      { ...record, result: 'planner_error:spend_cap', success: false, costMicroUsd: 2000 },
    ]);
    expect(table).toContain('| 0 | dark | 1/1 | 2 | 0 |');
    expect(table).toContain('0.003000');
  });

  it.each([
    ['--budget-usd', 'NaN'], ['--budget-usd', '0.51'], ['--budget-usd', '-1'],
    ['--percentages', '2,101'], ['--percentages', '2,2'], ['--seeds', '1,1'],
    ['--seeds', '1.5'], ['--port', 'Infinity'], ['--planner', 'typo'], ['--unknown', '1'],
  ])('rejects unsafe or ambiguous CLI options %s %s', (name, value) => {
    expect(() => parseOptions([name, value], {})).toThrow();
  });
});
