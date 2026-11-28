// Counting a value in recorded data. Case and whitespace are ignored (an IBAN typed with or without
// spaces is found either way).
import type { RecordEntry, Recorder } from './ports';

export function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, '');
}

function countIn(haystack: string, needle: string): number {
  if (needle === '') return 0;
  let count = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + needle.length)) {
    count++;
  }
  return count;
}

/** Collects the text leaves of a value; strings that hold JSON objects are walked instead. */
function leaves(value: unknown, out: string[]): void {
  if (typeof value === 'string') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      parsed = undefined;
    }
    if (parsed !== null && typeof parsed === 'object') leaves(parsed, out);
    else out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) leaves(item, out);
  } else if (value !== null && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      out.push(key);
      leaves(item, out);
    }
  } else if (value !== undefined) {
    out.push(String(value));
  }
}

/**
 * Matches of `query` in one recorded entry, counted in the decoded text (so JSON escapes don't hide
 * a value). If only the raw stored line matches (a query that spans JSON syntax), that count is used.
 */
export function countMatches(entry: RecordEntry, query: string): number {
  const needle = normalize(query);
  const texts: string[] = [];
  leaves(entry, texts);
  let total = 0;
  for (const text of texts) total += countIn(normalize(text), needle);
  return total > 0 ? total : countIn(normalize(JSON.stringify(entry)), needle);
}

export interface RecordHits {
  seq: number;
  step: number;
  kind: string;
  hits: number;
}

export interface SessionHits {
  id: string;
  hits: number;
  /** Bodies the phone sent in this session. */
  requests: number;
  records: RecordHits[];
}

export interface SearchResult {
  query: string;
  total: number;
  searchedSessions: number;
  searchedRecords: number;
  /** Bodies the phone sent (accepted or rejected); the rest are the gateway's own records. */
  searchedRequests: number;
  sessions: SessionHits[];
}

/** Searches every record of every session the recorder holds. */
export async function searchRecords(recorder: Recorder, query: string): Promise<SearchResult> {
  const result: SearchResult = {
    query,
    total: 0,
    searchedSessions: 0,
    searchedRecords: 0,
    searchedRequests: 0,
    sessions: [],
  };
  for (const summary of await recorder.sessions()) {
    const entries = (await recorder.session(summary.id)) ?? [];
    result.searchedSessions++;
    result.searchedRecords += entries.length;
    const hits: SessionHits = { id: summary.id, hits: 0, requests: 0, records: [] };
    for (const entry of entries) {
      if (entry.kind === 'request' || entry.kind === 'rejected') hits.requests++;
      const count = countMatches(entry, query);
      if (count === 0) continue;
      hits.records.push({ seq: entry.seq, step: entry.step, kind: entry.kind, hits: count });
      hits.hits += count;
    }
    result.searchedRequests += hits.requests;
    if (hits.hits > 0) {
      result.sessions.push(hits);
      result.total += hits.hits;
    }
  }
  return result;
}
