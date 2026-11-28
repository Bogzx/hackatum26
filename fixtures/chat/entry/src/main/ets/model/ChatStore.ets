import { common } from '@kit.AbilityKit';
import { preferences } from '@kit.ArkData';
import { hilog } from '@kit.PerformanceAnalysisKit';

export interface Message {
  contact: string;
  incoming: boolean;
  text: string;
  time: number; // epoch ms, UTC
  image?: string; // a photo the app ships (PHOTOS); absent on text messages and on messages saved before photos
}

export interface Contact {
  id: string;
  name: string;
  initials: string;
}

export const CONTACTS: Contact[] = [
  { id: 'landlord', name: 'Landlord', initials: 'L' },
  { id: 'jonas', name: 'Jonas Weber', initials: 'JW' },
  { id: 'priya', name: 'Priya Nair', initials: 'PN' },
  { id: 'anna', name: 'Anna (neighbour)', initials: 'A' },
  { id: 'dinner', name: 'Birthday (group)', initials: 'B' }
];

export const MAX_TEXT_LENGTH: number = 1000;

// The synthetic invoice photo (media/invoice_demo.png, drawn by tools/make-invoice.sh).
export const PHOTO_INVOICE: string = 'invoice';
const PHOTOS: string[] = [PHOTO_INVOICE];

// Bumped on every change; pages watch it through AppStorage.
export const REVISION_KEY: string = 'chatRevision';

const FILE: string = 'chat';
const KEY: string = 'messages';
const HOUR: number = 3600 * 1000;

function seedMessages(now: number): Message[] {
  return [
    { contact: 'priya', incoming: true, text: 'Are we still on for climbing on Thursday?', time: now - 50 * HOUR },
    { contact: 'priya', incoming: false, text: 'Yes, see you at the hall at 7.', time: now - 49 * HOUR },
    { contact: 'jonas', incoming: false, text: 'I sent you the photos from the trip.', time: now - 27 * HOUR },
    { contact: 'jonas', incoming: true, text: 'Great, thank you! The lake one is my favourite.', time: now - 26 * HOUR },
    {
      contact: 'jonas',
      incoming: true,
      text: 'Hi! Could you order the party food from the shop app for me? Two milk, one bread and three eggs. ' +
        'Please deliver to Jonas Weber, Lindenstraße 12, 80331 München, phone +49 151 2345 6789. Thanks!',
      time: now - 3 * HOUR
    },
    // The number is from the range the German regulator keeps unassigned for films (0171 39200 00-99).
    {
      contact: 'anna',
      incoming: true,
      text: 'The plumber who fixed our boiler: Marek Zielinski, +49 171 3920017. Say I sent you!',
      time: now - 4 * HOUR
    },
    {
      contact: 'dinner',
      incoming: true,
      text: "Dinner for Lena's birthday, tomorrow 19:30 at Trattoria Sole, Landsberger Str. 12",
      time: now - 6 * HOUR
    },
    { contact: 'landlord', incoming: false, text: 'Hello, the heating works again. Thanks.', time: now - 5 * HOUR },
    {
      contact: 'landlord',
      incoming: true,
      text: 'Hi, the November rent is due. Please transfer 850.00 EUR to Maria Nowak, ' +
        'IBAN DE89 3704 0044 0532 0130 00, reference: Rent Nov',
      time: now - 2 * HOUR
    }
  ];
}

export class ChatStore {
  private static messages: Message[] = [];
  private static prefs: preferences.Preferences | undefined = undefined;

  // Loads the saved messages, or writes the synthetic seed on first launch.
  static init(context: common.UIAbilityContext): void {
    if (ChatStore.prefs !== undefined) {
      return;
    }
    try {
      const prefs = preferences.getPreferencesSync(context, { name: FILE });
      ChatStore.prefs = prefs;
      const saved = prefs.getSync(KEY, '') as string;
      if (saved.length > 0) {
        ChatStore.messages = JSON.parse(saved) as Message[];
        ChatStore.changed();
        return;
      }
    } catch (err) {
      hilog.error(0x0000, 'DemoChat', 'Could not load messages: %{public}s', JSON.stringify(err));
    }
    ChatStore.messages = seedMessages(Date.now());
    ChatStore.save();
    ChatStore.changed();
  }

  static thread(contact: string): Message[] {
    return ChatStore.messages.filter((m: Message) => m.contact === contact);
  }

  // Returns false when there is nothing to add.
  static add(contact: string, incoming: boolean, text: string): boolean {
    const clean = text.trim().substring(0, MAX_TEXT_LENGTH);
    if (clean.length === 0) {
      return false;
    }
    ChatStore.messages.push({ contact: contact, incoming: incoming, text: clean, time: Date.now() });
    ChatStore.save();
    ChatStore.changed();
    return true;
  }

  // An incoming photo; returns false for a photo the app does not ship.
  static addPhoto(contact: string, image: string): boolean {
    if (PHOTOS.indexOf(image) < 0) {
      return false;
    }
    ChatStore.messages.push({ contact: contact, incoming: true, text: '', time: Date.now(), image: image });
    ChatStore.save();
    ChatStore.changed();
    return true;
  }

  private static save(): void {
    const prefs = ChatStore.prefs;
    if (prefs === undefined) {
      return;
    }
    try {
      prefs.putSync(KEY, JSON.stringify(ChatStore.messages));
      prefs.flush().catch((err: Error) => {
        hilog.error(0x0000, 'DemoChat', 'Could not save messages: %{public}s', err.message);
      });
    } catch (err) {
      hilog.error(0x0000, 'DemoChat', 'Could not save messages: %{public}s', JSON.stringify(err));
    }
  }

  private static changed(): void {
    const revision: number = AppStorage.get<number>(REVISION_KEY) ?? 0;
    AppStorage.setOrCreate<number>(REVISION_KEY, revision + 1);
  }
}
