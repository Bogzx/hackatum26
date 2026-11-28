// Checks how scripts/fetch-model.sh gets the release model, with stubs for gh and curl that serve a model from a
// local folder and record each call in calls.log.
//   node --test scripts/e2e/*.test.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync }
  from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';

const which = (tool) => execFileSync('sh', ['-c', `command -v ${tool}`], { encoding: 'utf8' }).trim();
const BASH = which('bash');
const REPO = 'Bogzx/hackatum26';
const MODEL = 'not a real model, only bytes to hash';
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });

// `loggedIn`: whether `gh auth status` succeeds. `published`: whether the release serves its assets (to gh, and to
// curl as a public repo does). `sha256`: the hash pii.json gives for pii.ms.
function sandbox({ loggedIn, published = true, sha256 = createHash('sha256').update(MODEL).digest('hex') }) {
  const root = mkdtempSync(join(tmpdir(), 'fetch-model-test-'));
  roots.push(root);
  mkdirSync(join(root, 'scripts'));
  copyFileSync(new URL('../fetch-model.sh', import.meta.url), join(root, 'scripts/fetch-model.sh'));
  const assets = join(root, 'release');
  mkdirSync(assets);
  writeFileSync(join(assets, 'pii.ms'), MODEL);
  writeFileSync(join(assets, 'pii.json'), JSON.stringify({ encoder: 'pii-encode-v3', version: 'r-test', sha256 }));
  const bin = join(root, 'bin');
  mkdirSync(bin);
  for (const tool of ['dirname', 'cp', 'mkdir', 'mktemp', 'rm', 'rmdir', 'wc', 'tr', 'sed', 'cat']) {
    symlinkSync(which(tool), join(bin, tool));
  }
  symlinkSync(process.execPath, join(bin, 'node'));
  const stub = (name, body) => {
    writeFileSync(join(bin, name), `#!${BASH}\necho "${name} $*" >> "${root}/calls.log"\n${body}\n`);
    chmodSync(join(bin, name), 0o755);
  };
  stub('gh', [
    `[ "$1 $2" = "auth status" ] && exit ${loggedIn ? 0 : 1}`,
    `[ "$1 $2" = "release download" ] || exit 1`,
    published ? '' : 'exit 1',
    'while [ $# -gt 0 ]; do [ "$1" = --dir ] && dir=$2; shift; done',
    `cp "${assets}/pii.ms" "${assets}/pii.json" "$dir/"`,
  ].join('\n'));
  stub('curl', [
    'while [ $# -gt 0 ]; do case "$1" in -o) out=$2; shift ;; https://*) url=$1 ;; esac; shift; done',
    published ? '' : 'exit 22',
    `case "$url" in https://github.com/${REPO}/releases/download/r-test/*) cp "${assets}/\${url##*/}" "$out" ;; *) exit 22 ;; esac`,
  ].join('\n'));
  const dest = join(root, 'device/entry/src/main/resources/rawfile/ml');
  const run = () => spawnSync(BASH, [join(root, 'scripts/fetch-model.sh'), '--release', 'r-test'],
    { env: { PATH: bin, HOME: root }, encoding: 'utf8' });
  const calls = () => (existsSync(join(root, 'calls.log')) ? readFileSync(join(root, 'calls.log'), 'utf8') : '');
  return { run, calls, dest };
}

test('a fresh clone with no GitHub login gets the release model from the public download URL', () => {
  const { run, calls, dest } = sandbox({ loggedIn: false });
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(dest, 'pii.ms'), 'utf8'), MODEL);
  assert.match(calls(), new RegExp(`curl .*https://github.com/${REPO}/releases/download/r-test/pii.ms`));
});

test('with a GitHub login the release model comes through gh from the team repo, so it works while the repo is private', () => {
  const { run, calls, dest } = sandbox({ loggedIn: true });
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(dest, 'pii.ms'), 'utf8'), MODEL);
  assert.match(calls(), new RegExp(`gh release download r-test --repo ${REPO}`));
  assert.doesNotMatch(calls(), /^curl/m);
});

test('a downloaded model whose bytes do not match the sha256 in pii.json is refused and not put into the HAP', () => {
  const { run, dest } = sandbox({ loggedIn: false, sha256: '0'.repeat(64) });
  const r = run();
  assert.equal(r.status, 3, r.stderr);
  assert.match(r.stderr, /sha256/);
  assert.equal(existsSync(join(dest, 'pii.ms')), false);
});

test('a release the clone cannot read (private repo, no login) stops with exit 3 and leaves the HAP without a model', () => {
  const { run, dest } = sandbox({ loggedIn: false, published: false });
  const r = run();
  assert.equal(r.status, 3, r.stderr);
  assert.match(r.stderr, /gh auth login/);
  assert.equal(existsSync(join(dest, 'pii.ms')), false);
  assert.equal(existsSync(join(dest, 'pii.json')), false);
});
