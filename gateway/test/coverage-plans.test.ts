// The coverage suite's scripted Contacts plans (scripts/coverage/plans) against stock Contacts as both screen readers
// send it: the accessibility extension (containers, tabs as Columns) and the UiTest runner's lookup (flat Text,
// Button and field nodes). Screens cut from golden path 7 runs on the emulator: coverage pass 4 (extension, main
// ebb4401) and vision's runner run with --source lookup.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { WireNode } from '../../core/src/wire';
import { resolveSelector, type Selector } from '../src/adapters/scriptPlanner';

const screen = (name: string): WireNode[] =>
  JSON.parse(readFileSync(resolve(import.meta.dirname, 'samples', name), 'utf8')) as WireNode[];

const READERS = {
  extension: {
    phone: screen('contacts-list-extension.json'),
    list: screen('contacts-list-extension.json'),
    form: screen('contacts-new-extension.json'),
    filled: screen('contacts-filled-extension.json'),
  },
  lookup: {
    phone: screen('contacts-phone-lookup.json'),
    list: screen('contacts-list-lookup.json'),
    form: screen('contacts-new-lookup.json'),
    filled: screen('contacts-form-lookup.json'),
  },
};

// The screen each step of the add-contact plans acts on, in plan order (the last step is done).
const ON = ['phone', 'phone', 'list', 'form', 'form', 'filled', 'filled'] as const;

function plan(file: string): Array<{ action: { type: string; target?: unknown } }> {
  const text = readFileSync(resolve(import.meta.dirname, '../../scripts/coverage/plans', file), 'utf8');
  return text.trim().split('\n').map((line) => JSON.parse(line));
}

describe('scripted add-contact plans', () => {
  for (const file of ['contacts-add.jsonl', 'seed-contact.jsonl']) {
    for (const [reader, screens] of Object.entries(READERS)) {
      it(`${file} finds every control it taps or types into on the ${reader} reader`, () => {
        const steps = plan(file);
        expect(steps).toHaveLength(ON.length + 1);
        ON.forEach((on, i) => {
          const target = steps[i]?.action.target;
          if (target === undefined) return;
          expect(typeof target, `step ${i + 1} targets a fixed node id, which differs between readers`).toBe('object');
          const found = resolveSelector(screens[on], target as Selector);
          expect(found, `step ${i + 1} ${JSON.stringify(target)} on the ${reader} ${on} screen`).toBeDefined();
        });
      });
    }
  }

  it('taps the Contacts tab at the bottom, not the page title, on both readers', () => {
    for (const screens of Object.values(READERS)) {
      const tab = resolveSelector(screens.phone, { text: 'Contacts' });
      expect(tab?.bounds[1]).toBeGreaterThan(600);
    }
  });
});
