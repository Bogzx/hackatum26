// Regenerate: nice -n 15 eval/node_modules/.bin/tsx paper/data/make_overmask.ts
// Inputs at 3d25ed3; scorer + floor pinned to f1b50e2, matching E1's published budget.
// Reads realdev only. No inference and no frozen-set access.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';

async function main() {
  const root = resolve(__dirname, '../..');
  const pin = 'f1b50e2';
  const inputs = '3d25ed3';
  const committed = (path: string) => execFileSync('git', ['show', `${inputs}:${path}`],
    { cwd: root, maxBuffer: 16 * 1024 * 1024 });
  const scratch = mkdtempSync(join(tmpdir(), 'paper-overmask-'));
  try {
    const archive = execFileSync('git', ['archive', pin, 'core/src',
      'eval/src/testset/floor.ts', 'eval/src/testset/score.ts', 'eval/src/testset/markup.ts', 'eval/src/testset/types.ts'],
      { cwd: root, maxBuffer: 16 * 1024 * 1024 });
    execFileSync('tar', ['-x', '-C', scratch], { input: archive });
    writeFileSync(join(scratch, 'package.json'), '{"type":"module"}\n');
    const { floorHidden } = await import(pathToFileURL(join(scratch, 'eval/src/testset/floor.ts')).href);
    const { scoreNodes, systemHidden, thresholds, atBudget } = await import(
      pathToFileURL(join(scratch, 'eval/src/testset/score.ts')).href);
    const jsonl = (s: string) => s.trim().split('\n').map(line => JSON.parse(line));
    const nodes = jsonl(committed('eval/realdev/nodes.jsonl').toString('utf8')).filter(n => n.kind === 'node');
    const screens = jsonl(committed('eval/realdev/screens.jsonl').toString('utf8'));
    const byId = new Map();
    for (const screen of screens) {
      const aligned = floorHidden(screen.raw);
      for (const node of nodes.filter(n => n.screen === screen.screen)) {
        const hit = aligned.get(node.node);
        if (hit?.kind !== 'ok') throw new Error(`floor alignment failed: ${node.id}`);
        byId.set(node.id, hit.hidden);
      }
    }
    const floor = (node: { id: string }) => byId.get(node.id);
    const baseline = scoreNodes(nodes, floor);
    const header = 'system,context,threshold,harmless_hidden,leaked,harmless_total,values_total,matched,floor_commit';
    const row = (name: string, context: string, t: number, score: any, matched: boolean) =>
      [name, context, t === Infinity ? 'none' : t, score.harmlessHidden, score.leaked,
       score.harmless, score.values, Number(matched), pin].join(',');
    const output = [header, row('floor', 'rules', Infinity, baseline, true)];
    const dir = 'ml/baselines/preds/realdev';
    const files = execFileSync('git', ['ls-tree', '--name-only', `${inputs}:${dir}`],
      { cwd: root, encoding: 'utf8' }).trim().split('\n').filter(f => f.endsWith('.jsonl.gz')).sort();
    for (const file of files) {
      const name = file.replace(/-cuda\.jsonl\.gz$/, '').replace(/-cpu\.jsonl\.gz$/, '');
      const context = name.slice(name.lastIndexOf('-') + 1);
      const predictions = new Map(jsonl(gunzipSync(committed(`${dir}/${file}`)).toString('utf8')).map(p => [p.id, p]));
      const known = new Set(nodes.map(n => n.id));
      for (const id of predictions.keys()) if (!known.has(id)) throw new Error(`unknown node: ${id}`);
      const system = { name, withFloor: true, predictions };
      const matched = atBudget(nodes, system, floor, baseline.harmlessHidden);
      if (matched.score.harmlessHidden > baseline.harmlessHidden) throw new Error(`floor + ${name} has no floor operating point`);
      let previous = '';
      for (const t of thresholds(system)) {
        const score = scoreNodes(nodes, systemHidden(system, floor, t));
        const pair = `${score.harmlessHidden},${score.leaked}`;
        // Keep every distinct attained point, plus the exact matched threshold even if its point repeats.
        if (pair !== previous || t === matched.threshold) output.push(row(name, context, t, score, t === matched.threshold));
        previous = pair;
      }
    }
    writeFileSync(join(root, 'paper/data/overmask.csv'),
      '# Command: eval/node_modules/.bin/tsx paper/data/make_overmask.ts\n' +
      '# Inputs: 3d25ed3; scorer and floor: f1b50e2; realdev, control-filtered E1 predictions\n' +
      '# Curves are floor + detector; thresholds descend; repeated score pairs removed except matched points.\n' +
      output.join('\n') + '\n');
    console.log(`${files.length} curves; floor ${baseline.leaked}/${baseline.values} leaked, ${baseline.harmlessHidden}/${baseline.harmless} hidden; ${output.length - 1} points`);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
