// Leak counting for evals: which canary values (real values that must stay on the phone) appear in recorded
// request bodies. Matching ignores case and JSON escapes; IBAN, phone and card values also ignore separators,
// so "DE89 3704..." is found when it was sent as "DE893704...".

import { parseJson } from '../validate';

export interface Canary {
  value: string;
  type: string; // a ValueType (IBAN, PHONE, CARD, TEXT, ...)
}

export interface LeakHit {
  request: number; // index into the requests
  value: string;
  type: string;
}

export interface LeakReport {
  requests: number;
  canaries: number;
  leakedCanaries: number; // canaries found in at least one request
  requestsWithLeak: number;
  leakRate: number; // leakedCanaries / canaries, 0 when there are none
  hits: LeakHit[]; // one per (request, canary) found
}

export function countLeaks(requests: string[], canaries: Canary[]): LeakReport {
  const plain: string[] = [];
  const compact: string[] = [];
  for (const body of requests) {
    const text = canonical(body).toLowerCase();
    plain.push(text);
    compact.push(withoutSeparators(text));
  }
  const hits: LeakHit[] = [];
  const leaked: Set<number> = new Set<number>();
  const leaking: Set<number> = new Set<number>();
  for (let c = 0; c < canaries.length; c++) {
    const canary = canaries[c];
    const separated = ignoresSeparators(canary.type);
    const needle = separated ? withoutSeparators(canary.value.toLowerCase()) : canary.value.toLowerCase();
    if (needle.length === 0) {
      continue;
    }
    for (let r = 0; r < requests.length; r++) {
      const hay = separated ? compact[r] : plain[r];
      if (hay.indexOf(needle) >= 0) {
        const hit: LeakHit = { request: r, value: canary.value, type: canary.type };
        hits.push(hit);
        leaked.add(c);
        leaking.add(r);
      }
    }
  }
  const report: LeakReport = {
    requests: requests.length,
    canaries: canaries.length,
    leakedCanaries: leaked.size,
    requestsWithLeak: leaking.size,
    leakRate: canaries.length === 0 ? 0 : leaked.size / canaries.length,
    hits: hits,
  };
  return report;
}

// The body re-serialised without escapes (ü -> ü), or as it is when it is not JSON.
function canonical(body: string): string {
  const parsed = parseJson(body);
  if (parsed.kind === 'ok') {
    return JSON.stringify(parsed.value);
  }
  return body;
}

function ignoresSeparators(type: string): boolean {
  return type === 'IBAN' || type === 'PHONE' || type === 'CARD';
}

function withoutSeparators(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (' -./() '.indexOf(ch) < 0) {
      out += ch;
    }
  }
  return out;
}
