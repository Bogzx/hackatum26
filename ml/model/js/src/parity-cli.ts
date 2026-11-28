// Fails unless <prefix>.ids.bin is exactly what the phone sends for the screens (parity.ts). Run on sets encoded
// with every candidate kept (gate sets, realdev, dev pairs), at the checkout whose core the phone ships.
//   tsx src/parity-cli.ts <screens.jsonl> <ids prefix>
import { readFileSync } from 'node:fs';
import { defaultWords } from '../../../../core/src/masker';
import { VOCAB } from '../../../../core/src/pii-encode';
import { RawScreen } from '../../../../core/src/result';
import { checkParity } from './parity';

const [screensPath, prefix] = process.argv.slice(2);
const screens: RawScreen[] = readFileSync(screensPath, 'utf8').split('\n').filter((l: string) => l.trim() !== '')
  .map((l: string) => JSON.parse(l) as { raw?: RawScreen }).filter((r) => r.raw !== undefined)
  .map((r) => r.raw as RawScreen);
const bytes = readFileSync(prefix + '.ids.bin');
const ids = new Int32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
const p = checkParity(screens, ids, defaultWords(), VOCAB);
process.stdout.write(`parity ${screensPath}: ${JSON.stringify(p)}\n`);
if (p.kind !== 'ok') {
  process.exit(1);
}
