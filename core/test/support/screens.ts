// The five fixture screens (cut from the fixture apps on the emulator) as RawScreens, in demo order.
import bankForm from '../fixtures/bank-form.json';
import bankHome from '../fixtures/bank-home.json';
import bankReview from '../fixtures/bank-review.json';
import chatList from '../fixtures/chat-list.json';
import chatThread from '../fixtures/chat-thread.json';
import { Dump, loadDump, LoadedScreen } from './dump';

export const FIXTURE_SCREENS: [string, LoadedScreen][] = [
  ['chat-list', loadDump(chatList as Dump)],
  ['chat-thread', loadDump(chatThread as Dump)],
  ['bank-home', loadDump(bankHome as Dump)],
  ['bank-form', loadDump(bankForm as Dump)],
  ['bank-review', loadDump(bankReview as Dump)],
];
