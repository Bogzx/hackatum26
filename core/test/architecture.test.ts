/// <reference types="vite/client" />
// core must stay platform-free, app-agnostic and inside the ArkTS subset that both tsc and ArkTS accept.
import { describe, expect, it } from 'vitest';

const sources = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

// Source without comments; with keepStrings false, string literals are blanked too (for code patterns).
function offenders(pattern: RegExp, keepStrings = false, skipData = true): string[] {
  return Object.entries(sources)
    .filter(([path]) => !(skipData && path.includes('/data/')))
    .filter(([, src]) => {
      const code = src.replace(/\/\/.*$/gm, '');
      return pattern.test(keepStrings ? code : code.replace(/'(?:[^'\\\n]|\\.)*'/g, "''"));
    })
    .map(([path]) => path);
}

describe('core architecture', () => {
  it('imports nothing platform-specific (the device builds it into a HAR)', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(10);
    expect(offenders(/from '(?:@ohos|@kit|node:|fs|path|http)/, true)).toEqual([]);
    expect(offenders(/\bfetch\(|\brequire\(|\bprocess\./)).toEqual([]);
  });

  it('knows no fixture app: no bundle names or demo texts in product code', () => {
    expect(offenders(/org\.blindfold\.fixture|Landlord|Nowak|Demo Bank/, true, false)).toEqual([]);
  });

  it('uses only relative imports without file extensions', () => {
    expect(offenders(/from '(?!\.)/, true)).toEqual([]);
    expect(offenders(/from '\.[^']*\.(?:ts|js|ets)'/, true)).toEqual([]);
  });

  it('stays inside the ArkTS subset', () => {
    const banned: [string, RegExp][] = [
      ['any/unknown', /:\s*(?:any|unknown)\b|<(?:any|unknown)>|as (?:any|unknown)\b/],
      ['var', /\bvar\s/],
      ['for..in', /for\s*\([^)]*\sin\s/],
      ['delete', /\bdelete\s/],
      ['as const', /as const\b/],
      ['function expression', /=\s*function\b|\(\s*function\b/],
      ['regex literal', /[=(,]\s*\/[^/*\s][^/\n]*\/[gimsuy]*/],
      ['destructuring', /\b(?:const|let)\s*[{[]/],
      ['type guard', /\)\s*:\s*\w+\s+is\s+\w/],
      ['object spread', /\{\s*\.\.\./],
      ['index signature', /\[\s*\w+\s*:\s*(?:string|number)\s*\]\s*:/],
      ['intersection type', /:\s*\w+\s*&\s*\w+/],
      ['keyof/typeof type', /:\s*(?:keyof|typeof)\s/],
      ['Record literal with unquoted keys', /Record<string,\s*\w+>\s*=\s*\{\s*[A-Za-z_$][\w$]*\s*:/],
    ];
    const found = banned.filter(([, re]) => offenders(re).length > 0).map(([name, re]) => name + ' in ' + offenders(re).join(', '));
    expect(found).toEqual([]);
  });
});
