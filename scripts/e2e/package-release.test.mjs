// Checks what scripts/package-release.sh writes for each HAP that scripts/build-haps.sh builds, in a sandbox repo
// with stubs for build-haps.sh (empty HAPs) and oniro-app (version and signature lines).
//   node --test scripts/e2e/*.test.mjs
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';

const BASH = execFileSync('sh', ['-c', 'command -v bash'], { encoding: 'utf8' }).trim();
// What scripts/build-haps.sh writes by default.
const BUILT = ['agent', 'assistant', 'helper', 'chat', 'bank', 'shop', 'checkin'];
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });

function sandbox() {
  const root = mkdtempSync(join(tmpdir(), 'package-release-test-'));
  roots.push(root);
  mkdirSync(join(root, 'scripts'));
  copyFileSync(new URL('../package-release.sh', import.meta.url), join(root, 'scripts/package-release.sh'));
  writeFileSync(join(root, 'scripts/build-haps.sh'), [
    `#!${BASH}`,
    '[ "$1" = --out ] || exit 2',
    `for h in ${BUILT.join(' ')}; do echo "hap $h" > "$2/$h.hap"; done`,
  ].join('\n') + '\n');
  chmodSync(join(root, 'scripts/build-haps.sh'), 0o755);
  const bin = join(root, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'oniro-app'), [
    `#!${BASH}`,
    '[ "$1" = --version ] && { echo 0.0.0-test; exit 0; }',
    '[ "$1 $2" = "app verify" ] && { echo "verified: $3"; exit 0; }',
    'exit 2',
  ].join('\n') + '\n');
  chmodSync(join(bin, 'oniro-app'), 0o755);
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  git('init', '-q');
  git('add', 'scripts');
  git('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', 'commit', '-q', '-m', 'test');
  const run = () => spawnSync(BASH, [join(root, 'scripts/package-release.sh'), '--version', 'vtest'],
    { env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, encoding: 'utf8' });
  const out = join(root, 'dist/release/blindfold-vtest');
  return { run, out };
}

test('every HAP the release ships has its checksum, its signature check and an install line', () => {
  const { run, out } = sandbox();
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  const sums = readFileSync(join(out, 'SHA256SUMS'), 'utf8');
  const signing = readFileSync(join(out, 'SIGNING.txt'), 'utf8');
  const install = readFileSync(join(out, 'INSTALL.txt'), 'utf8');
  for (const h of BUILT) {
    assert.match(sums, new RegExp(`  ${h}\\.hap\\n`), `SHA256SUMS lacks ${h}.hap`);
    assert.match(signing, new RegExp(`verified: ${h}\\.hap\\n`), `SIGNING.txt lacks ${h}.hap`);
    assert.match(install, new RegExp(`^  ${h}\\.hap `, 'm'), `INSTALL.txt lacks ${h}.hap`);
  }
  const check = spawnSync('sha256sum', ['-c', 'SHA256SUMS'], { cwd: out, encoding: 'utf8' });
  assert.equal(check.status, 0, check.stdout + check.stderr);
});
