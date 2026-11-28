// Writes R0's prediction file for a test set: tsx src/r0-cli.ts <screens.jsonl> <nodes.jsonl> <names.txt> <out.jsonl>
// Reads only the node ids from nodes.jsonl (never the labels); '-' writes every node. Offsets are converted to code points.

import { readFileSync, writeFileSync } from 'node:fs';
import { defaultWords } from '../../../../core/src/masker';
import { RawScreen } from '../../../../core/src/result';
import { r0Screen } from './r0';

function codePoints(text: string, i: number): number {
  return Array.from(text.substring(0, i)).length;
}

function main(screensPath: string, nodesPath: string, namesPath: string, out: string): void {
  const words = defaultWords();
  const names = new Set<string>(readFileSync(namesPath, 'utf8').split('\n').filter((l: string) => l.length > 0));
  const wanted = new Set<string>();
  for (const line of nodesPath === '-' ? [] : readFileSync(nodesPath, 'utf8').split('\n')) {
    if (line.trim().length > 0) {
      const rec = JSON.parse(line) as { kind: string; id?: string };
      if (rec.kind === 'node' && rec.id !== undefined) {
        wanted.add(rec.id);
      }
    }
  }
  const lines: string[] = [];
  let marked = 0;
  for (const line of readFileSync(screensPath, 'utf8').split('\n')) {
    if (line.trim().length === 0) {
      continue;
    }
    const rec = JSON.parse(line) as { screen: string; raw: RawScreen };
    const hits = r0Screen(rec.raw, words, names);
    for (const n of rec.raw.nodes) {
      const id = `${rec.screen}:${n.id}`;
      if (nodesPath !== '-' && !wanted.has(id)) {
        continue;
      }
      const spans = (hits.get(n.id) ?? []).map((r: number[]) => ({
        start: codePoints(n.text, r[0]), end: codePoints(n.text, r[1]), score: 1.0,
      }));
      marked += spans.length;
      lines.push(JSON.stringify({ id: id, spans: spans }));
    }
  }
  writeFileSync(out, lines.join('\n') + '\n');
  process.stdout.write(`${lines.length} nodes, ${marked} words marked -> ${out}\n`);
}

main(process.argv[2], process.argv[3], process.argv[4], process.argv[5]);
