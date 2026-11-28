// Re-masks every screen of the simulated phones with the current masker ($0, no gateway, no model) and prints
// how many listed private values the planner would receive and how many harmless words it would lose.
// The eval's `npm run rescore` recounts recorded runs, which hold what the masker of their day sent; this
// measures a masker change. Run: cd core && npm run eval:leaks
import { FakePlanner } from '../src/fakes/others';
import { defaultWords, maskScreen } from '../src/masker';
import { Vault } from '../src/vault';
import { CHAT_BANK_PRIVATE, NOT_PRIVATE, sentValues } from '../test/support/private';
import { phone, settingsPhone, type Phone } from '../test/support/world';

declare const console: { log(line: string): void };

const words = (text: string): string[] => text.split(/[^\p{L}]+/u).filter((w) => w.length > 0);
const privateWords = new Set(
  [...CHAT_BANK_PRIVATE.map((c) => c.value), ...NOT_PRIVATE].flatMap(words).map((w) => w.toLowerCase()),
);

function measure(name: string, p: Phone): void {
  const vault = new Vault();
  const bodies: string[] = [];
  let total = 0;
  const hidden: string[] = [];
  for (const [, loaded] of p.screens) {
    const raw = loaded.screen;
    if (raw.kind !== 'ok') continue;
    const masked = maskScreen(raw, vault, defaultWords());
    bodies.push(JSON.stringify(masked));
    for (const n of raw.nodes) {
      const out = masked.nodes.find((m) => m.id === n.id);
      const kept = new Set(words(out === undefined ? '' : out.text + ' ' + out.hint));
      for (const w of words(n.text + ' ' + n.hint)) {
        if (privateWords.has(w.toLowerCase())) continue;
        total++;
        if (!kept.has(w)) hidden.push(w);
      }
    }
  }
  const sent = sentValues(bodies, CHAT_BANK_PRIVATE);
  console.log(`${name}: private values sent ${sent.length} [${sent.join(', ')}]; ` +
    `harmless words hidden ${hidden.length} of ${total} [${[...new Set(hidden)].join(', ')}]`);
}

measure('chat-bank', phone(new FakePlanner([])));
measure('settings', settingsPhone(new FakePlanner([])));
