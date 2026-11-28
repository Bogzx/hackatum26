// Keep the fixtures fixed while comparing restore implementations from read-only core snapshots.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { classifyField } from '../../../core/src/fieldkind';
import { defaultWords, maskScreen, maskTask } from '../../../core/src/masker';
import { Destinations, displayText, restoreType } from '../../../core/src/restore';
import { Vault } from '../../../core/src/vault';

export const defaultCore = { classifyField, defaultWords, maskScreen, maskTask, Destinations, displayText, restoreType, Vault };
export type CoreApi = typeof defaultCore;
export const DEFAULT_CORE_DIR = resolve(import.meta.dirname, '../../../core/src');

export async function loadCore(dir: string): Promise<CoreApi> {
  const load = async (name: string) => {
    const module = await import(pathToFileURL(join(dir, `${name}.ts`)).href);
    return module.default ?? module;
  };
  const [field, mask, restore, vault] = await Promise.all([
    load('fieldkind'), load('masker'), load('restore'), load('vault'),
  ]);
  return {
    classifyField: field.classifyField, defaultWords: mask.defaultWords, maskScreen: mask.maskScreen,
    maskTask: mask.maskTask, Destinations: restore.Destinations, displayText: restore.displayText,
    restoreType: restore.restoreType, Vault: vault.Vault,
  };
}

export function fingerprintCore(dir: string): string {
  const hash = createHash('sha256');
  const visit = (relative: string): void => {
    for (const entry of readdirSync(join(dir, relative), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = join(relative, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.name.endsWith('.ts')) hash.update(path).update('\0').update(readFileSync(join(dir, path))).update('\0');
    }
  };
  visit('');
  return hash.digest('hex');
}
