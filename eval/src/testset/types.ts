// The frozen test set's file formats (eval/testset/*.jsonl). Synthetic data, labelled by hand.
import type { RawScreen } from '../../../core/src/result';

// The kinds of personal data the gold labels use (labelling rules: eval/testset/README.md).
export const GOLD_TYPES = [
  'NAME',
  'PHONE',
  'EMAIL',
  'ADDRESS',
  'IBAN',
  'CARD',
  'AMOUNT',
  'DATE',
  'ORG',
  'ID',
  'SECRET',
  'SENSITIVE',
] as const;
export type GoldType = (typeof GOLD_TYPES)[number];

// One private value inside a node's text. start/end are UTF-16 indices into `text`, end exclusive.
export interface GoldSpan {
  start: number;
  end: number;
  type: GoldType;
  value: string;
  source: string; // where the value came from: a list in src/testset/sources.ts, or "dump" (already on the screen)
  wordName: boolean; // a name made of ordinary words (Rose Hall, Bill Mark): the common-word-name slice
  onWordList: boolean; // every word of the value is on today's common-word list, so the floor passes it
}

// What the node's surroundings looked like on the screen, for models that use the structure.
export interface NodeContext {
  role: string;
  hint: string;
  flags: string[];
  label: string; // the input field's label (its hint, else the nearest label), '' for other nodes
  parentRole: string;
  before: string[]; // up to two texts before it in tree order, nearest last
  after: string[]; // up to two texts after it in tree order
}

export interface TestNode {
  kind: 'node';
  id: string; // "<screen>:<node>"
  screen: string;
  node: number; // RawNode id on that screen (screens.jsonl)
  app: string;
  text: string;
  personal: boolean; // the node holds at least one private value
  spans: GoldSpan[];
  context: NodeContext;
}

export interface TestScreen {
  kind: 'screen';
  screen: string;
  from: string; // the emulator dump it was cut from (eval/testset/dumps/)
  note: string;
  raw: RawScreen;
}

export interface TestSetMeta {
  kind: 'meta';
  synthetic: true;
  labelled: string;
  rules: string;
  screens: number;
  nodes: number;
  privateValues: number;
}

// A system's predictions for one node: spans it would hide, each with a score in [0, 1]. Offsets are Unicode
// code points into the node's text (what Python's str indexing gives), end exclusive.
export interface PredictedSpan {
  start: number;
  end: number;
  score: number;
  type?: string;
}

export interface Prediction {
  id: string;
  spans: PredictedSpan[];
}
