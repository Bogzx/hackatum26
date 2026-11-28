// The dev set (eval/realdev) and the unlabelled training screens (eval/train-real), both cut from the dumps in
// eval/realdev/dumps. Neither shares a dump with the other or with the frozen test sets (README files).
import { join } from 'node:path';
import type { SetSpec } from '../testset/build';
import { mateDump, TRAIN_MATE } from './mate';
import { HARMLESS, LABELS, realdevSource, SCREENS } from './spec';
import { TRAIN_REAL } from './trainreal';

export const REALDEV_DIR = join(import.meta.dirname, '..', '..', 'realdev');
export const TRAIN_REAL_DIR = join(import.meta.dirname, '..', '..', 'train-real');
export const TRAIN_MATE_DIR = join(import.meta.dirname, '..', '..', 'train-mate');

export const TRAIN_REAL_SET: SetSpec = {
  dir: REALDEV_DIR,
  screens: TRAIN_REAL,
  labels: {},
  harmless: [],
  sourceOf: () => '',
  labelled: 'not labelled',
  rules: 'eval/train-real/README.md',
};

export const REALDEV_SET: SetSpec = {
  dir: REALDEV_DIR,
  screens: SCREENS,
  labels: LABELS,
  harmless: HARMLESS,
  sourceOf: realdevSource,
  labelled: 'by hand (masker agent, 2026-11-28) under the frozen set rules; every private value is synthetic',
  rules: 'eval/testset/README.md',
};

export const TRAIN_MATE_SET: SetSpec = {
  dir: TRAIN_MATE_DIR,
  read: mateDump,
  screens: TRAIN_MATE,
  labels: {},
  harmless: [],
  sourceOf: () => '',
  labelled: 'not labelled',
  rules: 'eval/train-mate/README.md',
};
