// The only place that reads the environment. Secrets come from the team's .env file (by absolute path,
// never copied into a worktree) or from the process environment, and are never printed.
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseEnv } from 'node:util';

export interface DeepSeekSettings {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface Settings {
  planner: 'fake' | 'deepseek';
  host: string;
  port: number;
  dataDir: string;
  spendCapMicroUsd: number;
  deepseek: DeepSeekSettings | undefined;
}

export type SettingsResult = { kind: 'ok'; settings: Settings } | { kind: 'invalid'; message: string };

export const DEFAULT_ENV_FILE = join(homedir(), 'Repo', 'hackatum26', '.env');
const GATEWAY_DIR = resolve(import.meta.dirname, '..');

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
  if (planner !== 'fake' && planner !== 'deepseek') {
    return { kind: 'invalid', message: `PLANNER must be fake or deepseek, got ${planner}` };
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
      host: '127.0.0.1',
      port,
      dataDir: resolve(env('DATA_DIR') ?? join(GATEWAY_DIR, 'data')),
      spendCapMicroUsd: Math.round(capUsd * 1_000_000),
      deepseek,
    },
  };
}
