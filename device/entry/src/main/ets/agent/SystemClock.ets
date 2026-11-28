import { Clock } from 'blindfold_core';
import { sleep } from './A11yRead';

export class SystemClock implements Clock {
  nowMs(): number {
    return Date.now();
  }

  sleep(ms: number): Promise<void> {
    return sleep(ms);
  }
}
