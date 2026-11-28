// The dev set (eval/realdev) and the unlabelled training screens (eval/train-real), both cut from the dumps in
// eval/realdev/dumps. Neither shares a dump with the other or with the frozen test sets (README files).
import { join } from 'node:path';
import type { SetSpec } from '../testset/build';
import { TRAIN_REAL } from './trainreal';

export const REALDEV_DIR = join(import.meta.dirname, '..', '..', 'realdev');
export const TRAIN_REAL_DIR = join(import.meta.dirname, '..', '..', 'train-real');

export const TRAIN_REAL_SET: SetSpec = {
  dir: REALDEV_DIR,
  screens: TRAIN_REAL,
  labels: {},
  harmless: [],
  sourceOf: () => '',
  labelled: 'not labelled',
  rules: 'eval/train-real/README.md',
};
