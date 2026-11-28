// Icon-only controls on real stock-app screens (Contacts, Settings, cut from the emulator) get a hint from their
// developer key, so the planner can tell the "+" from the menu and the save check mark from the close cross.
import { describe, expect, it } from 'vitest';
import { keyWords } from '../src/keyhints';
import { defaultWords } from '../src/masker';
import contactsForm from './fixtures/contacts-form-filled.json';
import contactsList from './fixtures/contacts-list.json';
import settingsDisplay from './fixtures/settings-display.json';
import { Dump, loadDump } from './support/dump';

const hintOf = (dump: unknown, key: string): string => {
  const loaded = loadDump(dump as Dump);
  return loaded.screen.nodes[loaded.ids.get(key)!].hint;
};

describe('icon-only controls named by their developer key', () => {
  it('the new-contact sheet tells its save check mark from its close cross', () => {
    expect(hintOf(contactsForm, 'save_click_btn')).toBe('save');
    expect(hintOf(contactsForm, 'cancel_btn')).toBe('cancel');
  });

  it('the contacts list tells its add button from its menu button', () => {
    expect(hintOf(contactsList, 'contactList_contacts_titleGuideClick_btn')).toBe('contact list contacts title guide');
    expect(hintOf(contactsList, 'contactList_contacts_more_btn')).toBe('contact list contacts more');
  });

  it('a framework back button keeps its common words, each once, and no word the masker would hide', () => {
    expect(hintOf(settingsDisplay, '__NavdestinationField__BackButton__Back__Setting.Display'))
      .toBe('field back setting display');
  });

  it('a field keeps the hint the screen shows, so its kind and the sink policy never come from a key', () => {
    expect(hintOf(contactsForm, 'phone1')).toBe('Phone number');
  });

  it('a row with texts inside keeps no hint, so the planner still sees the texts inside it', () => {
        const loaded = loadDump(contactsList as Dump);
    const search = loaded.screen.nodes[loaded.ids.get('contactList_contacts_valueChange_search')!];
    expect(search.hint).toBe('');
  });

  it('digits, single letters and uncommon words of a key are dropped', () => {
    expect(keyWords('dark_mode_indicator_true_1_1', defaultWords())).toBe('dark mode true');
    expect(keyWords('keyCode_16', defaultWords())).toBe('key code');
  });
});
