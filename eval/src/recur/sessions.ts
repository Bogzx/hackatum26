// The counter-case, measured where it exists: realdev and train-real write fresh values into every screen, so a
// person never comes back on a second screen there. The unedited dumps of one golden-path run keep the dump
// makers' values (synthetic), so the same contact shows up in the chat list, the thread title and the order.
import type { RawScreen } from '../../../core/src/result';
import { buildScreens } from '../testset/build';
import { REALDEV_SET } from '../realdev/sets';
import { rawWords, type RawWord, sameScreen } from './measure';
import { indexScreen, recurrence, type Rule } from './recur';

export interface Session {
  name: string;
  dumps: string[]; // in the order the run saw them, one app
}

export const SESSIONS: Session[] = [
  { name: 'chat list -> Jonas thread', dumps: ['e2e-chat-list.json', 'core-chat-thread-jonas.json'] },
  { name: 'chat list -> Anna thread', dumps: ['g7-chat-list-anna.json', 'g7-chat-thread-anna.json'] },
  { name: 'shop review -> order placed', dumps: ['core-shop-review.json', 'testdata-shop-done.json'] },
  { name: 'saved contact, twice', dumps: ['g7-contacts-saved.json', 'g7-r-saved.json'] },
];

// The private values the dump makers typed into those dumps (all synthetic).
export const SESSION_VALUES: string[] = [
  'Jonas Weber',
  'Priya Nair',
  'Maria Nowak',
  'Anna (neighbour)',
  'Marek Zielinski',
  'Lena',
  'Trattoria Sole',
  'Landsberger Str. 12',
  'Lindenstraße 12, 80331 München',
  '+49 151 2345 6789',
  '+49 171 3920017',
  '+49 1514 8273306',
  'DE89 3704 0044 0532 0130 00',
];

export function sessionScreens(s: Session): RawScreen[] {
  const built = buildScreens({ ...REALDEV_SET, screens: s.dumps.map((from) => ({ screen: from, from, note: '', edits: [] })) });
  if (built.kind !== 'ok') throw new Error(built.errors.join('\n'));
  return built.screens.map((x) => x.raw);
}

export interface SessionWord extends RawWord {
  value: string; // the private value it is in, '' when none
  recur: Record<Rule, number>;
  recurDistinct: Record<Rule, number>; // earlier screens that are the same screen seen again left out
}

// The words of the session's last screen, each with its recurrence on the earlier screens.
export function lastScreenWords(s: Session): SessionWord[] {
  const screens = sessionScreens(s);
  const last = screens[screens.length - 1];
  const earlier = screens.slice(0, -1);
  const history = earlier.map(indexScreen);
  const distinct = earlier.filter((r) => !sameScreen(last, r)).map(indexScreen);
  return rawWords(last).map((w) => {
    const text = last.nodes.find((n) => n.id === w.node)?.text ?? '';
    const value = SESSION_VALUES.find((v) => {
      const at = text.indexOf(v);
      return at >= 0 && w.start < at + v.length && w.end > at;
    });
    return { ...w, value: value ?? '', recur: recurrence(w.key, w.occ, history), recurDistinct: recurrence(w.key, w.occ, distinct) };
  });
}
