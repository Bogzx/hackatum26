#!/usr/bin/env node
// Golden path 9 over many made-up people: for each person in people.json, draws their SPECIMEN card (make-id.mjs),
// uninstalls the agent app (its saved details go with it, so the next card is the only one), runs
// scripts/e2e-emulator.sh --golden 9 with GOLDEN9_CARD set, and reads back what Demo Check-in's review shows.
// Writes a per-person, per-field table (exact or not) as Markdown and JSON.
//
//   node fixtures/checkin/tools/golden9-people.mjs --serial 127.0.0.1:55564 [--only 1,4] [--live]
//        [--people FILE] [--out DIR] [--dist DIR]
//
// --live plans with DeepSeek (the spend cap comes from SPEND_CAP_USD and one data folder shared by the run, so
// the cap holds for all its people together). Script planner by default (no cost).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..', '..');
const AGENT = 'org.blindfold.agent';
const FIELDS = ['surname', 'given', 'birth', 'nationality', 'document', 'address'];

/** What the review shows for each card field: exact, or the text it shows instead. */
export function fieldResults(card, review) {
  const name = review.review_name ?? '';
  const shown = {
    given: name.startsWith(`${card.given} `) ? card.given : name,
    surname: name.endsWith(` ${card.surname}`) ? card.surname : name,
    birth: review.review_birth ?? '',
    nationality: review.review_nationality ?? '',
    document: review.review_document ?? '',
    address: review.review_address ?? '',
  };
  return Object.fromEntries(FIELDS.map((f) => [f, { exact: shown[f] === card[f], shown: shown[f] }]));
}

async function main() {
  const { values } = parseArgs({
    options: {
      serial: { type: 'string' }, only: { type: 'string' }, live: { type: 'boolean', default: false },
      people: { type: 'string', default: join(HERE, 'people.json') }, out: { type: 'string' },
      dist: { type: 'string', default: join(ROOT, 'dist') },
    },
  });
  if (!values.serial) throw new Error('pass --serial HOST:PORT');
  const people = JSON.parse(readFileSync(values.people, 'utf8'));
  const only = values.only ? values.only.split(',').map(Number) : people.map((_, i) => i + 1);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, 'Z');
  const out = resolve(values.out ?? join(values.dist, 'golden9-people', stamp));
  mkdirSync(out, { recursive: true });
  const dataDir = join(out, 'gateway-data');
  const rows = [];
  for (const n of only) {
    const p = people[n - 1];
    const json = join(out, `id-${n}.json`);
    execFileSync('node', [join(HERE, 'make-id.mjs'), '--surname', p.surname, '--given', p.given, '--birth', p.birth,
      '--address', p.address, '--no-push', '--seed', String(n), '--out', out, '--name', `id-${n}.png`,
      '--json', json], { stdio: 'inherit' });
    const card = JSON.parse(readFileSync(json, 'utf8'));
    spawnSync('oniro-app', ['app', 'uninstall', AGENT, '--device', values.serial], { stdio: 'ignore' });
    const e2eBefore = new Set(existsSync(join(values.dist, 'e2e')) ? readdirSync(join(values.dist, 'e2e')) : []);
    const args = ['--golden', '9', '--serial', values.serial, '--dist', values.dist];
    if (values.live) args.push('--live', '--data-dir', dataDir);
    const started = Date.now();
    const run = spawnSync(join(ROOT, 'scripts', 'e2e-emulator.sh'), args,
      { env: { ...process.env, GOLDEN9_CARD: json }, encoding: 'utf8' });
    const seconds = Math.round((Date.now() - started) / 1000);
    writeFileSync(join(out, `run-${n}.log`), `${run.stdout}${run.stderr}`);
    const runDir = readdirSync(join(values.dist, 'e2e')).filter((d) => !e2eBefore.has(d)).sort().pop() ?? '';
    const dir = join(values.dist, 'e2e', runDir, 'golden9');
    const summary = existsSync(join(dir, 'summary.json')) ? JSON.parse(readFileSync(join(dir, 'summary.json'), 'utf8')) : {};
    const result = summary.results?.[0] ?? {};
    const nodes = existsSync(join(dir, 'golden9-checkin.json')) ? JSON.parse(readFileSync(join(dir, 'golden9-checkin.json'), 'utf8')) : [];
    const review = Object.fromEntries(nodes.filter((x) => x.id).map((x) => [x.id, x.text]));
    const fields = fieldResults(card, review);
    const failed = (result.checks ?? []).filter((c) => c.verdict === 'fail').map((c) => `${c.name} (${c.detail})`);
    rows.push({ n, card, passed: result.passed === true, approvals: result.approvals, seconds, fields, failed,
      artifacts: dir });
    console.log(`golden9-people: ${n} ${card.surname} ${result.passed ? 'PASS' : 'FAIL'} ${seconds}s ` +
      FIELDS.map((f) => `${f}=${fields[f].exact ? 'exact' : JSON.stringify(fields[f].shown)}`).join(' '));
    writeFileSync(join(out, 'results.json'), JSON.stringify(rows, null, 1));
  }
  const head = `| # | person | golden 9 | questions | ${FIELDS.join(' | ')} | s |\n|${'---|'.repeat(FIELDS.length + 5)}\n`;
  const table = head + rows.map((r) => `| ${r.n} | ${r.card.given} ${r.card.surname} | ${r.passed ? 'PASS' : 'FAIL'} | ` +
    `${r.approvals ?? '-'} | ${FIELDS.map((f) => (r.fields[f].exact ? 'exact' : `\`${r.fields[f].shown}\``)).join(' | ')} | ` +
    `${r.seconds} |`).join('\n') + '\n';
  writeFileSync(join(out, 'table.md'), table);
  console.log(`\n${table}\ngolden9-people: ${out}`);
  process.exit(rows.every((r) => r.passed) ? 0 : 1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
