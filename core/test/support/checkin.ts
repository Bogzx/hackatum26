// Demo Check-in (fixtures/checkin) cut from the emulator: the booking -> "Start check-in" -> the guest form ->
// "Review check-in" -> the review, which prints what was typed into the form, as the app does.
import { FakePlanner, PlannerTurn } from '../../src/fakes/others';
import { FakeEcho, FakeScreenReader, FakeTransition } from '../../src/fakes/screen';
import { Planner } from '../../src/ports';
import checkinBooking from '../fixtures/checkin-booking.json';
import checkinForm from '../fixtures/checkin-form.json';
import checkinReview from '../fixtures/checkin-review.json';
import { Dump, loadDump, LoadedScreen } from './dump';
import { boot, Phone, PhoneOptions, tapInside, World } from './world';

export const CHECKIN = 'org.blindfold.fixture.checkin';

export function checkinWorld(turns: PlannerTurn[], opts: PhoneOptions = {}): World {
  const planner = new FakePlanner(turns);
  return { ...checkinPhone(planner, opts), planner };
}

export function checkinPhone(planner: Planner, opts: PhoneOptions = {}): Phone {
  const screens = new Map<string, LoadedScreen>([
    ['checkin-booking', loadDump(checkinBooking as Dump)],
    ['checkin-form', loadDump(checkinForm as Dump)],
    ['checkin-review', loadDump(checkinReview as Dump)],
  ]);
  const id = (s: string, e: string) => screens.get(s)!.ids.get(e)!;
  const tap = (from: string, element: string, to: string) => tapInside(screens, from, id(from, element), to);
  const transitions: FakeTransition[] = [
    ...tap('checkin-booking', 'start_button', 'checkin-form'),
    ...tap('checkin-form', 'review_button', 'checkin-review'),
    ...tap('checkin-form', 'form_back', 'checkin-booking'),
    ...tap('checkin-review', 'review_back', 'checkin-form'),
    { from: 'checkin-form', action: 'back', target: -1, to: 'checkin-booking' },
    { from: 'checkin-review', action: 'back', target: -1, to: 'checkin-form' },
    { from: 'checkin-booking', action: 'back', target: -1, to: 'launcher' },
  ];
  // The review's guest line joins given names and surname; the reader exists only once boot has built it.
  let reader: FakeScreenReader | undefined;
  const typed = (field: string) => reader?.typedValue('checkin-form', id('checkin-form', field)) ?? '';
  const echo = (review: string, field: string, render: (t: string) => string = (t) => t): FakeEcho =>
    ({ state: 'checkin-review', node: id('checkin-review', review), from: 'checkin-form', source: id('checkin-form', field), render });
  const echoes = [
    echo('review_name', 'field_first', (first) => [first, typed('field_surname')].join(' ').trim()),
    echo('review_birth', 'field_birth'),
    echo('review_nationality', 'field_nationality'),
    echo('review_document', 'field_document'),
    echo('review_address', 'field_address'),
  ];
  const phone = boot(planner, opts, screens, transitions, [[{ app: CHECKIN, label: 'Demo Check-in' }, 'checkin-booking']], echoes);
  reader = phone.reader;
  return phone;
}
