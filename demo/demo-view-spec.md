# Server-side view: specification

Mockup: `demo-view.html` (static, all states shown at once). This file says how the real view behaves.

## Purpose
The laptop shows, live, what the OS privacy layer does with each agent request: what was masked, what left the
device, which real values went back into which fields. The phone side (the chatbot) is not part of this view.
Every step shown is a deterministic rule on the device; nothing on the page suggests a model is deciding.

## Layout (top to bottom, one scrolling page)
1. One block per request, newest at the bottom, separated by a divider line and a large top margin before
   its first card (no title).
2. Inside a block:
   - **What the cloud received**: for an image, the frame with tag boxes in place of values (face and signature
     shown as dropped regions, no pixels); for text, the content in its own shape (form → form, table → table,
     email → email) with tags in place of values and labels kept.
   - **Steps**: a list of the steps the layer performed, each collapsed to one line (number, name, short
     detail, result badge). Clicking a step opens its details (rule used, field kinds, request payload).
3. **Vault**: one table for all requests (tag, type, from, request, real value shown as dots). Real values are
   never displayed.

Requests are independent: a request never refers to another one. Each request has its own tags.

## Live behaviour
- **A request appears when it starts.** A new block is added at the bottom as soon as the layer
  receives a request from the agent, before any step has finished.
- **Each step appears when it is done, not before.** The steps list starts empty. When the layer finishes a step
  (e.g. "Read the photo on the device"), that step is appended to the list with its result badge. The next step
  appears only when it finishes. No placeholder list of future steps, no fake progress, no timers: each line is
  driven by a real event from the device.
- While a step is running, one line at the bottom of the list shows it in a neutral "running" state; it turns
  into the finished step (with its badge) when the event arrives.
- **"What the cloud received" fills in when the request is sent**, i.e. at the "Sent the masked request" step.
  Until then the card shows an empty frame or form outline.
- **Restore steps** (typed back / refused) are appended to the same request's list when the agent's action comes
  back and the sink policy decides.
- **Vault rows appear** when the "Stored the real values in the vault" (or equivalent) step finishes for that
  request.
- New content appears with a short fade/slide (150-250 ms, ease-out); with `prefers-reduced-motion` it appears
  without motion.
- The page auto-scrolls to the newest step, unless the viewer has scrolled up; then it stays where it is.
- Opening a step's details never pauses or changes the live feed.

## Step types (the order they normally arrive)
Image request: read photo on device → recognised values (rules) → stored in vault → sent masked request →
typed back / refused (per agent action).
Text request: read screen text → recognised values (rules) → stored in vault → sent masked request →
typed back / refused (per agent action).

## Data source
Each step and request comes from the gateway's recordings of what the device sent (tags only), plus the
device's step events. The view never receives real values.
