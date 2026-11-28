# Pitch (draft)

Draft of 2026-11-28, for the Huawei challenge at hackaTUM 2026. The product is House Rules, the protection layer.
Agent Assistant is the demo client we built on it. Blindfold on/off is the masking switch, and the code and bundle
names still say Blindfold. Claims under "What works today" are backed by the repository or by the run reports of that
date. Everything under "Roadmap" is not built or not on `main` yet.

## One line

House Rules strips personal data from what any AI agent sees on your phone, and types the real values back only where
they belong.

## The problem

People are starting to hand parts of their lives to AI agents: save this number, pay this bill, answer that message. A
phone agent needs to see the screen to do that, and the screen holds names, phone numbers, addresses and account
numbers. When the model that plans the steps runs in the cloud, whatever the agent reads goes there too.

## The idea

A protection layer on the phone, between the apps and the agent. The agent reads and operates apps only through it.

- Detected private text becomes a placeholder such as `<PHONE_1>` before anything leaves the phone.
- The cloud model plans from the masked screen and never gets the table that maps placeholders to values.
- When the model asks to type `<PHONE_1>` into a field, code on the phone checks that a phone number belongs there and
  types the real one. A field of another kind gets nothing.

You get a cloud model's help without sending it the private data the phone detects. The layer does not depend on which
agent sits on top. We built one, Agent Assistant, to show it. A public interface for other agents is not built yet.

## What works today

With synthetic data:

- **On a real phone, into a stock app.** On a Huawei Mate 80, a live model read a chat message about a plumber and the
  phone saved the real name and number in Huawei's Contacts app. The recordings of what the cloud received held 0
  private values. (The automated check expected the emulator's Contacts layout and reported a failure; we confirmed
  the contact from its page.)
- **A wrong destination is stopped.** On the Mate with the live model, the golden path with a hostile chat message
  passed: a value aimed at the wrong field was refused, and the IBAN went only into the IBAN field.
- **You can check what the cloud got.** A panel on the laptop shows every request. Type your own made-up IBAN into the
  chat, run a task and search for it (emulator).
- **Pictures too, on the emulator.** An invoice sent as a photo is read on the phone, its text is masked, and the bank
  form gets the real values.
- **The phone decides where a value goes.** The model cannot override the field policy. Today the phone asks the owner
  in doubtful cases. Being built: it decides by itself and asks only before an IBAN, card number or password goes into
  a new app.
- **One layer for different apps.** The same code covers the stock Contacts and Settings apps and our demo chat, bank
  and shop. Nothing depends on an app's name or text.
- **No screenshots leave the phone.** Screens go out as masked text. Pictures are read on the device.
- **Rules do the detecting.** Patterns find IBANs, card numbers, emails, phone numbers, links, dates and amounts.
  Other words pass only if they are on a list of common English, German and Polish words.

### The numbers

Rules-only masker on `main` at `c5c711a`, on synthetic values placed on real Oniro screens:

| Set | Private values let through | Harmless words hidden |
|---|---|---|
| Frozen test set | 12 of 179 | 59 of 584 (10.1%) |
| Development set (realdev) | 4 of 76 | 63 of 571 (11.0%) |

An older live run with DeepSeek `deepseek-flash` against a simulated phone, three runs per task and mode, before a
later fix to the masker ([eval/RESULTS.md](../eval/RESULTS.md)):

| | Blindfold on | Blindfold off |
|---|---|---|
| Payment tasks that succeeded | 14 of 15 | 13 of 15 |
| Private values that reached the cloud | 43 of 408 | 379 of 408 |
| Invoice name, IBAN and amount sent | never, in 15 payment runs | all three in 13 of 15 runs |

All 43 values that got through with Blindfold on are three names made only of common English words, such as "Corner
Market". The sample is small.

## Limits

- Detection has gaps: a name made of everyday words can reach the cloud.
- App names, the screen layout and the foreground app's bundle name are sent unmasked.
- Huawei's retail phones give third-party apps no accessibility service. On the Mate, House Rules runs through a test
  runner started from a laptop, and typing takes 9 to 22 s per field.
- On the emulator, turning on the accessibility extension needs a helper app with system privileges.
- No trained detection model ships yet.

The full list is in [KNOWN.md](KNOWN.md).

## Roadmap

None of this is on `main` today.

Being worked on during the hackathon:

- A small model on the phone that detects personal data in free text, while rules put a tag on it (name, date and so
  on). The model can only make masking stricter. "The model detects, rules tag." The phone side that runs it is
  already on `main`.
- House Rules and Agent Assistant as two entries on the phone, with the layer's own screen, switch and status
  notification.
- One owner question only: the first IBAN, card number or password into a new app.
- The stock Calendar on the Mate (golden path 8).

After the hackathon:

- House Rules as a system service that every agent has to go through, starting with an interface for third-party
  agents.
- Full picture masking for agents that work from screenshots.
- A PC and browser version that reuses the platform-free core.
- Leaving public names, such as company names, unmasked, once a model is good enough to tell them apart.

Later:

- Oniro ships it as an operating system component.
- App intents (InsightIntent) with typed parameters.
- A device module that lends the camera and sensors to agents under the same rules.
- A public leaderboard for privacy masking of screens.

## Slides (outline, 6)

1. **Agents see your screen.** One phone screenshot with a name and a phone number. "To save this for you, an agent
   reads all of it. Where does it go?"
2. **House Rules, the protection layer.** One diagram: apps, then House Rules on the phone, then any agent and its
   cloud model. Placeholders cross the line, values stay. The phone decides where a value may be typed.
3. **Live demo.** The plumber from the chat into stock Contacts, with the panel showing what the cloud got. Then the
   judge's own made-up data, searched in the panel, and the same task with Blindfold off.
4. **The layer does not care about the app or the agent.** Contacts, Settings, chat, bank and shop through one code
   path. Agent Assistant is one client.
5. **Evidence and limits.** The two tables, the Mate results, and the Huawei restriction.
6. **Roadmap.** Model on the phone, one question only, then a system service for every agent. Each item marked as
   built or planned on the day.
