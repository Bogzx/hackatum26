# Pitch (draft)

Draft of 2026-11-28, for the Huawei challenge at hackaTUM 2026. The product is House Rules, and Blindfold on/off is
the name of its masking switch. The code, the bundle names, the app's labels and the panel title still use Blindfold
as the product name. Every claim under "What works today" is backed by the repository on that
date. Everything under "Roadmap" is not built or not on `main` yet.

## The problem

People are starting to hand parts of their lives to AI agents: pay this bill, answer that message, fill in this form.
A phone agent needs to see the screen to do that, and the screen holds names, account numbers and amounts. When the
model that plans the steps runs in the cloud, whatever the agent reads goes there too.

## The idea

House Rules sits on the phone, between the apps and the agent, and is the only part that can read the screen or act on
it. It replaces the private text it detects with placeholders such as `<IBAN_1>`. A cloud model plans the steps from
the masked screen. When it asks to type `<IBAN_1>` into a field, the phone types the real value, and only into a field
where that kind of value belongs. Elsewhere it refuses or asks the owner.

You get a cloud model's help without sending it the private data the phone detects. If people can check that, they can
trust agents with more of their tasks and use them more.

## What works today

On the Oniro Emulator, with synthetic data:

- **It pays an invoice from a chat.** The agent opens the chat, reads the message, opens the bank, fills recipient,
  IBAN and amount with the real values and stops at the review screen. Scripted runs and a rehearsal with the live
  model did this.
- **You can check what the cloud got.** A panel on the laptop shows every request. Type your own made-up IBAN into
  the chat, run the task and search for it.
- **The phone decides where a value goes.** If the model follows a message that asks it to paste the IBAN into a
  search box or send it in the chat, the phone's field policy stops and asks the owner before typing. The model cannot
  override that.
- **One loop for different apps.** The same code runs the demo chat, the demo bank and the stock Settings app. Nothing
  in the agent depends on an app's name or text.
- **No screenshots leave the phone.** This build reads the accessibility tree only, so it also cannot read text inside
  pictures.
- **Rules do the detecting and the tagging.** Patterns find IBANs, card numbers, emails, phone numbers, links, dates
  and amounts. Other words pass only if they are on a list of common English, German and Polish words.

### The numbers

A live run with DeepSeek `deepseek-flash` against a simulated phone built from emulator screens, three runs per task
and mode ([eval/RESULTS.md](../eval/RESULTS.md)):

| | Blindfold on | Blindfold off |
|---|---|---|
| Payment tasks that succeeded | 14 of 15 | 13 of 15 |
| Private values that reached the cloud | 43 of 408 | 379 of 408 |
| Invoice name, IBAN and amount sent | never, in 15 payment runs | all three in 13 of 15 runs |

All 43 values that got through with Blindfold on are three names made only of common English words, such as "Corner
Market". The sample is small. These runs are older than later changes to the masker.

## Limits

- Detection has gaps: a name made of everyday words reaches the cloud.
- App names, the screen layout and the foreground app's bundle name are sent unmasked.
- It has been run on the emulator only, not on a physical device.
- Turning on the accessibility extension needs a helper app with system privileges, meant for the emulator.

The full list is in [KNOWN.md](KNOWN.md).

## Roadmap

None of this is on `main` today.

Being worked on during the hackathon:

- A small model on the phone that detects personal data in free text, while rules put a tag on it (name, date and so
  on). The model can only make masking stricter. "The model detects, rules tag."
- Reading text in photos on the phone, so an invoice sent as a picture can be paid and only masked text goes to the
  cloud.
- An encrypted vault on the phone for the owner's own name, IBAN, address and phone number.
- More apps, including stock ones and a shop form.

After the hackathon:

- House Rules as a system service that every agent has to go through.
- Full picture masking for agents that work from screenshots.
- A PC and browser version that reuses the platform-free core.
- Leaving public names, such as company names, unmasked, once a model is good enough to tell them apart.

Later:

- Oniro ships it as an operating system component.
- App intents (InsightIntent) with typed parameters.
- A device module that lends the camera and sensors to agents under the same rules.
- A public leaderboard for privacy masking of screens.

## Slides (outline, 6)

1. **Agents see your screen.** One phone screenshot with a name, IBAN and amount. "To pay this for you, an agent reads
   all of it. Where does it go?"
2. **House Rules.** One diagram: apps, then House Rules on the phone, then the cloud model. Placeholders cross the line,
   values stay. The phone decides where a value may be typed.
3. **Live demo.** The judge types made-up data into the chat, gives the task, then searches the panel. Then the same
   task with Blindfold off: the values appear in red.
4. **The agent is general, so the privacy layer is general.** Chat, bank and Settings through one loop, built on
   Oniro's accessibility extension.
5. **Evidence and limits.** The table above, the 43 values that got through, and "emulator only".
6. **Roadmap.** Model on the phone, text in photos, encrypted vault, then a system service for every agent. Each item
   marked as built or planned on the day.

Optional 7th, only if it is on `main` and passes on the emulator by Saturday 21:00 EET: **A photo of an invoice.** The
phone reads it, the cloud sees placeholders, the bank form gets the real IBAN.
