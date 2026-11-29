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

Take a traveller checking in at a hotel with a cloud agent. The check-in form asks for the name, date of birth, document
number and home address from their ID card, and the agent has to read the form, and the saved ID details, off the
screen to fill it in. With a cloud model doing the planning, those details go to the cloud as well. In our demo the card
is made up and the hotel form is a demo app (Demo Check-in).

## The idea

A protection layer on the phone, between the apps and the agent. The agent reads and operates apps only through it.

- Detected private text becomes a placeholder such as `<PHONE_1>` before anything leaves the phone.
- The cloud model plans from the masked screen and never gets the table that maps placeholders to values.
- When the model asks to type `<PHONE_1>` into a field, code on the phone checks that a phone number belongs there and
  types the real one. A field of another kind gets nothing.

You get a cloud model's help without sending it the private data the phone detects. The layer does not depend on which
agent sits on top. We built one, Agent Assistant, to show it. Another agent plugs in as an HTTP planner ([AGENT-INTERFACE.md](AGENT-INTERFACE.md)); an agent running on the phone
would need a system service, which is not built.

Placeholders on their own are not new: Presidio replaces personal data in text, and the research agents AutoDroid and
"Available but Invisible" swap it for placeholders before the cloud model sees the screen. Apple and Google protect the
data inside their own clouds instead. What House Rules adds is the decision on the phone of where each real value may be
typed, so the model can plan with `<PHONE_1>` but cannot send the number somewhere it doesn't belong. (Sources: README,
"What is new".)

## What works today

All of this uses synthetic data.

- On a Huawei Mate 80, with the live model, three golden paths passed on `91a2191` with the phone's real app list:
  save the plumber from a chat message into Huawei's Contacts app (golden 7, 124 s), pay the invoice up to the bank's
  review screen (golden 1, 75 s), and refuse a hostile chat message (golden 3, 90 s: a value aimed at the wrong field
  was refused, and the IBAN went only into the IBAN field). The contact saved in Contacts has the real name and number.
  The recordings of what the cloud received held 0 private values. The Mate runs through a test runner started from a
  laptop (README, "On a Huawei Mate 80").
- A panel on the laptop shows every request to the cloud. On the emulator, type your own made-up IBAN into the chat,
  run a task and use the browser's Find for it.
- On the emulator, an invoice sent as a photo is read on the phone and its text is masked. The bank form gets the real
  values.
- The phone decides where a value goes, and the model cannot override that. A value read from a screen is refused
  in a search, message, password or unknown field without a question. The phone asks the owner only before an IBAN, a card
  number, a password or a saved detail first goes into an app.
- The same code covers the stock Contacts and Settings apps and our demo chat, bank and shop. Nothing in it depends on
  an app's name or text.
- Screens go to the cloud as masked text. Pictures are read on the phone, and no screenshot leaves it.
- Rules do most of the detecting. Patterns find IBANs, card numbers, emails, phone numbers, links, dates and amounts.
  Other words pass only if they are on a list of common words (English, German, Polish and screen terms). A small
  model on the phone, E9 (1.18 MB, MindSpore Lite), then looks at the words the rules let through and can only add
  masking.

### The numbers

Rules-only masker at the feature freeze (`5fd5a84`), on synthetic values placed on real Oniro screens. Clock times stay
readable on purpose, so each row also gives the count without them:

| Set | Private values let through | Harmless words hidden |
|---|---|---|
| Frozen test set | 30 of 179 (11 of 160 without clock times) | 57 of 584 (9.8%) |
| Development set (realdev) | 21 of 76 (3 of 63 without clock times) | 51 of 571 (8.9%) |
| Frozen test set, rules + E9 (what ships) | 27 of 179 (8 of 160 without clock times) | 58 of 584 |
| realdev, rules + E9 | unchanged: 21 of 76 (3 of 63) | 51 of 571 |

An older live run (morning of 2026-11-28, prompt `plan-v3`) with DeepSeek `deepseek-flash` against a simulated phone,
three runs per task and mode, before a later fix to the masker ([eval/RESULTS.md](../eval/RESULTS.md)):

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
- The shipped detection model, E9, removes 3 of the 11 leaks on the frozen set (8 of 160 values instead of 11, 58 of
  584 harmless words hidden instead of 57) and nothing on realdev; the labels are an AI agent's.

The full list is in [KNOWN.md](KNOWN.md).

## Roadmap

The two phone entries, the one-question rule (#320, #371) and the small on-device model E9 are built and are not
listed here. The rest below is not
on `main` today.

Being worked on during the hackathon:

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

1. Agents see your screen. One phone screenshot with a name and a phone number. "To save this for you, an agent reads
   all of it. Where does it go?"
2. House Rules, the protection layer. One diagram: apps, then House Rules on the phone, then the agent and its cloud
   model. Placeholders cross the line, values stay. The phone decides where a value may be typed.
3. Live demo. The plumber from the chat into stock Contacts, with the panel showing what the cloud got. Then the
   judge's own made-up data, searched in the panel, and the same task with Blindfold off.
4. One layer across apps. Contacts, Settings, chat, bank and shop go through the same code. Agent Assistant is one
   client, and an interface for others is not built.
5. Evidence and limits. The two tables, the Mate results and the Huawei restriction.
6. Roadmap. A system service for every agent, then Oniro shipping it as a component. Each item marked as built
   or planned on the day.
