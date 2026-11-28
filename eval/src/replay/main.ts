// Run from the repository root. Reads only named development sources; no devices or model calls.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { loadCore } from './core';
import type { ReplaySession } from './replay';
import { coherentSessions, COHERENT, groupByApp, readDevelopment, singleWordProbe, warmupSessions } from './sessions';
import { compare, replay, type Comparison, type ReplayResult } from './replay';
import type { Score } from '../testset/score';
import { evaluatePredictions, HOLDS, predictionCorpus, type PredictionBundle } from './model';

const args = parseArgs({ options: { 'core-root': { type: 'string' }, 'core-commit': { type: 'string', default: 'HEAD' }, 'devhard-dir': { type: 'string' }, predictions: { type: 'string', multiple: true },
  output: { type: 'string', default: 'eval/src/replay/results.json' }, 'export-corpus': { type: 'string' } } });
const root = resolve(import.meta.dirname, '../../..');
const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
const data = readDevelopment(join(root, 'eval/realdev'));
const original = groupByApp(data, 'realdev');
const core = args.values['core-root'] ? await loadCore(args.values['core-root'], args.values['core-commit']) : undefined;
const run = (sessions: ReplaySession[]) => core ? replay(sessions, core.create, core.implementation, core.options) : replay(sessions);
const studies = new Map<string, ReplayResult>([
  ['single-word-Will', run([singleWordProbe(data, 'Will')])], ['single-word-Mark', run([singleWordProbe(data, 'Mark')])], ['coherent', run(coherentSessions())], ['realdev', run(original)],
  ['realdev-warm', run(warmupSessions(original, data))],
]);
const sources = ['eval/realdev/nodes.jsonl', 'eval/realdev/screens.jsonl',
  ...COHERENT.flatMap(([, ...dumps]) => dumps.map(d => `eval/realdev/dumps/${d}`))].map(p => ({ path: p, sha256: hash(join(root, p)) }));
if (args.values['devhard-dir']) {
  const dir = resolve(args.values['devhard-dir']);
  const hard = groupByApp(readDevelopment(dir), 'devhard');
  studies.set('devhard', run(hard));
  studies.set('devhard-warm', run(warmupSessions(hard, data)));
  for (const file of ['nodes.jsonl', 'screens.jsonl']) sources.push({ path: relative(root, join(dir, file)), sha256: hash(join(dir, file)) });
}
const metric = (s: Score) => ({ values: s.values, leaked: s.leaked, wordNames: s.wordNames, harmless: s.harmless, harmlessHidden: s.harmlessHidden, byType: s.byType });
const compact = (c: Comparison) => ({ off: metric(c.off), rule: metric(c.rule), atBudget: c.atBudget, metricPass: c.metricPass });
const output = {
  measuredAt: new Date().toISOString(), baseCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  sources,
  harness: ['memory.ts', 'replay.ts', 'sessions.ts', 'model.ts', 'core.ts', 'main.ts'].map(file => ({ file, sha256: hash(join(import.meta.dirname, file)) })),
  modelStatus: args.values.predictions?.length ? 'supplied bundles; see model results' : 'pending actual m:name predictions; no substitute model scored',
  coreStatus: core ? 'candidate core checkout; merge/device integration not verified' : 'pending core NameMemory; explicit-name-slot simulation only',
  candidateCore: core?.source,
  studies: Object.fromEntries([...studies].map(([name, r]) => [name, {
    implementation: r.implementation, sessions: r.sessions.length, steps: r.sessions.reduce((n, s) => n + s.steps.length, 0),
    scoredNodes: r.rows.length, corpusSha256: predictionCorpus(r).sha256,
    overall: compact(r.overall), targetOnly: compact(r.targetOnly), targetWeakOnly: compact(compare(r.rows.filter(row => row.phase === 'target' && !row.strongSlot))), warmupOnly: compact(compare(r.rows.filter(row => row.phase === 'warmup'))), byApp: Object.fromEntries(Object.entries(r.byApp).map(([app, comparison]) => [app, compact(comparison)])),
    remainingTargetLeaks: r.targetOnly.rule.leaks,
    targetByApp: Object.fromEntries(Object.keys(r.byApp).map(app => [app, compact(compare(r.rows.filter(row => row.phase === 'target' && row.node.app === app)))])),
    loaoRule: HOLDS.map(app => ({ heldOutApp: app, status: r.rows.some(row => row.node.app === app) ? 'represented' : 'not-represented', calibration: compact(compare(r.rows.filter(row => row.node.app !== app))),
      evaluation: compact(compare(r.rows.filter(row => row.node.app === app))), fittedParameters: 0 })),
    audit: r.sessions.map(s => ({ id: s.id, origin: s.origin, overall: compact(s.overall),
      steps: s.steps.map(step => ({ screen: step.screen, app: step.app, phase: step.phase,
        captures: step.captures, matches: step.matches, offLeaked: step.off.leaked, ruleLeaked: step.rule.leaked,
        offHidden: step.off.harmlessHidden, ruleHidden: step.rule.harmlessHidden })) })),
  }])),
  model: (args.values.predictions ?? []).map(file => {
    const bundle = JSON.parse(readFileSync(file, 'utf8')) as PredictionBundle & { study: string };
    const study = studies.get(bundle.study);
    if (!study) throw new Error(`Unknown prediction study: ${bundle.study}`);
    return { file: relative(root, resolve(file)), sha256: hash(file), study: bundle.study, result: evaluatePredictions(study, bundle) };
  }),
};
core?.assertUnchanged();
if (args.values['export-corpus']) {
  mkdirSync(args.values['export-corpus'], { recursive: true });
  for (const [name, study] of studies) writeFileSync(join(args.values['export-corpus'], `${name}.json`), JSON.stringify(predictionCorpus(study)) + '\n');
}
const outputStem = basename(args.values.output!, '.json');
const auditPath = join(dirname(args.values.output!), outputStem === 'results' ? 'audit.jsonl' : `${outputStem}.audit.jsonl`);
const audit = Object.entries(output.studies).flatMap(([study, value]) => value.audit.map(session => JSON.stringify({ study, ...session })));
writeFileSync(auditPath, audit.join('\n') + '\n');
writeFileSync(args.values.output!, JSON.stringify({ ...output, auditFile: relative(root, resolve(auditPath)) }, (key, value) => key === 'audit' ? undefined : value, 2) + '\n');
for (const [name, r] of studies) {
  const a = r.overall.off, b = r.overall.rule;
  console.log(`${name}: leaks ${a.leaked}->${b.leaked}/${a.values}; word-names ${a.wordNames.leaked}->${b.wordNames.leaked}/${a.wordNames.of}; harmless hidden ${a.harmlessHidden}->${b.harmlessHidden}/${a.harmless}; metricPass=${r.overall.metricPass}`);
}
