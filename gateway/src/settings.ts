// The only place that reads the environment. Secrets come from the repo-root .env (or the file ENV_FILE
// names, e.g. the main clone's .env from a worktree) or from the process environment, and are never printed.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseEnv } from 'node:util';

export interface DeepSeekSettings {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface Settings {
  planner: 'fake' | 'deepseek' | 'script';
  scriptFile: string | undefined;
  host: string;
  port: number;
  dataDir: string;
  spendCapMicroUsd: number;
  deepseek: DeepSeekSettings | undefined;
}

export type SettingsResult = { kind: 'ok'; settings: Settings } | { kind: 'invalid'; message: string };

const GATEWAY_DIR = resolve(import.meta.dirname, '..');
export const DEFAULT_ENV_FILE = resolve(GATEWAY_DIR, '..', '.env');

export function loadSettings(
  processEnv: Record<string, string | undefined> = process.env,
): SettingsResult {
  const envFile = processEnv.ENV_FILE ?? DEFAULT_ENV_FILE;
  const fileEnv = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {};
  const env = (name: string): string | undefined => {
    const value = processEnv[name] ?? fileEnv[name];
    return value === undefined || value.trim() === '' ? undefined : value.trim();
  };

  const planner = env('PLANNER') ?? 'fake';
  if (planner !== 'fake' && planner !== 'deepseek' && planner !== 'script') {
    return { kind: 'invalid', message: `PLANNER must be fake, deepseek or script, got ${planner}` };
  }
  const scriptFile = env('SCRIPT_FILE');
  if (planner === 'script' && scriptFile === undefined) {
    return { kind: 'invalid', message: 'PLANNER=script needs SCRIPT_FILE (a JSONL script, one reply per step)' };
  }
  const port = Number(env('PORT') ?? '8110');
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    return { kind: 'invalid', message: 'PORT must be an integer from 0 to 65535' };
  }
  const capUsd = Number(env('SPEND_CAP_USD') ?? '2');
  if (!Number.isFinite(capUsd) || capUsd < 0) {
    return { kind: 'invalid', message: 'SPEND_CAP_USD must be a non-negative number' };
  }

  let deepseek: DeepSeekSettings | undefined;
  const apiKey = env('DEEPSEEK_API_KEY');
  if (apiKey !== undefined) {
    deepseek = {
      apiKey,
      baseUrl: (env('DEEPSEEK_BASE_URL') ?? 'https://api.deepseek.com').replace(/\/+$/, ''),
      model: env('DEEPSEEK_MODEL') ?? 'deepseek-flash',
    };
  }
  if (planner === 'deepseek' && deepseek === undefined) {
    return {
      kind: 'invalid',
      message: `PLANNER=deepseek needs DEEPSEEK_API_KEY (in the environment or ${envFile})`,
    };
  }

  return {
    kind: 'ok',
    settings: {
      planner,
      scriptFile: planner === 'script' && scriptFile !== undefined ? resolve(scriptFile) : undefined,
      host: '127.0.0.1',
      port,
      dataDir: resolve(env('DATA_DIR') ?? join(GATEWAY_DIR, 'data')),
      spendCapMicroUsd: Math.round(capUsd * 1_000_000),
      deepseek,
    },
  };
}
