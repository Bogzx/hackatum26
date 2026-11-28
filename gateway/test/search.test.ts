import { describe, expect, it } from 'vitest';
import { FakeClock } from '../src/adapters/clock';
import { MemoryRecorder } from '../src/adapters/recorder';
import { searchRecords } from '../src/search';

describe('searchRecords', () => {
  it('finds an IBAN however the judge spaces or cases it', async () => {
    const recorder = new MemoryRecorder(new FakeClock());
    await recorder.append('s1', { kind: 'request', step: 1, received: '{"text":"pay DE89 3704 0044 0532 0130 00"}' });
    expect((await searchRecords(recorder, 'de89370400440532013000')).total).toBe(1);
    expect((await searchRecords(recorder, 'DE89 3704')).total).toBe(1);
  });

  it('finds a value hidden behind JSON unicode escapes in the received body', async () => {
    const recorder = new MemoryRecorder(new FakeClock());
    await recorder.append('s1', { kind: 'request', step: 1, received: '{"text":"J\\u00fcrgen"}' });
    expect((await searchRecords(recorder, 'Jürgen')).total).toBe(1);
  });

  it('reports zero hits and how much it searched when the value is absent', async () => {
    const recorder = new MemoryRecorder(new FakeClock());
    await recorder.append('s1', { kind: 'request', step: 1, received: '{"text":"pay <IBAN_1>"}' });
    await recorder.append('s2', { kind: 'request', step: 1, received: '{"text":"hello"}' });
    const result = await searchRecords(recorder, 'DE89370400440532013000');
    expect(result).toMatchObject({ total: 0, searchedSessions: 2, searchedRecords: 2 });
  });

  it('counts the phone requests it searched, not the gateway records around them', async () => {
    const recorder = new MemoryRecorder(new FakeClock());
    await recorder.append('s1', { kind: 'request', step: 1, received: '{"text":"pay <IBAN_1>"}' });
    await recorder.append('s1', { kind: 'provider', step: 1, scripted: true, content: '{}' });
    await recorder.append('s1', { kind: 'response', step: 1, response: { kind: 'action' } });
    await recorder.append('s1', { kind: 'request', step: 2, received: '{"text":"hello"}' });
    await recorder.append('_rejected', { kind: 'rejected', step: -1, reason: 'bad', received: '{}' });
    const result = await searchRecords(recorder, 'DE89370400440532013000');
    expect(result).toMatchObject({ total: 0, searchedRecords: 5, searchedRequests: 3 });
    expect((await searchRecords(recorder, 'pay')).sessions).toMatchObject([{ id: 's1', hits: 1, requests: 2 }]);
  });
});
