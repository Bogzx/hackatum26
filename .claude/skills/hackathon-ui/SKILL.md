---
name: hackathon-ui
description: Use for any frontend work at a hackathon - a new screen, component, layout, styling, copy, chat or AI feature, or a UI fix. Covers the stack, visual design, component structure, what belongs on screen, states, AI-feature UX, TypeScript, responsive layout, and the checks before a screen counts as done.
---

# Hackathon UI

The demo is the product. Judges see about three minutes of it, plus screenshots. Everything here serves three
goals: the golden path works every time, the screens look deliberate, and nothing on screen is noise.

Built on 2026-11-27 from Tudor's UI-DESIGN-SKILLS (`new-ui`, `responsive-ui`, `typescript-ui`; Spolsky, Snook,
Marcotte) and from what went wrong in Junction26 (`docs/QA.md`, `docs/ui-bugs.md`). It is the frontend half of
the `hackathon` kit, which covers the backend only. Where the repo's `CLAUDE.md` and this file disagree, the repo
wins. Items marked *(later)* wait until after the event.

## 0. Hour 0, before the first screen

- [ ] **Golden paths** in the repo's `CLAUDE.md` (the `hackathon` kit's template has the section): the numbered
      clicks the pitch shows, and what the screen shows after each one. Every screen and element is checked
      against them.
- [ ] **3-5 product rules** that follow from what the user needs, e.g. "the next action is always visible",
      "every answer shows its source". Screens are checked against them.
- [ ] **One task line per screen:** "A distracted user can ___ in under ___."
- [ ] **Scaffold** (section 1), **tokens** (section 2), `components/ui/` with the base parts (section 3),
      `strings.ts`, the API client with a **fake mode and seeded demo data** (section 8).
- [ ] **Owners:** one owner each for tokens, `components/ui/`, `strings.ts`, the layout shell and router, and
      the API client. Everyone else asks that owner for changes.
- [ ] **Rough screens first.** Click through the whole golden path on ugly screens before polishing any of them.
      Decide in the browser, not in a mockup.

## 1. Stack (decided; don't reopen it)

Vite + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui (Radix underneath), in `web/` next to the
backend. Junction26 shipped the same UI stack (`frontend/package.json`). Chosen by Bogdan on 2026-11-27.

| Job | Use | Only this one |
|---|---|---|
| Components | shadcn/ui, code copied into `src/components/ui/` | no second component library |
| Styling | Tailwind classes + the CSS variables in `src/index.css` | no CSS-in-JS, no inline style objects except computed values |
| Icons | `lucide-react` | one icon set |
| Toasts | `sonner` (shadcn `sonner`) | |
| Server state | `@tanstack/react-query` | no fetch-in-`useEffect` |
| Routing | `react-router` (only if there is more than one screen) | |
| Charts | shadcn charts (Recharts) | one chart library |
| Untrusted input | `zod` | |
| Font | Geist, self-hosted by the preset (`@fontsource-variable/geist`), so it works offline at the venue. To change it, install another `@fontsource-variable/<font>` and set `--font-sans` in `src/index.css` | no font CDN |
| Lint | `oxlint` (comes with the template) | don't add typescript-eslint |
| API types | `openapi-typescript`, run through `npx` (see below) | |
| Tests | Vitest + Testing Library, Playwright for the golden path | |

Scaffold. This exact sequence was run on dev1 on 2026-11-27 (create-vite 9.4, shadcn 4.23, TypeScript 7.0.2):

```sh
npm create vite@latest web -- --template react-ts
cd web && npm i
npm i -D tailwindcss @tailwindcss/vite @types/node
# vite.config.ts: plugins: [react(), tailwindcss()],
#                 resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } }
# tsconfig.json and tsconfig.app.json, compilerOptions: "paths": { "@/*": ["./src/*"] }
# src/index.css: @import "tailwindcss";
npx shadcn@latest init -b radix -p nova --no-monorepo -y
npx shadcn@latest add button input textarea label dialog tooltip card badge skeleton sonner tabs dropdown-menu -y
npm i @tanstack/react-query zod lucide-react
npm i -D vitest @testing-library/react @testing-library/dom jsdom @playwright/test
npx playwright install chromium        # once per machine (not run in the test above)
```

Then:
- Wrap the app in `<TooltipProvider>` in `main.tsx` (shadcn tooltips need it) and render `<Toaster />` once.
- Add `vitest.config.ts` with `test: { environment: 'jsdom' }` and the same `@` alias.
- Scripts: keep `dev`, `build` (`tsc -b && vite build`), `preview` and `lint` (oxlint) from the template, and
  add:
  ```json
  "typecheck": "tsc -b",
  "test": "vitest run",
  "e2e": "playwright test",
  "api:gen": "npx -y openapi-typescript@7.13.0 ../docs/api/openapi.json -o src/lib/api/schema.d.ts"
  ```
- Commit `package-lock.json`. Install with `npm ci` everywhere else.

Result of that run: `npm run build` built; `npx oxlint` showed 3 warnings, all in generated shadcn files (leave
them); `npx vitest run` passed 1 of 1; `api:gen` produced types from a sample spec.

**TypeScript 7 gotchas.**
- The template ships TypeScript 7 (the native compiler), and `strict` is on by default: an implicit `any`
  failed `tsc` in the test.
- Its npm package has no compiler JS API (`ts.factory` is undefined), so tools that import `typescript` can't
  be local devDependencies. npm refuses `openapi-typescript`, whose peer is `typescript ^5`. That's why
  `api:gen` runs it through `npx`, which brings its own TypeScript 5, and why lint stays oxlint.
- If a tool really must import TypeScript, pin `typescript@~5.9` (Junction26's version) and set
  `"strict": true` by hand.

**Rules.**
- A new dependency needs a one-line reason in the PR.
- Heavy views (3D, PDF, maps, editors) load with `React.lazy`, so the first screen stays fast.
- `cn` in `src/lib/utils.ts` is shadcn's own package (from the `shadcn-ui/cn` repo) and replaces `clsx` plus
  `tailwind-merge`.

## 2. Visual design

The screens must look like one product made on purpose. Defaults and templates don't.

**Tokens first, in one place** (`src/index.css`, the shadcn CSS variables). Components use tokens only: no raw
hex, no one-off pixel values.
- Colour: background, surface, raised surface, border, text, muted text, **one accent**, the text on the
  accent, and success / warning / danger.
- Radius: one or two values. Spacing: a 4 px scale (4, 8, 12, 16, 24, 32, 48, 64). Type: 12, 14, 16, 20, 24,
  32. Shadows: at most two.
- **Retheme shadcn in the first hour**: font, radius, accent and neutrals. The untouched shadcn look is the most
  recognisable "AI-made app" look there is.

**Pick a reference.** Name one or two real products that do a similar job (Linear, Stripe's dashboard, Vercel,
Notion, a good banking app) and match their density, type and spacing. Copy the feel, not their brand.

**Hierarchy**
- One primary action per screen, in the accent colour. The accent marks only the primary action and the current
  selection. Neutrals do everything else.
- Show importance with size, weight and space before colour, borders or boxes. Group with whitespace; not
  everything needs a card.
- Every screen makes sense in a screenshot with no narration: the title says where you are, and the next action
  is obvious.

**Type and layout**
- One font family (Inter, Geist or IBM Plex Sans), two or three weights. Body 14-16 px. Lines no wider than
  about 65ch. Numbers in tables and stats use `tabular-nums`.
- Everything sits on the spacing scale and shares left edges. The same component type has the same padding
  everywhere.
- Decide the density once: tools and dashboards are dense, consumer flows have room.
- One theme for the demo, done well. Light usually projects better. A second theme can wait.

**Content**
- Realistic demo data: real-looking names, places, amounts and dates. Never lorem ipsum, "John Doe" or "Item 1".
- Every meaningful image has `alt`. Icon-only buttons have an accessible name.

**No template look.** None of these: gradient hero, purple-to-blue gradients, glassmorphism, emoji headings,
"AI-powered" sparkle badges, a row of three feature cards, everything centred, stock illustrations, placeholder
copy, a landing page nobody asked for.

**Motion:** 150-250 ms ease-out, only for changes of state (open, close, appear). Nothing animates on page load
for show. Respect `prefers-reduced-motion`.

**Contrast:** text at least 4.5:1, large text and controls at least 3:1. Status is never shown by colour alone.

## 3. Components and structure

```
src/
  main.tsx, App.tsx        router and providers
  components/ui/           shared parts: Button, Input, Tooltip, Dialog, Card, Badge, Skeleton,
                           EmptyState, ErrorState ... one owner
  features/<feature>/      that feature's screens, components, hooks and API calls; one owner per feature
  lib/                     api client, generated API types, utils
  strings.ts               shared terms and UI text
  index.css                tokens
```

- **Imports go one way:** `features` → `components/ui` → tokens. `components/ui` never imports a feature.
  Features don't import each other: what two features share moves to `components/ui` or `lib`.
- **Search before you build.** Check `components/ui/` and the shadcn list first. When a pattern appears a second
  time, move it into `components/ui/` instead of copying it. Junction26 ended up with two tooltip
  implementations in two styles, and the cleanup took a whole round.
- **Split data from view.** A component that fetches, holds logic and lays out becomes a hook (`useProject()`)
  plus a view that only takes props. Views are then easy to render in every state, and easy to test. Split any
  component over about 200 lines.
- **Small component APIs**
  - Variants as one literal-union prop (`variant="danger"`), not a pile of booleans (`danger`, `ghost`, `big`).
  - Mutually exclusive props are a union: `{ href: string } | { onClick: () => void }`.
  - Content goes in `children`. Use compound parts for things that have parts (`<Card><CardHeader>`).
  - UI parts wrap the native element and pass the rest of the props through (section 10).
- **State placement:** local first, then lift it to the nearest common parent. Anything that should survive a
  reload or the back button goes in the URL (selected item, tab, filters). Server data lives in TanStack Query.
  A global store only for what is truly global (user, theme), and none by default.
- **Text:** shared terms and repeated strings live in `strings.ts`, so the same thing has the same name
  everywhere.
- **No business logic in the frontend.** If the UI needs to know whether an action is allowed, or why not, the
  API sends it. In Junction26 the backend knew which plans could be drawn on but didn't say, so the frontend
  guessed (ui-bugs #1).

## 4. What goes on screen

Agents keep adding UI. In Junction26, 7 of the 13 items in one review were deletions: two header controls, a
redundant dropdown, a developer "What runs" panel, duplicate links, explanations shown by default, and an
oversized card.

- **Every element earns its place.** It serves a golden-path step or answers a question a judge will ask. If it
  does neither, delete it.
- **No developer detail on user screens:** pipeline or model names, IDs, raw JSON, debug panels. Delete them, or
  put them behind `?debug=1`.
- **Secondary detail starts collapsed** (explanations, reasoning, raw data) and opens on click.
- **Nothing half-built is visible.** If it isn't in the demo, it isn't rendered. No feature flags left off.
- **Element audit** before a screen is done: list every visible element and the golden-path step that needs it.
  Delete each element no step claims.
- **Feature freeze covers the UI.** After the freeze, "it would look nicer" is not a reason to change the demo
  build.

## 5. Usability (Spolsky, via Tudor's `new-ui`)

Design for 100 distracted users. They give the screen about 30% of their attention, some aren't fluent in the
language, and when the UI questions them they assume they are wrong. They aren't stupid; they have better things
to do. Act as if "users don't read the manual" and "users don't read anything" were both true.

1. **No manual.** The main flow is obvious from the screen: no onboarding essay, no "see docs". When users lack
   domain knowledge, teach the domain, not the UI.
2. **The UI works when every sentence is ignored.** Layout, labels, defaults and button names carry the meaning;
   paragraphs don't. People skip error messages first.
3. **Fewer words, more readers.** Prefer 5 words to 80. No "please", no clever copy. Buttons are verbs that
   name the result: "Upload plan", "Delete 3 files".
4. **If a control needs a paragraph, redesign the control.**
5. **Defaults are right.** Beginners skip the text and hope the defaults are fine.
6. **No confirmation for harmless or undoable actions.** Prefer undo. Real data loss gets about two words:
   "Delete 3 files?" with **Delete** / **Cancel**. No guilt, no "Are you sure you want to...".
7. **Disabled controls say why** (tooltip): "Upload a plan first."
8. **Empty states name the next action:** "No plans yet" with an **Upload plan** button, not "No data".
9. **Tooltips:** one shared component, on hover and focus, for jargon and icon-only buttons only. At most two
   short sentences. None on text that explains itself.
10. **Making it easy for beginners makes it better for experts too.** Never trade beginner clarity for cleverness.
11. **Push back.** If a design or request breaks these rules, say so and propose the closest version that holds up.

## 6. States

- Every screen has **loading, empty, error and success** states, plus long content (long names, 200 rows).
  Model them as a discriminated union (section 10) so a missing state won't compile.
- **Loading:** skeletons with the final layout's size, so nothing jumps. Instant actions update the UI first.
- **Errors:** plain words and a way out ("Couldn't load plans." **Retry**). Never a stack trace. Never fall back
  silently to fake data; mocked or stale data is labelled as such on screen.

## 7. AI features

- **Stream text answers.** Something should appear within about a second.
- **Long jobs (over about 3 s) show the real steps** ("Reading 3 files", "Finding rooms") from backend events.
  No fake timers, no fake progress bars.
- **Keep the user in control:** a Stop button, the input stays usable, and partial output stays on screen after
  an error, with **Retry**.
- **Sources next to claims.** Clicking one jumps to where it came from. Confidence in plain words; the details
  open on click.
- **Chat basics:** input fixed at the bottom; auto-scroll unless the user has scrolled up; Enter sends,
  Shift+Enter adds a line; copy and retry on each answer; markdown rendered safely (no raw HTML).
- **Not everything is a chat.** If the task has structure, give it buttons and fields; chat can sit beside them.
- **Demo safety:** demo answers come from the backend's LLM cache or recorded replies, so they are the same every
  run and work offline.

## 8. Data and API

- **Generated types.** The backend's `make gen` writes `docs/api/openapi.json`, and `npm run api:gen` turns it
  into `src/lib/api/schema.d.ts`. Commit both in the same PR as the API change. Never edit either by hand.
- **One API client** in `lib/`. Components never call `fetch` directly. Calls use relative `/api` URLs; the
  dev and preview proxies know where the backend is, and no backend address is baked into the bundle.
- **Fake mode from hour 0:** the same client runs against fixtures (or MSW) and seeded demo data that matches
  the golden path. The frontend isn't blocked on the backend, and it is the offline fallback if the venue wifi
  dies.
- **Zod** parses what your own typed API doesn't cover: `localStorage`, URL params, third-party APIs,
  `postMessage`. Never `await res.json() as User`.

## 9. Responsive (Marcotte, via Tudor's `responsive-ui`)

- **Sizes to check:** 390x844 (phone) and 1440x900 (laptop), plus the demo screen: the laptop at the judging
  table, and a projector for finals (try 1280x720 and 125-150% zoom). No horizontal scroll at 320 px.
- **Intrinsic layout first.** `grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr))`,
  `flex-wrap`, `min()`, `max()` and `clamp()`. Many layouts need no breakpoint at all.
- **Breakpoints go where the content breaks,** not at device sizes. Write them in `rem`
  (Tailwind's defaults are fine). Use **container queries** (`@container`) for parts that sit in different
  widths, like cards and side panels.
- Grid for 2-D page layout, flex for rows and stacks. Visual order follows DOM order.
- `100dvh`/`100svh`, never `100vh`. Phone layouts respect `env(safe-area-inset-*)`.
- **The same content and actions at every width.** No `display: none` just to make it fit; change the layout
  instead.
- **Navigation:** let it wrap before collapsing it. A collapsed menu uses a native `<button aria-expanded>`,
  `<details>`, the Popover API or `<dialog>` (shadcn's DropdownMenu, Sheet and Dialog do this). Escape closes
  it, focus returns to the trigger, nothing opens on hover only. A visible "Menu" label beats a bare hamburger.
- **Touch:** targets at least 24 px, about 44 px for primary actions. Hover effects only under
  `@media (hover: hover)`.
- **Media:** every image, video and iframe has `width`/`height` or `aspect-ratio`, so nothing shifts.
  `max-width: 100%`. The hero image loads eagerly with `fetchpriority="high"`; the rest get `loading="lazy"`.

## 10. TypeScript (Tudor's `typescript-ui`, trimmed)

- Strict mode (TypeScript 7's default; on TypeScript 5 set `"strict": true`). `npm run typecheck` reports zero
  errors before anything counts as done. Never loosen the config.
- **No escape hatches:** no `any` (use `unknown` and narrow), no `@ts-ignore` (use `@ts-expect-error` with a
  reason), no `as` casts or `!` to silence errors. `as const` and `satisfies` are fine.
- **UI states as a discriminated union, checked exhaustively:**
  ```ts
  type State<T> =
    | { status: "loading" }
    | { status: "empty" }
    | { status: "error"; error: Error }
    | { status: "success"; data: T };

  switch (state.status) {
    // ...one case per status...
    default: { const _exhaustive: never = state; return _exhaustive; }
  }
  ```
  Not `isLoading` + `error?` + `data?`, which allows combinations that can't happen.
- **Props:** `type Props = ...`, no `React.FC`. UI parts extend the native element and pass the rest on:
  `type Props = ComponentPropsWithoutRef<"button"> & { variant?: Variant }`. In React 19, `ref` is a prop.
- **Accessibility is required by the type:** images need `alt` and dimensions, icon-only buttons need `label`,
  form fields need `label`.
- **One `as const` source** for variants, breakpoints and token names, with types derived from it. No magic
  strings scattered through components.
- Events: read `e.currentTarget`. Refs: `useRef<HTMLDivElement>(null)`. Every promise is awaited, `.catch`ed or
  marked `void`. In `catch`, the error is `unknown`; narrow it with `instanceof Error`.

## 11. Accessibility minimum (it's also the polish)

- Semantic HTML: `<button>` for actions, `<a>` for navigation, `<label>` for inputs, headings in order.
- The golden path works with the keyboard alone: a sensible tab order, a visible focus ring (a token), and
  Enter and Escape work.
- Contrast and colour rules from section 2. `prefers-reduced-motion` respected.

## 12. Parallel agents on one frontend

- One owner per `features/<feature>/` folder. The shared files (tokens, `components/ui/`, `strings.ts`, layout
  shell, router, API client and generated types) have one owner each; everyone else asks.
- Need a new shared part? Build it inside your feature first, then ask the `components/ui/` owner to promote it.
- Format only your own files. No repo-wide lint fixes.
- Small PRs: one screen or one component each.
- **Screenshot review is done by a different agent** from the one who built the screen, against section 2,
  section 4 and the golden path.

## 13. Done checklist (per screen)

- [ ] Checked on the **production build** (`npm run build && npm run preview`), not the dev server.
- [ ] This screen's golden-path steps work end to end, with no console errors.
- [ ] **Screenshots at 390x844 and 1440x900, opened and judged like a designer would:** alignment, overflow,
      cut-off text, contrast, tap targets, hierarchy, one primary action, nothing template-like. "It rendered" is
      not a pass.
- [ ] Loading, empty and error states each reached once on purpose (no data, throttled network, backend down).
- [ ] **Element audit** (section 4): every element is claimed by a golden-path step.
- [ ] **Word audit:** list every visible string; cut words until it breaks, delete what the UI works without,
      and justify or cut any sentence over about 8 words.
- [ ] **Skip-the-text test:** blank out every sentence and keep only control labels. Can a distracted user still
      finish the task? If not, fix the design, not the copy.
- [ ] **Confirmation audit:** no dialog guards a harmless or undoable action; the rest are about two words.
- [ ] One keyboard-only pass of the main action.
- [ ] `npm run typecheck`, `npm run lint` and the tests for the touched files pass.
- [ ] The Playwright golden-path test is updated if the path changed, and it runs in CI.
- [ ] **Report:** the task line, what was cut, what was verified and how (exact commands and results), and what
      was skipped.

## 14. Later (after the event)

Testing on three browser engines and real devices, Slow 4G and Lighthouse / Core Web Vitals budgets, `srcset`
and AVIF, ads and embeds, right-to-left layouts and logical properties, `noUncheckedIndexedAccess` and
`exactOptionalPropertyTypes`, a second theme, i18n, a full WCAG audit.
