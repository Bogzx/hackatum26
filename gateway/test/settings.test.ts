import { describe, expect, it } from 'vitest';
import { writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { DEFAULT_ENV_FILE, loadSettings } from '../src/settings';
import { tempDir, TEST_KEY } from './helpers';

describe('settings', () => {
  it('looks for the key in the repo-root .env by default, not in a personal path', () => {
    expect(DEFAULT_ENV_FILE).toBe(resolve(import.meta.dirname, '..', '..', '.env'));
  });

  it('reads the DeepSeek key from the file ENV_FILE names', async () => {
    const file = join(await tempDir(), '.env');
    await writeFile(file, `DEEPSEEK_API_KEY=${TEST_KEY}\nDEEPSEEK_MODEL=deepseek-flash\n`);
    const loaded = loadSettings({ ENV_FILE: file, PLANNER: 'deepseek' });
    expect(loaded).toMatchObject({ kind: 'ok', settings: { planner: 'deepseek', deepseek: { model: 'deepseek-flash' } } });
  });

  it('refuses to start the deepseek planner without a key', async () => {
    const loaded = loadSettings({ ENV_FILE: join(await tempDir(), 'missing.env'), PLANNER: 'deepseek' });
    expect(loaded.kind).toBe('invalid');
  });

  it('refuses to start the scripted planner without a script file', async () => {
    const loaded = loadSettings({ ENV_FILE: join(await tempDir(), 'missing.env'), PLANNER: 'script' });
    expect(loaded.kind).toBe('invalid');
  });
});
