# CLAUDE.md

Read this file at the start of every session. It's the persistent brief for this project. If something isn't covered here, ask before assuming.

---

## 1. What we're building

A **design system conformance checker for AI-generated UI**, with two check modes:

**Tab 1 — Value drift.** Designer pastes their design tokens (flat JSON) and code (JSX/CSS from v0, Cursor, Claude, etc.). Tool flags where extracted color and spacing values drift from the tokens. Findings are grouped per component if multiple components were pasted.

**Tab 2 — Prop drift.** Designer pastes their component prop schema (JSON: component → allowed props) and code. Tool flags invented, stale, or misspelled prop names on design-system components.

Both tabs share the same code input. Findings triage as **Fix**, **Allow**, or **Evolve**.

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

**Fully deterministic.** No LLM calls in the tool itself. The check logic is deterministic code because the checks *are* deterministic — exact matches and near-value math are rules, not judgment.

**Shared frame:**
- Two textareas: reference JSON (context-dependent per tab) + component/screen code (shared across tabs).
- Tab switcher between Value Drift and Prop Drift.

**Value Drift tab:**
```
User pastes tokens JSON  ─┐
User pastes code         ─┤
                          ▼
   extractValues() [lib/extractValues.ts]
   Regex pulls raw values from code:
   • hex colors (#3B7DED)
   • spacing values (14px, 1rem)
   Returns [{value, type, line, component?}, ...]
                          │
                          ▼
   compareValues() [lib/compareValues.ts]
   For each value:
   • exact match to a token → conformant
   • close to a token (within threshold) → drift, w/ nearest token + distance
   • no close token → missing_token
   Returns categorized findings
                          │
                          ▼
   Findings UI, grouped by component
   Each finding: raw value • suggested nearest
   token (if any) • plain-text summary •
   [Fix] [Allow] [Evolve]
```

**Prop Drift tab:**
```
User pastes prop schema JSON ─┐
   { "Button": ["variant", "size", ...],
     "Card": ["padding", "shadow", ...] } │
User pastes code             ─┤
                              ▼
   extractProps() [lib/extractProps.ts]
   Finds JSX elements and their props.
   Regex (or @babel/parser if needed).
   Returns [{component, prop, line}, ...]
                              │
                              ▼
   compareProps() [lib/compareProps.ts]
   For each used prop:
   • in the component's schema → conformant
   • not in schema → invented_prop
   Component not in schema → skip (not a DS component)
                              │
                              ▼
   Findings UI, grouped by component
   Each finding: element • invented prop •
   [Fix (remove)] [Allow] [Evolve (add to schema)]
```

**Design decisions embedded in this split:**

- Detection is deterministic because the checks have clear rules. Extraction is regex; comparison is math or lookup. No AI reasoning where rules suffice.
- Presentation is templated. Findings render as structured cards, not natural-language narrations. Consistent format the designer can scan.
- Judgment lives with the human via triage. Fix / Allow / Evolve is the only decision surface, and it's the designer's alone.

---

## 4. Stack & constraints

- **Framework:** Next.js (Pages Router — simpler for this scope) with **TypeScript**.
- **Styling:** **CSS Modules** (`.module.css` files, scoped per component). No Tailwind. If suggesting styles, write real CSS — the designer wants to work in CSS directly, not utility classes.
- **Deployment:** Vercel (auto-deploys from `main`).
- **No AI, no API, no relay, no keys.** All logic runs client-side in the browser. This is a deliberate design decision — the checks are deterministic, so no AI is needed.
- **No database, no auth, no persistence.** Everything is in-memory per session.
- **No login.** Users are anonymous.
- **No cost to run.** Free demo, no rate limits needed, no spend concerns.
- **Supported input formats:**
  - Value drift tab: flat JSON tokens, e.g. `{"primary-500": "#2563EB", "space-4": "16px"}`.
  - Prop drift tab: flat JSON prop schema, e.g. `{"Button": ["variant", "size", "disabled"]}`.
  - Code paste: JSX with inline styles or Tailwind classes. Multiple components in one paste is supported.

---

## 5. Scope discipline — what NOT to build

If I ask for any of the following, push back and remind me it's out of scope:

- **A third tab / check type.** Two tabs at ship. Value drift and prop drift. No accessibility check, no semantic HTML check, no anything else. Third tab is v2.
- **Screen-level *relational* checks** — spacing rhythm between components, alignment, cross-component consistency. That's genuinely new logic (layout structure parsing) and belongs in v2. What we do support is *value drift within multiple components pasted together*, grouped per component in the findings. That's still component-level checking, just on more input at once.
- **Token format variety** — nested W3C/Tokens Studio, CSS custom properties, JS/TS theme objects. Flat JSON only.
- **Prop schema format variety** — no TypeScript interface parsing, no Storybook introspection. Flat JSON only: `{"ComponentName": ["prop1", "prop2"]}`.
- **AI / LLM integration** — deliberately deterministic. If it feels like the tool needs AI, revisit the problem — the checks are rule-based.
- **Accounts, login, payments, Stripe** — none of it. The "upgrade to Pro" is a one-line note in the README, not a screen.
- **Persistent state** — no saving triage decisions across sessions, no remembered rules.
- **Integrations** — no GitHub OAuth, no Figma API, no Storybook connection. Paste-only inputs.
- **Ambitious styling** — intentional, clear, readable. Not pretty. No animations, no illustrations, no marketing copy.
- **A landing page or portfolio wrapper** — this repo is the tool + README only. The portfolio site links to it.
- **Case study writing** — not in this project. README covers the thinking.

---

## 6. Timeline & priorities

- **Total time:** ~18 days remaining (started 22 July 2026, plan compressed after re-scoping).
- **Days 1–7 (Week 1):** scaffold, deploy, value drift end-to-end. Ugly but working.
- **Days 8–11 (early Week 2):** add prop drift as second tab.
- **Days 12–17 (late Week 2):** polish both triage experiences. This is the design centerpiece.
- **Days 18–21 (Week 3):** stability, README, demo video, final deploy.
- **Ship date is non-negotiable.** If a week slips, cut scope, don't extend the date.

**What must ship (non-negotiable):**
- Deployed, live URL that works.
- Value drift tab: paste tokens + code → grouped findings → triage.
- Prop drift tab: paste prop schema + code → findings → triage.
- Clear README explaining the thinking and the deterministic-by-choice decision.
- Graceful error handling on bad inputs.

**Cut-first list if behind:**
1. Prop drift tab entirely — ship with an empty second tab labeled "Coming soon" and a note explaining the architecture supports it. (Value drift alone is still a legitimate portfolio piece.)
2. Visual polish beyond "intentional and readable."
3. The Allow button on either tab (keep Fix + Evolve).
4. Live hosted demo (fall back to local + video walkthrough + GitHub repo).

---

## 7. Design decisions I own (don't decide these for me)

When I ask about any of these, **ask me first** — I want to make the call:

- The tab-switching interaction — how switching between Value Drift and Prop Drift feels (mode-switch, not filter).
- How findings are visually grouped by component.
- The threshold for "close to a token" in value drift (small numeric distance for spacing; hex/perceptual distance for colors).
- How the summary line for each finding is worded (templated, not AI-generated).
- The triage screen layout — where Fix / Allow / Evolve sit, what info each finding shows.
- Error message wording.
- Copy / microcopy.
- Empty states (no findings, invalid JSON, etc.).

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
├── CLAUDE.md              ← this file
├── README.md              ← human-facing project doc
├── .gitignore
├── pages/
│   └── index.tsx          ← main UI with tab switcher
├── lib/
│   ├── extractValues.ts   ← regex: pulls colors + spacing from code
│   ├── compareValues.ts   ← nearest-token math, categorization
│   ├── extractProps.ts    ← regex/parser: pulls JSX props
│   ├── compareProps.ts    ← checks props against schema
│   └── groupByComponent.ts ← splits findings into per-component groups
├── examples/              ← sample inputs for testing
│   ├── tokens.json
│   ├── propSchema.json
│   └── components/
└── package.json
```

No `pages/api/` — we don't need a backend. Everything runs in the browser.

---

## 10. Examples to reason with

Sample tokens are in `/examples/tokens.json`. Sample prop schema is in `/examples/propSchema.json`. Sample components (real output from v0/Cursor/Claude) are in `/examples/components/`. Use these when testing extraction and comparison logic.

Example flat tokens:
```json
{
  "color-primary-500": "#2563EB",
  "color-primary-600": "#1D4ED8",
  "color-neutral-100": "#F5F5F5",
  "space-2": "8px",
  "space-3": "12px",
  "space-4": "16px",
  "space-6": "24px"
}
```

Example prop schema:
```json
{
  "Button": ["variant", "size", "disabled", "onClick", "children"],
  "Card": ["padding", "shadow", "children"],
  "Toast": ["variant", "duration", "onDismiss", "children"]
}
```

Example expected value-drift finding:
```json
{
  "component": "Button",
  "value": "#3B7DED",
  "type": "color",
  "line": 4,
  "nearest_token": "color-primary-500",
  "nearest_value": "#2563EB",
  "distance": "close",
  "category": "drift"
}
```

Example expected prop-drift finding:
```json
{
  "component": "Button",
  "invented_prop": "tone",
  "line": 4,
  "allowed_props": ["variant", "size", "disabled", "onClick", "children"],
  "category": "invented_prop"
}
```

---

## 11. Keep this file current

When we make new decisions (a stack change, a scope call, a new pattern), **update this file first**, then implement. Otherwise the brief drifts from reality and every future session starts from stale context.

Last updated: Day 4 — **final scope frozen.** Two tabs (value drift + prop drift), fully deterministic (no LLM), no backend, no API key. Cut prop-name conformance from "out of scope"; it's now the second tab. Removed all Claude/relay/API infrastructure. Switched styling from Tailwind to CSS Modules.
