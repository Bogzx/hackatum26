# Pitch script

Rows 2 and 3 (Before / After) are not polished yet.

```
┌─────┬──────────────────┬──────┬───────────────────────────────────────────────────────────────────────────────────────────┐
│  #  │       Part       │ Time │                                         Key line                                          │
├─────┼──────────────────┼──────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ 1   │ Problem          │ 0:15 │ "People use AI agents to automate their lives. But the agent reads your screen, so it     │
│     │                  │      │ reads your private data too."                                                             │
├─────┼──────────────────┼──────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ 2   │ Before           │ 0:30 │ The same task with no protection: the panel shows the name, ID number and address         │
│     │                  │      │ arriving in the cloud, in red. "That's now on someone else's server."                     │
├─────┼──────────────────┼──────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ 3   │ After            │ 0:15 │ Same task. "Look: apply the system privacy layer, and no data leaks at all.               │
│     │                  │      │ Problem solved."                                                                          │
├─────┼──────────────────┼──────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ 4   │ Competition      │ 0:25 │ "This is a hot topic. What other privacy layers are doing: Trust the cloud? The cloud     │
│     │                  │      │ still sees everything. Allow only certain agents? The ones you allow see everything, and  │
│     │                  │      │ the others can't help. Stop and ask you? Then you do the work. Find data and hide?        │
│     │                  │      │ Whatever it misses, leaks."                                                               │
├─────┼──────────────────┼──────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ 5   │ Our solution     │ 0:30 │ "We tried to fix all four. First, nothing leaves the phone unless we know it's safe,      │
│     │                  │      │ personal data stays on the device. Then, the agent still gets enough to do the job by     │
│     │                  │      │ itself, so no human interaction needed. And in the end, we flipped the usual way:         │
│     │                  │      │ instead of looking for what data to hide from the agent, we hide everything and look      │
│     │                  │      │ for what's safe to show. Pay attention: this isn't a proxy app you install. It's a        │
│     │                  │      │ system feature, built only into the Oniro operating system."                              │
├─────┼──────────────────┼──────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ 6   │ Live demo        │ 1:30 │ Your 5 steps for the hotel check-in.                                                      │
├─────┼──────────────────┼──────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ —   │ Must-have ends   │      │                                                                                           │
│     │ at about 3:25    │      │                                                                                           │
├─────┼──────────────────┼──────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ 7   │ Pipeline         │ 0:15 │ "Everything starts hidden. Fixed rules let common words through. A model hides again any  │
│     │                  │      │ word that looks private in context."                                                      │
├─────┼──────────────────┼──────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│     │ What's real, and │      │ "Everything is documented and tested on a benchmark, with a limited test agent we built.  │
│ 8   │  the close       │ 0:20 │ [measured number]. Thanks to Oniro, we had the opportunity to explore this problem at     │
│     │                  │      │ the OS level."                                                                            │
└─────┴──────────────────┴──────┴───────────────────────────────────────────────────────────────────────────────────────────┘
```

## Part 6: live demo steps (hotel check-in)

1. **Set up the task.** Say: "Let's test it on a real case. I want my agent to fill in my hotel check-in from my
   ID card. It doesn't matter if it's Gemini, Claude or another one." Do: show the empty check-in form.
2. **Give the agent the ID.** Say: "I take a photo of my ID." Do: take or attach the photo of the specimen ID.
3. **Give the task.** Say: "And I ask the agent to fill in my check-in." Do: type "Fill my check-in with my data"
   in the chat and send.
4. **Show the background (while the agent works).** Do: switch to the server panel. Say: "This is exactly what the
   cloud model receives. No name, no ID number, no address. Just placeholders."
5. **Show the result.** Do: switch back to the phone; show the filled form, stopped at the review screen. Say:
   "And for me, it just works: the form has my real data. Fixed rules on the phone decide which value goes into
   which field. The AI never touches them."

## Transitions and visualization (to do)

- Parts 2 and 3 are animated or a video, not live: simulate the scenario instead of running two live demos.
- Brainstorm a use case with real impact: funny, with a dramatic ending, to show before and after (with and
  without House Rules). The user's view stays the same; what changes is how much of their data is exposed.
  - Part 2: a real use case with a dramatic ending.
  - Part 3: the same use case, fixed by our solution.
- Parts 4 and 5: first show the weak points of the other approaches, then turn those same weak points into what
  we offer.

## Parts 2 and 3: the gallery story (simulated, label it on screen)

The task is boring, and the agent does it perfectly. What leaks is what it saw along the way.

**Part 2, without protection (0:30)**
1. Say: "My gallery is full. Agent, delete all the photos that came from WhatsApp."
2. The agent opens the gallery and takes a screenshot. It opens one photo and the info panel slides up to check
   where it came from: date and time, phone model, and a map with the exact spot where it was taken. It takes
   another screenshot. Then the next photo, and the next.
3. The job is done perfectly: 214 WhatsApp photos deleted.
4. Cut to the cloud: every screenshot arrived in full. The pins pile up on one map: the same building every night
   at 23:00 (home), the same office every weekday at 9:00, the gym on Tuesdays, two weeks at the beach in August
   with the flat empty.
5. Say: "Nah, it won't leak my data. The cloud protects it." Show the real headlines (sources below): shared
   ChatGPT and Grok chats indexed by Google; an agent that screenshotted a whole desktop without asking; agents
   that pushed 13,000 screenshots to public GitHub.
6. Ending, on the map: "Lives here. Away every weekday 9-18. On holiday in August." Say: "I only wanted space for
   more photos."

**Part 3, with House Rules (0:15)**
1. Same task, same result: 214 photos deleted.
2. The cloud sees each screenshot with `[DATE]`, `[DEVICE]`, `[LOCATION]`. The map is empty.
3. Say: "Look: apply the system privacy layer, and no data leaks at all. Problem solved."

Honesty note: today the layer masks text on screen (the date, place and address lines in the info panel are
text). The map tile itself is an image; say so if asked, or show the panel's text lines being masked.

Sources:
- Shared ChatGPT and Grok chats indexed (2025):
  https://techcrunch.com/2025/07/31/your-public-chatgpt-queries-are-getting-indexed-by-google-and-other-search-engines,
  https://www.bitdefender.com/en-us/blog/hotforsecurity/your-shared-chatgpt-chats-may-be-publicly-searchable-heres-how-to-delete-them,
  https://cybernews.com/ai-news/chatgpt-grok-chatbot-leaks/
- Codex full-desktop capture, a developer's report (June 2026):
  https://community.openai.com/t/privacy-incident-exposes-risks-in-screen-capable-agents/1383634
- Agents' screenshots on public GitHub (2026; check the numbers before citing):
  https://airisk.mit.edu/ai-incidents/1734-ai-coding-agents-reportedly-exposed-over-13-000
