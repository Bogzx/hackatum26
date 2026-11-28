// Without these a row could forgive a leaked date as "only a time", or count a readable clock time as a leak.
import { describe, expect, it } from 'vitest';
import { clockOnly } from '../src/clock';

describe('clockOnly', () => {
  it.each(['13:38', '2:30 PM', '09:41:07', 'Today 13:38', 'um 09:40', '13:00 - 14:30'])('%s is only a time', (v) => {
    expect(clockOnly(v)).toBe(true);
  });

  it.each(['19.07.2026 12:01', '21.11. um 09:40', 'Friday 18:00', '3 May', '19.07.2026', '1:2'])(
    '%s still holds something besides a time', (v) => {
      expect(clockOnly(v)).toBe(false);
    });
});
