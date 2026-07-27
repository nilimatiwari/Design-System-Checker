# CLAUDE.md

Read this file at the start of every session. It's the persistent brief for this project. If something isn't covered here, ask before assuming.

---

## 1. What we're building

A **design system conformance checker for AI-generated UI**. A designer pastes their design tokens (flat JSON) and a component's code (JSX/CSS from v0, Cursor, Claude, etc.), and the tool flags where the code drifts from the tokens. Each finding can be triaged as **Fix**, **Allow**, or **Evolve**.

Working name: `design-system-checker`.
Owner: Nilima (Product Designer, learning React through this build).

---

## 2. The problem it solves

AI code generators produce UI that *looks* on-brand but often uses hardcoded values (`#3B7DED` instead of `var(--color-primary-500)`) that don't reference the design system's tokens. This causes silent drift — the output passes the eye test and fails the system.

Existing tools miss this at the right moment:
- **Linters** run in CI, catch generic issues, aren't designer-facing.
- **Storybook** shows the *correct* components; it doesn't inspect newly generated code.
- **Component analytics (Omlet, zeroheight)** measure adoption across repos, quarterly, after the fact.
- **Contract-based systems (Clementine)** define components upstream; they don't govern usage downstream.

This tool sits at the moment of AI generation: paste the output, get a designer-facing triage of what drifted, decide what to do about each deviation.

---

## 3. Architecture (the flow)

```
User pastes tokens (flat JSON)  ─┐
User pastes component code    ─┤
                                 ▼
          extract() [lib/extract.ts]
   Regex pulls raw values from code:
   • hex colors (#3B7DED)
   • spacing values (14px, 1rem)
   Returns [{value, type, line}, ...]
                                 │
                                 ▼
   POST → /api/judge (serverless relay)
   Attaches ANTHROPIC_API_KEY server-side.
   Sends {tokens, values} to Claude.
                                 │
                                 ▼
         Claude judgment (Haiku)
   Returns JSON per value:
   • suspected_token (or null)
   • confidence (0–100)
   • reason (one line)
   • category (drift | allowed | missing-token)
                                 │
                                 ▼
         Findings UI (pages/index.tsx)
   Each finding renders as a card:
   raw value • suggested token •
   confidence • reason • three buttons:
   [Fix]  [Allow]  [Evolve]
```

The **deterministic/judgment split** is intentional and is the thing that makes this not-a-wrapper:
- Extraction is deterministic JS (regex).
- Judgment is Claude (fuzzy near-miss reasoning).
- Triage is the human.

---

## 4. Stack & constraints

- **Framework:** Next.js (App Router or Pages Router — Claude Code, pick one and stick to it) with **TypeScript** and **Tailwind CSS**.
- **Deployment:** Vercel (auto-deploys from `main`).
- **AI:** Anthropic SDK (`@anthropic-ai/sdk`). Model: `claude-haiku-4-5-20251001` unless quality clearly demands more.
- **API key:** `ANTHROPIC_API_KEY` env var — set in Vercel Environment Variables and in `.env.local` for dev. NEVER commit. `.env` and `.env.local` are in `.gitignore`.
- **No database, no auth, no persistence.** Everything is in-memory per session.
- **No login.** Users are anonymous.
- **Free-tier cost protection:**
  - Hard **spend cap** on the Anthropic account (~$5–10).
  - **Rate-limit** the relay (5 requests/min per IP).
  - **Session ceiling:** after 10 checks, return "Demo limit reached. Refresh to reset."
- **Supported input:** flat JSON tokens only, e.g. `{"primary-500": "#2563EB", "space-4": "16px"}`.

---

## 5. Scope discipline — what NOT to build

If I ask for any of the following, push back and remind me it's out of scope:

- **Token format variety** — nested W3C/Tokens Studio, CSS custom properties, JS/TS theme objects. Flat JSON only.
- **Token normalization** — hex shorthand, px/rem equivalence, rgb→hex. Let Claude handle fuzzy matching.
- **Exact-match pre-filtering** — don't build the "if exact match, skip Claude" optimization. Send everything to Claude for MVP.
- **Batch checking** — one component per check.
- **Multi-file, screens, prototypes** — component-level only.
- **Accounts, login, payments, Stripe** — none of it. The "upgrade to Pro" is a one-line note in the README, not a screen.
- **Persistent state** — no saving triage decisions across sessions, no remembered rules.
- **Integrations** — no GitHub OAuth, no Figma API, no Storybook connection. Paste-only inputs.
- **Ambitious styling** — intentional, clear, readable. Not pretty. No animations, no illustrations, no marketing copy.
- **A landing page or portfolio wrapper** — this repo is the tool + README only. The portfolio site links to it.
- **Case study writing** — not in this project. README covers the thinking.

---

## 6. Timeline & priorities

- **Total time:** 3 weeks, ~5–6 hrs/day.
- **Week 1:** scaffold, deploy, extract, relay, first triage UI. Ugly but end-to-end working.
- **Week 2:** polish the triage experience (this is the design centerpiece), error handling, styling.
- **Week 3:** stability, README, demo video, final deploy.
- **Ship date is non-negotiable.** If a week slips, cut scope, don't extend the date.

**What must ship (non-negotiable):**
- Deployed, live URL that works.
- Paste tokens + component → triage loop works end-to-end.
- The three-way triage (Fix / Allow / Evolve).
- Clear README explaining the thinking.
- Graceful error handling on bad inputs.

**Cut-first list if behind:**
1. Visual polish beyond "intentional and readable."
2. The Allow button (keep Fix + Evolve).
3. Rate-limiting on the relay (rely on spend cap alone).
4. Live hosted demo (fall back to local + video walkthrough + GitHub repo).

---

## 7. Design decisions I own (don't decide these for me)

When I ask about any of these, **ask me first** — I want to make the call:

- The Claude prompt for the judgment step (structure, wording, tone).
- How confidence is displayed (visual treatment of high vs low).
- The triage screen layout — where Fix / Allow / Evolve sit, what info each finding shows.
- Error message wording.
- Copy / microcopy.
- Which findings are "high severity" vs "informational."

These are the design decisions that make it a portfolio piece. If Claude Code makes them silently, my fingerprints aren't on the tool.

---

## 8. Working style

- **I'm learning React while building.** When introducing a new concept (hooks, state, effects, routing), explain briefly *why*, not just what.
- **I want to understand code, not just have it work.** After writing something non-trivial, walk me through it in 2–3 sentences.
- **Keep code minimal.** No unnecessary abstractions, no clever patterns, no premature optimization. Boring code I can read is better than elegant code I can't.
- **Push back on scope creep.** If I ask for something in section 5, remind me.
- **Ask before assuming.** If you need to make a design or scoping decision that isn't covered here, ask me.
- **Flag when something is boilerplate vs. when it matters.** I want to hand off the first and own the second.

---

## 9. Files & structure

```
design-system-checker/
├── CLAUDE.md            ← this file
├── README.md            ← human-facing project doc
├── .env.local           ← ANTHROPIC_API_KEY (gitignored)
├── .gitignore           ← includes .env, .env.local
├── pages/               ← (or app/ if using App Router)
│   ├── index.tsx        ← main UI
│   └── api/
│       └── judge.ts     ← serverless relay to Claude
├── lib/
│   └── extract.ts       ← regex extractor
├── examples/            ← sample tokens + components for testing
│   ├── tokens.json
│   └── components/
└── package.json
```

---

## 10. Examples to reason with

Sample tokens are in `/examples/tokens.json`. Sample components (real output from v0/Cursor/Claude) are in `/examples/components/`. Use these when testing extract() and the judgment prompt.

Example flat tokens:
```json
{
  "color-primary-500": "#2563EB",
  "color-primary-600": "#1D4ED8",
  "color-neutral-100": "#F5F5F5",
  "space-2": "8px",
  "space-3": "12px",
  "space-4": "16px",
  "space-6": "24px",
  "font-body": "Inter, sans-serif"
}
```

Example expected finding:
```json
{
  "value": "#3B7DED",
  "type": "color",
  "line": 4,
  "suspected_token": "color-primary-500",
  "confidence": 88,
  "reason": "1.5% off primary-500 (#2563EB) — almost certainly meant to be that token.",
  "category": "drift"
}
```

---

## 11. Keep this file current

When we make new decisions (a stack change, a scope call, a new pattern), **update this file first**, then implement. Otherwise the brief drifts from reality and every future session starts from stale context.

Last updated: Week 1, Day 1.
