// Checks which golden paths scripts/e2e-emulator.sh drives, with stubs for node (the driver and the port picker), the
// gateway, curl and oniro-app that record each driver call in calls.log.
//   node --test scripts/e2e/*.test.mjs
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';

const BASH = execFileSync('sh', ['-c', 'command -v bash'], { encoding: 'utf8' }).trim();
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });

function sandbox() {
  const root = mkdtempSync(join(tmpdir(), 'e2e-emulator-test-'));
  roots.push(root);
  mkdirSync(join(root, 'scripts'));
  copyFileSync(new URL('../e2e-emulator.sh', import.meta.url), join(root, 'scripts/e2e-emulator.sh'));
  mkdirSync(join(root, 'dist'));
  writeFileSync(join(root, 'dist/chat.hap'), '');
  mkdirSync(join(root, 'gateway/test/e2e'), { recursive: true });
  writeFileSync(join(root, 'gateway/package.json'), '{}');
  for (let g = 1; g <= 9; g++) writeFileSync(join(root, `gateway/test/e2e/golden-${g}.jsonl`), '');
  mkdirSync(join(root, 'gateway/node_modules/.bin'), { recursive: true });
  const script = (path, body) => {
    writeFileSync(path, `#!${BASH}\n${body}\n`);
    chmodSync(path, 0o755);
  };
  script(join(root, 'gateway/node_modules/.bin/tsx'), 'exec sleep 30');
  const bin = join(root, 'bin');
  mkdirSync(bin);
  script(join(bin, 'node'), [
    'if [ "$1" = -e ]; then echo 40123; exit 0; fi',
    `echo "driver $*" >> "${root}/calls.log"`,
  ].join('\n'));
  for (const tool of ['curl', 'npm', 'oniro-app']) script(join(bin, tool), 'exit 0');
  return { root, bin };
}

function goldensDriven(args) {
  const { root, bin } = sandbox();
  const run = spawnSync(BASH, [join(root, 'scripts/e2e-emulator.sh'), '--serial', '127.0.0.1:55563', '--skip-install', ...args], {
    encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
  });
  assert.equal(run.status, 0, run.stderr);
  return readFileSync(join(root, 'calls.log'), 'utf8').trim().split('\n').map((l) => / --golden (\d+) /.exec(l)?.[1]);
}

test('a default e2e run includes golden 9 (ID photo to hotel check-in), so a broken Add from photo fails the suite', () => {
  assert.deepEqual(goldensDriven([]), ['1', '2', '3', '4', '5', '6', '7', '9']);
});

test('--golden still runs only the paths asked for', () => {
  assert.deepEqual(goldensDriven(['--golden', '7,9']), ['7', '9']);
});
